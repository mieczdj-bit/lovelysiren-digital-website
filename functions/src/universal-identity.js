import {randomUUID,randomBytes} from 'node:crypto';
import {companyUsername} from './ecosystem-access.js';
import {eligibleAdult,publishedPolicies,AccountError} from './accounts.js';
import {enrollmentMode,enrollmentPermit} from './enrollment-control.js';
import {companyPrincipal,readPrincipalPermit,validCompanyBinding,identityHash} from './company-principal.js';
const fail=(s,c)=>{throw new AccountError(s,c);};
export function personalFields(input,now){
 const name=v=>typeof v==='string'&&[...v.trim()].length>=1&&[...v.trim()].length<=80&&/^[\p{L}\p{M} .’'-]+$/u.test(v.trim());
 if(!name(input?.firstName)||!name(input?.lastName))fail(400,'invalid-personal-information');
 if(!eligibleAdult(input.birthDate,now))fail(403,'eligibility-required');
 return {firstName:input.firstName.trim(),lastName:input.lastName.trim(),birthDate:input.birthDate};
}
export function createUniversalIdentity({firestore,auth,projectId,enabled=()=>false,clock=Date.now,uuid=randomUUID}){
 return async function initialize(input,idToken){
  if(!enabled())fail(503,'not-ready');
  if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).some(k=>!['firstName','lastName','birthDate','accepted','termsVersion','privacyVersion'].includes(k)))fail(400,'invalid-input');
  const a=await companyPrincipal({auth,projectId,clock},idToken,{recent:true});
  const candidate='lsid_'+uuid(),displayName='Player_'+randomBytes(4).toString('hex');
  if(!/^lsid_[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(candidate))fail(503,'identity-conflict');
  return firestore.runTransaction(async tx=>{
   const uidRef=firestore.doc('firebaseIdentities/'+a.uidKey),googleRef=a.googleKey?firestore.doc('googleSubjects/'+a.googleKey):null;
   const [control,uid]=await tx.getAll(firestore.doc('accountControls/basicIdentity'),uidRef);
   const c=control.data(),u=uid.data(),mode=enrollmentMode(c);
   if(!mode||!enabled())fail(503,'not-ready');
   const permit=await readPrincipalPermit(tx,firestore,a,u?.subjectKey,clock(),{allowEmailEnrollment:!u});
   if(!enrollmentPermit(mode,permit,clock()))fail(403,'not-authorized');
   if(permit?.publicEnrollment&&(mode!=='production-approved'||permit.approvalReference!==c?.approvalReference))fail(403,'not-authorized');
   const g=googleRef?(await tx.get(googleRef)).data():null;
   const docs=publishedPolicies(c.policy,clock());
   if(u){
    const r=(await tx.get(firestore.doc('lovelySirenIdentities/'+u.lovelySirenId))).data();
    if(!validCompanyBinding(a,u,r,g)||r.state!=='active')fail(409,'identity-conflict');
    const p=r.policyAcceptance;
    if(!p||p.termsSha256!==docs.terms.sha256||p.privacySha256!==docs.privacy.sha256||
     p.termsVersion!==docs.terms.version||p.privacyVersion!==docs.privacy.version)fail(428,'consent-required');
    return {lovelySirenId:u.lovelySirenId,membership:u.membership,created:false};
   }
   let reEnroll=false;
   if(a.provider==='google.com'&&g){
    if(g.state!=='deleted'||!/^lsid_[0-9a-f-]{36}$/.test(g.lovelySirenId||''))fail(409,'identity-conflict');
    const old=(await tx.get(firestore.doc('lovelySirenIdentities/'+g.lovelySirenId))).data();
    if(old?.state!=='deleted'||old.lovelySirenId!==g.lovelySirenId)fail(409,'identity-conflict');
    reEnroll=true;
   }
   let personal,accepted=input;
   if(a.provider==='password'){
    const pending=(await tx.get(firestore.doc(permit.emailEnrollment?'pendingCustomerRegistrations/'+identityHash(a.email.toLowerCase()):'pendingCompanyRegistrations/'+a.uidKey))).data();
    if(!pending||(!permit.emailEnrollment&&(pending.uid!==a.uid||pending.state!=='pendingVerification'))||
     permit.emailEnrollment&&pending.state!=='prepared'||pending.expiresAt<=clock())fail(403,'verification-expired');
    if(permit.publicEnrollment){
     if(pending.ageEligible!==true||typeof pending.firstName!=='string'||typeof pending.lastName!=='string')fail(403,'verification-expired');
     personal={firstName:pending.firstName,lastName:pending.lastName};
    }else personal=personalFields(pending,clock());
    accepted=pending;
   }else personal=personalFields(input,clock());
   if(accepted.accepted!==true||accepted.termsVersion!==docs.terms.version||accepted.privacyVersion!==docs.privacy.version)fail(403,'consent-required');
   const subjectKey=a.provider==='google.com'?a.googleKey:a.passwordKey;
   const name=companyUsername({lovelySirenId:candidate}),nameRef=firestore.doc('companyUsernames/'+name.toLowerCase());
   const idRef=firestore.doc('lovelySirenIdentities/'+candidate);
   const [id,n]=await tx.getAll(idRef,nameRef);
   if(id.exists||n.exists)fail(409,'retry-later');
   const durablePurpose=['permanent-player','play-reviewer'].includes(permit?.purpose)&&
    typeof permit.approvalReference==='string'&&/^[A-Za-z0-9._-]{8,100}$/.test(permit.approvalReference);
   if(durablePurpose){
    tx.create(firestore.doc('companyControlledAccounts/'+a.uidKey),{enabled:true,purpose:permit.purpose,
     subjectKey,lsid:candidate,approvalReference:permit.approvalReference,createdAt:clock()});
    tx.create(firestore.collection('accountEnrollmentAudit').doc(),{action:'controlled-account-initialized',
     uid:a.uid,lsid:candidate,purpose:permit.purpose,reference:permit.approvalReference,at:clock()});
    if(permit.emailEnrollment){
     const enrollment=firestore.doc((a.provider==='google.com'?'controlledEnrollmentEmails/':'pendingCustomerRegistrations/')+identityHash(a.email.toLowerCase()));
     if(a.provider==='google.com')tx.update(enrollment,{state:'consumed',uid:a.uid,subjectKey,consumedAt:clock(),lsid:candidate});
     else tx.set(enrollment,{state:'consumed',uid:a.uid,subjectKey,consumedAt:clock(),lsid:candidate,expiresAt:clock()+86400000});
    }
   }
   if(permit?.purpose==='disposable-test'&&permit.emailEnrollment){
    if(a.provider==='google.com'){
     if(permit.provider!=='google.com'||permit.expiresAt<=clock())fail(403,'verification-expired');
     tx.create(firestore.doc('companyUidTestPermits/'+a.uidKey),{enabled:true,purpose:'disposable-test',
      expiresAt:permit.expiresAt,approvalReference:permit.approvalReference,lsid:candidate});
     tx.update(firestore.doc('controlledEnrollmentEmails/'+identityHash(a.email.toLowerCase())),
      {state:'consumed',uid:a.uid,lsid:candidate,subjectKey,consumedAt:clock()});
    }else{
     const pendingRef=firestore.doc('pendingCustomerRegistrations/'+identityHash(a.email.toLowerCase()));
     const pending=(await tx.get(pendingRef)).data();
     if(!pending?.inviteKey||!/^[a-f0-9]{64}$/.test(pending.inviteKey)||permit.expiresAt<=clock())fail(403,'verification-expired');
     tx.create(firestore.doc('companyUidTestPermits/'+a.uidKey),{enabled:true,purpose:'disposable-test',
      expiresAt:permit.expiresAt,approvalReference:permit.approvalReference,lsid:candidate});
     tx.update(pendingRef,{state:'consumed',uid:a.uid,lsid:candidate,consumedAt:clock()});
     tx.update(firestore.doc('registrationInvitations/'+pending.inviteKey),{state:'consumed'});
    }
   }
   const at=clock(),record={lovelySirenId:candidate,firebaseUid:a.uid,subjectKey,state:'active',companyUsername:name,
    displayName,membership:'basic',registrationMethod:a.provider==='google.com'?'google':'password',createdAt:at,ageCategory:'adult',
    policyAcceptance:{termsVersion:docs.terms.version,termsSha256:docs.terms.sha256,privacyVersion:docs.privacy.version,privacySha256:docs.privacy.sha256,acceptedAt:at}};
   tx.create(idRef,record);tx.create(nameRef,{lsid:candidate});
   tx.create(uidRef,{subjectKey,lovelySirenId:candidate,membership:'basic'});
   if(googleRef&&a.provider==='google.com'){
    const binding={firebaseUid:a.uid,lovelySirenId:candidate,state:'active'};
    if(reEnroll)tx.set(googleRef,binding);else tx.create(googleRef,binding);
   }
   tx.create(firestore.doc('companyPrivateProfiles/'+candidate),{firstName:personal.firstName,lastName:personal.lastName});
   tx.create(firestore.doc('policyAcceptances/'+identityHash(a.uid+':'+docs.terms.sha256+':'+docs.privacy.sha256)),{...record.policyAcceptance,lsid:candidate});
   tx.create(firestore.doc('companyAvatarInventory/'+candidate),{owned:{'cartoon-1':{kind:'standard'}}});
   if(permit?.publicEnrollment&&a.provider==='password')
    tx.delete(firestore.doc('pendingCustomerRegistrations/'+identityHash(a.email.toLowerCase())));
   if(a.provider==='password'&&!permit.emailEnrollment)tx.update(firestore.doc('pendingCompanyRegistrations/'+a.uidKey),{state:'active',lovelySirenId:candidate,verifiedAt:at});
   return {lovelySirenId:candidate,membership:'basic',created:true};
  });
 };
}
