import {assertEcosystemAccess,companyUsername} from './ecosystem-access.js';
import {moderatedDisplayName} from './display-name.js';
import {createHash,randomBytes} from 'node:crypto';
import {AccountError} from './accounts.js';
import {AVATAR_GALLERY,availableAvatars} from './avatar-gallery.js';
import {verifiedRtaLaunch} from './rta-avatar-access.js';
const hash=s=>createHash('sha256').update(s).digest('hex');
const fail=(s,c)=>{throw new AccountError(s,c);};
const fields=(x,allowed)=>{if(!x||typeof x!=='object'||Array.isArray(x)||Object.keys(x).some(k=>!allowed.includes(k)))fail(400,'invalid-input');};
export function createCompanyLifecycle({firestore,auth,context,clock=Date.now}){
 const {authenticate,read,recent}=context;
 return {
  async profile(input,token){
   fields(input,['displayName','selectedAvatarId']);if(!('displayName' in input)&&!('selectedAvatarId' in input))fail(400,'invalid-input');const a=await authenticate(token);
   if('selectedAvatarId' in input&&(typeof input.selectedAvatarId!=='string'||!/^[-a-z0-9]{1,64}$/.test(input.selectedAvatarId)))fail(400,'invalid-input');
   return firestore.runTransaction(async tx=>{
    const {record,ref}=await read(tx,a);const update={};
    assertEcosystemAccess(record,'profile');
    if('displayName' in input){const namePolicy=(await tx.get(firestore.doc('accountControls/features'))).data()?.displayNamePolicy||{};
     update.displayName=moderatedDisplayName(input.displayName,namePolicy);}
    if('selectedAvatarId' in input){assertEcosystemAccess(record,'avatars');
     const inventoryRef=firestore.doc('companyAvatarInventory/'+record.lovelySirenId),inventory=(await tx.get(inventoryRef)).data();
     const owned=await tx.get(firestore.doc('avatarOwnership/'+record.lovelySirenId+'/items/'+input.selectedAvatarId));
     const avatar=AVATAR_GALLERY.find(a=>a.id===input.selectedAvatarId),standard=avatar?.kind==='standard';
     const rta=avatar?.kind==='game';
     if(rta&&!await verifiedRtaLaunch(tx,firestore,record.lovelySirenId,clock()))fail(403,'avatar-unavailable');
     if(!Object.hasOwn(inventory?.owned||{},input.selectedAvatarId)&&!owned.exists){
      if(!standard&&!rta)fail(403,'avatar-not-owned');
      tx.set(inventoryRef,{...(inventory||{}),owned:{...(inventory?.owned||{}),[input.selectedAvatarId]:{kind:rta?'game':'standard'}}});
     }
     update.selectedAvatarId=input.selectedAvatarId;}
    tx.update(ref,{...update,updatedAt:clock()});return {lovelySirenId:record.lovelySirenId,...update};
   });
  },
  async readProfile(input,token){fields(input,[]);const a=await authenticate(token);return firestore.runTransaction(async tx=>{const {record:r,protectedPlayer}=await read(tx,a);
   const rtaOpened=await verifiedRtaLaunch(tx,firestore,r.lovelySirenId,clock());
   const [admin,reviewer]=await tx.getAll(firestore.doc('adminPermissions/'+a.uid),firestore.doc('reviewerAccessGrants/'+hash('rta:'+r.lovelySirenId)));
   const avatars=availableAvatars({rtaOpened}).map(({id,label,image})=>({id,label,image}));
   const selectedAvatarId=avatars.some(a=>a.id===r.selectedAvatarId)?r.selectedAvatarId:'cartoon-1';
   return {lovelySirenId:r.lovelySirenId,membership:r.membership,companyUsername:companyUsername(r),displayName:r.displayName||companyUsername(r),selectedAvatarId,avatarIds:avatars.map(a=>a.id),avatars,deletionAllowed:!protectedPlayer&&!admin.exists&&!reviewer.exists};});},
  async acceptPolicies(input,token){
   fields(input,['accepted','termsVersion','privacyVersion']);const a=await authenticate(token);recent(a);
   return firestore.runTransaction(async tx=>{
    const {ref,docs}=await read(tx,a,{consent:false});
    if(input.accepted!==true||input.termsVersion!==docs.terms.version||input.privacyVersion!==docs.privacy.version)fail(403,'consent-required');
    const acceptance={termsVersion:docs.terms.version,privacyVersion:docs.privacy.version,termsSha256:docs.terms.sha256,privacySha256:docs.privacy.sha256,acceptedAt:clock()};
    const history=firestore.doc('policyAcceptances/'+hash(a.uid+':'+docs.terms.sha256+':'+docs.privacy.sha256)),prior=await tx.get(history);
    if(!prior.exists)tx.create(history,{...acceptance,lsid:ref.id});tx.update(ref,{policyAcceptance:acceptance});return {accepted:true};
   });
  },
  async deleteAccount(input,token){
   fields(input,['confirm']);if(input.confirm!==true)fail(400,'confirmation-required');
   const a=await authenticate(token);recent(a);
   const secret=randomBytes(32).toString('base64url');
   let operationId;
   // Fence first. The deleted ID remains a tombstone; a fresh verified
   // Google enrollment may replace the subject mapping after completion.
   await firestore.runTransaction(async tx=>{
    const {record,ref,subjectRef,uidRef,googleKey,protectedPlayer}=await read(tx,a,{consent:false,closing:true});
    const [reviewer,admin]=await tx.getAll(firestore.doc('reviewerAccessGrants/'+hash('rta:'+record.lovelySirenId)),firestore.doc('adminPermissions/'+a.uid));
    if(protectedPlayer||reviewer.exists||admin.exists)fail(403,'controlled-player-protected');
    operationId=hash('delete:'+a.uid+':'+record.lovelySirenId);
    const opRef=firestore.doc('companyDeletionOperations/'+operationId);
    const old=await tx.get(opRef);if(old.exists){const prior=old.data();if(prior.uid!==a.uid||prior.lsid!==record.lovelySirenId||!['fenced','partial','deleting'].includes(prior.state))fail(409,'deletion-in-progress');tx.update(opRef,{secretHash:hash(secret)});return;}
    tx.update(ref,{state:'closing',deletionOperation:operationId});
    if(subjectRef)tx.update(subjectRef,{state:'closing'});tx.update(uidRef,{state:'closing'});
    tx.create(opRef,{lsid:record.lovelySirenId,uid:a.uid,secretHash:hash(secret),uidKey:a.uidKey,subjectKey:record.subjectKey,googleKey,state:'fenced',cleanupStage:0,createdAt:clock()});
   });
   // Return recovery authority before the external Auth side effect.
   return {operationId,state:'fenced',secret};
  },
  async resumeDeletion(input){fields(input,['operationId','secret']);return resume(input.operationId,input.secret);}
 };
 async function resume(id,secret){
  if(!/^[a-f0-9]{64}$/.test(id||'')||!/^[-A-Za-z0-9_]{43}$/.test(secret||''))fail(403,'invalid-operation');
  const ref=firestore.doc('companyDeletionOperations/'+id),op=(await ref.get()).data();
  if(!op||op.secretHash!==hash(secret))fail(403,'invalid-operation');
  if(op.state==='completed')return {operationId:id,state:'completed'};
  // Recheck the fence and protected roles before the irreversible Auth deletion.
  await firestore.runTransaction(async tx=>{
   const [current,identity,admin,controlled,reviewer]=await tx.getAll(ref,
    firestore.doc('lovelySirenIdentities/'+op.lsid),firestore.doc('adminPermissions/'+op.uid),
    firestore.doc('companyControlledAccounts/'+op.uidKey),firestore.doc('reviewerAccessGrants/'+hash('rta:'+op.lsid)));
   const c=current.data(),r=identity.data(),p=controlled.data();
   if(!c||c.secretHash!==hash(secret)||c.uid!==op.uid||c.lsid!==op.lsid||r?.state!=='closing'||r.firebaseUid!==op.uid)
    fail(409,'lifecycle-conflict');
   if(admin.exists||reviewer.exists||p?.enabled===true&&['permanent-player','play-reviewer'].includes(p.purpose))
    fail(403,'controlled-player-protected');
  });
  // Each call performs a bounded unit of work. The operation secret remains
  // valid across retries; a transaction advances only after the batch commits.
  if(!op.authDeleted)try{await auth.deleteUser(op.uid);}catch(e){
   if(e.code!=='auth/user-not-found'){
    await firestore.runTransaction(async tx=>{const c=(await tx.get(ref)).data();if(c?.state!=='completed'&&c?.secretHash===hash(secret))tx.update(ref,{state:'partial',reason:'auth-unavailable'});});
    return {operationId:id,state:'partial',secret};
   }
  }
  if(!op.authDeleted)await firestore.runTransaction(async tx=>{
   const c=(await tx.get(ref)).data();if(!c||c.secretHash!==hash(secret))fail(403,'invalid-operation');
   if(c.state!=='completed')tx.update(ref,{authDeleted:true,state:'deleting'});
  });
  const collections=[
   ['adminMail','data.audience.accountId'],['adminMailRead','account'],
   ['companyAchievementRecords','lsid'],['companyStatisticRecords','lsid'],
   ['companyRewardTransactions','lsid'],['companyAvatarRecords','lsid'],
   ['companyEventRecords','lsid'],['productLinkChallenges','lsid'],
   ['membershipGrants','lsid'],['membershipGrants','uid'],['providerLinkGrants','uid'],['policyAcceptances','lsid']
  ];
  return firestore.runTransaction(async tx=>{
   const current=(await tx.get(ref)).data();
   if(!current||current.secretHash!==hash(secret))fail(403,'invalid-operation');
   if(current.state==='completed')return {operationId:id,state:'completed'};
   const identityRef=firestore.doc('lovelySirenIdentities/'+current.lsid),identity=(await tx.get(identityRef)).data();
   if(identity?.state!=='closing')fail(409,'lifecycle-conflict');
   const stage=current.cleanupStage||0;
   if(stage===collections.length){
    const shares=await tx.get(firestore.collection('companyAchievementShares').where('lsid','==',current.lsid).limit(100));
    for(const d of shares.docs){tx.delete(firestore.doc('publicAchievementShares/'+d.data().shareHash));tx.delete(firestore.doc('achievementShareOwners/'+d.data().shareHash));tx.delete(d.ref);}
    if(shares.size) {tx.update(ref,{state:'deleting',updatedAt:clock(),removed:(current.removed||0)+shares.size});return {operationId:id,state:'deleting',secret};}
   }
   if(stage<collections.length){
    const [collection,field]=collections[stage];
    const page=await tx.get(firestore.collection(collection).where(field,'==',field==='uid'?current.uid:current.lsid).limit(200));
    // Membership grants in the earlier schema use lsid. Product challenges do too.
    for(const d of page.docs)tx.delete(d.ref);
    tx.update(ref,{state:'deleting',cleanupStage:page.size<200?stage+1:stage,updatedAt:clock(),removed:(current.removed||0)+page.size});
    return {operationId:id,state:'deleting',secret};
   }
   const nameRef=firestore.doc('companyUsernames/'+companyUsername(identity).toLowerCase()),name=(await tx.get(nameRef)).data();
   const indexRef=firestore.doc('companyProductIndex/'+current.lsid),index=(await tx.get(indexRef)).data()||{};
   for(const [product,key] of Object.entries(index)){
    tx.delete(firestore.doc('productIdentityLinks/'+key));
    tx.delete(firestore.doc('companyProductOwners/'+hash(product+':'+current.lsid)));
    if(product==='rta')tx.delete(firestore.doc('companyProductLaunches/'+hash('rta:'+current.lsid)));
   }
   tx.delete(indexRef);
   for(const collection of ['companyProfiles','companyPrivateProfiles','companyProgress','companyRewards','companyAvatarInventory','companyEventInbox','companyStatistics'])
    tx.delete(firestore.doc(collection+'/'+current.lsid));
   tx.delete(firestore.doc('pendingCompanyRegistrations/'+current.uidKey));
   tx.delete(firestore.doc('companyUidTestPermits/'+current.uidKey));
   if(name?.lsid===current.lsid)tx.delete(nameRef);
   tx.set(identityRef,{lovelySirenId:current.lsid,state:'deleted',deletedAt:clock()});
   const googleKey=Object.hasOwn(current,'googleKey')?current.googleKey:current.subjectKey;
   if(googleKey)tx.set(firestore.doc('googleSubjects/'+googleKey),{state:'deleted',lovelySirenId:current.lsid});
   tx.set(firestore.doc('firebaseIdentities/'+current.uidKey),{state:'deleted',lovelySirenId:current.lsid});
   tx.set(ref,{state:'completed',secretHash:current.secretHash,completedAt:clock()});
   return {operationId:id,state:'completed'};
  });
 }
}
