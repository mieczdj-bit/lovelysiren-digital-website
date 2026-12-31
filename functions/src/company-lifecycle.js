import {PRODUCTS} from './admin-products.js';
import {assertEcosystemAccess,companyUsername} from './ecosystem-access.js';
import {moderatedDisplayName} from './display-name.js';
import {createHash,randomBytes} from 'node:crypto';
import {AccountError} from './accounts.js';
import {customerAvatarCatalog} from './customer-avatar-catalog.js';
const hash=s=>createHash('sha256').update(s).digest('hex');
const fail=(s,c)=>{throw new AccountError(s,c);};
const fields=(x,allowed)=>{if(!x||typeof x!=='object'||Array.isArray(x)||Object.keys(x).some(k=>!allowed.includes(k)))fail(400,'invalid-input');};
export function createCompanyLifecycle({firestore,auth,context,clock=Date.now}){
 const {authenticate,read,recent}=context;
 async function deletionProtected(tx,a,record,protectedPlayer){
  const [reviewer,admin]=await tx.getAll(
   firestore.doc('reviewerAccessGrants/'+hash('rta:'+record.lovelySirenId)),
   firestore.doc('adminPermissions/'+a.uid));
  // Preserve all administrator records, even when their role is temporarily disabled.
  return protectedPlayer||reviewer.exists||admin.exists;
 }
 return {
  async profile(input,token){
   fields(input,['displayName','selectedAvatarId']);if(!('displayName' in input)&&!('selectedAvatarId' in input))fail(400,'invalid-input');const a=await authenticate(token);
   if('selectedAvatarId' in input&&(typeof input.selectedAvatarId!=='string'||!/^[-a-z0-9]{1,64}$/.test(input.selectedAvatarId)))fail(400,'invalid-input');
   return firestore.runTransaction(async tx=>{
    const {record,ref}=await read(tx,a);const update={};
    assertEcosystemAccess(record,'profile');
    if('displayName' in input){const namePolicy=(await tx.get(firestore.doc('accountControls/features'))).data()?.displayNamePolicy||{};
     update.displayName=moderatedDisplayName(input.displayName,namePolicy);}
    if('selectedAvatarId' in input){const inventory=(await tx.get(firestore.doc('companyAvatarInventory/'+record.lovelySirenId))).data();
     assertEcosystemAccess(record,'avatars');
     const catalog=await customerAvatarCatalog(tx,firestore,record.lovelySirenId);
     const avatar=catalog.find(v=>v.id===input.selectedAvatarId);
     if(!avatar)fail(403,'avatar-unavailable');
     // Preserve every existing ownership entry and record only the selected entitlement.
     if(!Object.hasOwn(inventory?.owned||{},input.selectedAvatarId)){
      tx.set(firestore.doc('companyAvatarInventory/'+record.lovelySirenId),{
       ...(inventory||{}),owned:{...(inventory?.owned||{}),[input.selectedAvatarId]:{kind:avatar.kind}}
      });
     }
     update.selectedAvatarId=input.selectedAvatarId;}
    tx.update(ref,{...update,updatedAt:clock()});return {lovelySirenId:record.lovelySirenId,...update};
   });
  },
  async readProfile(input,token){fields(input,[]);const a=await authenticate(token);return firestore.runTransaction(async tx=>{const {record:r,protectedPlayer}=await read(tx,a);
   assertEcosystemAccess(r,'profile');
   const avatars=(r.restrictions?.blockedScopes||[]).includes('avatars')?[]:await customerAvatarCatalog(tx,firestore,r.lovelySirenId);
   const protection=await deletionProtected(tx,a,r,protectedPlayer);
   const index=(await tx.get(firestore.doc('companyProductIndex/'+r.lovelySirenId))).data()||{};
   const linkedProducts=[];
   for(const product of PRODUCTS.filter(p=>p.active)){
    const productKey=index[product.serviceId];
    if(typeof productKey!=='string'||!/^[a-f0-9]{64}$/.test(productKey))continue;
    const [forward,reverse]=await tx.getAll(
     firestore.doc('productIdentityLinks/'+productKey),
     firestore.doc('companyProductOwners/'+hash(product.serviceId+':'+r.lovelySirenId)));
    if(forward.data()?.lsid===r.lovelySirenId&&forward.data()?.product===product.serviceId&&
       reverse.data()?.lsid===r.lovelySirenId&&reverse.data()?.productKey===productKey)
     linkedProducts.push({productId:product.id,name:product.name});
   }
   const email=typeof a.user?.email==='string'?a.user.email:null;
   const signInMethods=[...new Set((a.user?.providerData||[]).map(p=>p.providerId).filter(p=>['google.com','password'].includes(p)))];
   const signIn={email,emailVerified:email!==null&&a.user?.emailVerified===true,methods:signInMethods,currentMethod:a.provider||null};
   const selected=r.selectedAvatarId||'cartoon-1';
   return {lovelySirenId:r.lovelySirenId,membership:r.membership,signIn,linkedProducts,companyUsername:companyUsername(r),displayName:r.displayName||companyUsername(r),selectedAvatarId:avatars.some(a=>a.id===selected)?selected:null,avatarIds:avatars.map(a=>a.id),avatars,deletionAllowed:!protection};});},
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
    if(await deletionProtected(tx,a,record,protectedPlayer))fail(403,'controlled-player-protected');
    const emailKey=hash(a.email.toLowerCase()),pending=(await tx.get(firestore.doc('pendingCustomerRegistrations/'+emailKey))).data();
    const disposableEmailKey=['disposable-test','disposable-acceptance'].includes(pending?.purpose)&&pending.uid===a.uid&&pending.lsid===record.lovelySirenId?emailKey:null;
    const googleEnrollment=a.provider==='google.com'?(await tx.get(firestore.doc('controlledEnrollmentEmails/'+emailKey))).data():null;
    const disposableGoogleEmailKey=['disposable-test','disposable-acceptance'].includes(googleEnrollment?.purpose)&&googleEnrollment.provider==='google.com'&&
     googleEnrollment.uid===a.uid&&googleEnrollment.lsid===record.lovelySirenId?emailKey:null;
    operationId=hash('delete:'+a.uid+':'+record.lovelySirenId);
    const opRef=firestore.doc('companyDeletionOperations/'+operationId);
    const old=await tx.get(opRef);if(old.exists){const prior=old.data();if(prior.uid!==a.uid||prior.lsid!==record.lovelySirenId||!['fenced','partial','deleting'].includes(prior.state))fail(409,'deletion-in-progress');tx.update(opRef,{secretHash:hash(secret)});return;}
    tx.update(ref,{state:'closing',deletionOperation:operationId});
    if(subjectRef)tx.update(subjectRef,{state:'closing'});tx.update(uidRef,{state:'closing'});
    tx.create(opRef,{lsid:record.lovelySirenId,uid:a.uid,secretHash:hash(secret),uidKey:a.uidKey,subjectKey:record.subjectKey,googleKey,
     disposableEmailKey,disposableGoogleEmailKey,state:'fenced',cleanupStage:0,createdAt:clock()});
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
  // Recheck protected roles and the identity fence before deleting Auth.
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
   const pendingRef=/^[a-f0-9]{64}$/.test(current.disposableEmailKey||'')?
    firestore.doc('pendingCustomerRegistrations/'+current.disposableEmailKey):null;
   const pending=pendingRef?(await tx.get(pendingRef)).data():null;
   const googleEnrollmentRef=/^[a-f0-9]{64}$/.test(current.disposableGoogleEmailKey||'')?
    firestore.doc('controlledEnrollmentEmails/'+current.disposableGoogleEmailKey):null;
   const googleEnrollment=googleEnrollmentRef?(await tx.get(googleEnrollmentRef)).data():null;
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
   if(['disposable-test','disposable-acceptance'].includes(pending?.purpose)&&pending.uid===current.uid&&pending.lsid===current.lsid)tx.delete(pendingRef);
   if(['disposable-test','disposable-acceptance'].includes(googleEnrollment?.purpose)&&googleEnrollment.provider==='google.com'&&
    googleEnrollment.uid===current.uid&&googleEnrollment.lsid===current.lsid)tx.delete(googleEnrollmentRef);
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
