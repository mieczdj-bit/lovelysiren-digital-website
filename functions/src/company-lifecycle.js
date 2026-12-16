import {createHash,randomBytes} from 'node:crypto';
import {AccountError} from './accounts.js';
const hash=s=>createHash('sha256').update(s).digest('hex');
const fail=(s,c)=>{throw new AccountError(s,c);};
const fields=(x,allowed)=>{if(!x||typeof x!=='object'||Array.isArray(x)||Object.keys(x).some(k=>!allowed.includes(k)))fail(400,'invalid-input');};
export function createCompanyLifecycle({firestore,auth,context,clock=Date.now}){
 const {authenticate,read,recent}=context;
 return {
  async profile(input,token){
   fields(input,['displayName']);if(!('displayName' in input))fail(400,'invalid-input');const a=await authenticate(token);
   if('displayName' in input&&(typeof input.displayName!=='string'||[...input.displayName.trim()].length<2||[...input.displayName.trim()].length>40||!/^[\p{L}\p{M}\p{N} ._'’-]+$/u.test(input.displayName.trim())))fail(400,'invalid-input');
   if('selectedAvatarId' in input&&(typeof input.selectedAvatarId!=='string'||!/^[-a-z0-9]{1,64}$/.test(input.selectedAvatarId)))fail(400,'invalid-input');
   return firestore.runTransaction(async tx=>{
    const {record,ref}=await read(tx,a);const update={};
    if('displayName' in input)update.displayName=input.displayName.trim();
    if('selectedAvatarId' in input){const owned=await tx.get(firestore.doc('avatarOwnership/'+record.lovelySirenId+'/items/'+input.selectedAvatarId));if(!owned.exists)fail(403,'avatar-not-owned');update.selectedAvatarId=input.selectedAvatarId;}
    tx.update(ref,{...update,updatedAt:clock()});return {lovelySirenId:record.lovelySirenId,...update};
   });
  },
  async readProfile(input,token){fields(input,[]);const a=await authenticate(token);return firestore.runTransaction(async tx=>{const {record:r}=await read(tx,a);return {lovelySirenId:r.lovelySirenId,membership:r.membership,displayName:r.displayName||null,selectedAvatarId:r.selectedAvatarId||null};});},
  async acceptPolicies(input,token){
   fields(input,['accepted','termsVersion','privacyVersion']);const a=await authenticate(token);recent(a);
   return firestore.runTransaction(async tx=>{
    const {ref,docs}=await read(tx,a,{consent:false});
    if(input.accepted!==true||input.termsVersion!==docs.terms.version||input.privacyVersion!==docs.privacy.version)fail(403,'consent-required');
    const acceptance={termsVersion:docs.terms.version,privacyVersion:docs.privacy.version,termsSha256:docs.terms.sha256,privacySha256:docs.privacy.sha256,acceptedAt:clock()};
    const history=firestore.doc('policyAcceptances/'+hash(a.uid+':'+docs.terms.sha256+':'+docs.privacy.sha256)),prior=await tx.get(history);
    if(!prior.exists)tx.create(history,acceptance);tx.update(ref,{policyAcceptance:acceptance});return {accepted:true};
   });
  },
  async deleteAccount(input,token){
   fields(input,['confirm']);if(input.confirm!==true)fail(400,'confirmation-required');
   const a=await authenticate(token);recent(a);
   const operationId=hash('delete:'+a.uid),secret=randomBytes(32).toString('base64url'),opRef=firestore.doc('companyDeletionOperations/'+operationId);
   // Fence first. Tombstone mappings permanently prevent reallocation.
   await firestore.runTransaction(async tx=>{
    const {record,ref,subjectRef,uidRef}=await read(tx,a,{consent:false,closing:true});
    const old=await tx.get(opRef);if(old.exists){const prior=old.data();if(prior.uid!==a.uid||prior.lsid!==record.lovelySirenId||!['fenced','partial'].includes(prior.state))fail(409,'deletion-in-progress');tx.update(opRef,{secretHash:hash(secret)});return;}
    tx.update(ref,{state:'closing',deletionOperation:operationId});
    tx.update(subjectRef,{state:'closing'});tx.update(uidRef,{state:'closing'});
    tx.create(opRef,{lsid:record.lovelySirenId,uid:a.uid,secretHash:hash(secret),uidKey:a.uidKey,subjectKey:a.subjectKey,state:'fenced',createdAt:clock()});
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
  try{await auth.deleteUser(op.uid);}catch(e){if(e.code!=='auth/user-not-found'){const state=await firestore.runTransaction(async tx=>{const current=(await tx.get(ref)).data();if(!current||current.secretHash!==hash(secret))fail(403,'invalid-operation');if(current.state==='completed')return 'completed';tx.update(ref,{state:'partial'});return 'partial';});return state==='completed'?{operationId:id,state}:{operationId:id,state,secret};}}
  await firestore.runTransaction(async tx=>{
   const current=(await tx.get(ref)).data();if(!current||current.secretHash!==hash(secret))fail(403,'invalid-operation');
   const identityRef=firestore.doc('lovelySirenIdentities/'+current.lsid),identity=(await tx.get(identityRef)).data();
   if(current.state==='completed')return;
   if(identity?.state!=='closing')fail(409,'lifecycle-conflict');
   const subjectRef=firestore.doc('googleSubjects/'+current.subjectKey),uidRef=firestore.doc('firebaseIdentities/'+current.uidKey);
   const indexRef=firestore.doc('companyProductIndex/'+current.lsid),index=(await tx.get(indexRef)).data()||{};
   // Private admin mail and read state are personal account data. Read before
   // writing so the entire bounded cleanup remains one atomic transaction.
   const [privateMail,mailReads]=await Promise.all([
    tx.get(firestore.collection('adminMail').where('data.audience.accountId','==',current.lsid).limit(151)),
    tx.get(firestore.collection('adminMailRead').where('account','==',current.lsid).limit(151))
   ]);
   if(privateMail.size>150||mailReads.size>150)fail(409,'capacity-review-required');
   for(const d of [...privateMail.docs,...mailReads.docs])tx.delete(d.ref);
   for(const [product,key] of Object.entries(index)){
    tx.delete(firestore.doc('productIdentityLinks/'+key));
    tx.delete(firestore.doc('companyProductOwners/'+hash(product+':'+current.lsid)));
   }
   tx.delete(indexRef);
   // Feature data is stored in bounded, top-level per-account documents.
   for(const collection of ['companyProfiles','companyProgress','companyRewards','companyAvatarInventory','companyEventInbox','companyStatistics']){
    tx.delete(firestore.doc(collection+'/'+current.lsid));
   }
   tx.set(identityRef,{lovelySirenId:current.lsid,state:'deleted',deletedAt:clock()});
   tx.set(subjectRef,{state:'deleted',lovelySirenId:current.lsid});
   tx.set(uidRef,{state:'deleted',lovelySirenId:current.lsid});
   tx.update(ref,{state:'completed',completedAt:clock()});
  });
  return {operationId:id,state:'completed'};
 }
}
