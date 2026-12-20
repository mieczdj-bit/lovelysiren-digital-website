import {AccountError,publishedPolicies} from './accounts.js';
import {personalFields} from './universal-identity.js';
import {identityHash} from './company-principal.js';
import {enrollmentMode} from './enrollment-control.js';
const fail=(s,c)=>{throw new AccountError(s,c);};

// Prepare consent and an email-bound permit. Firebase signup happens in the
// customer's browser after this succeeds.
export function createCustomerRegistration({firestore,enabled=()=>false,clock=Date.now}){
 return async(input,ip)=>{
  if(!enabled())fail(503,'not-ready');
  if(!input||Object.keys(input).some(k=>!['email','invitation','firstName','lastName','birthDate','accepted','termsVersion','privacyVersion'].includes(k)))
   fail(400,'invalid-input');
  const email=typeof input.email==='string'?input.email.trim().toLowerCase():'';
  if(email.length>254||!/^\S+@[^\s@]+\.[^\s@]+$/.test(email)||!/^[-A-Za-z0-9_]{43}$/.test(input.invitation||''))fail(400,'invalid-input');
  const personal=personalFields(input,clock()),bucket=Math.floor(clock()/600000);
  const rate=firestore.doc('registrationRateLimits/'+identityHash(String(ip)+':'+bucket));
  await firestore.runTransaction(async tx=>{
   const old=(await tx.get(rate)).data(),count=old?.count||0;if(count>=20)fail(429,'rate-limited');
   tx.set(rate,{count:count+1,expiresAt:new Date((bucket+2)*600000)});
  });
  const invite=firestore.doc('registrationInvitations/'+identityHash(input.invitation));
  const pending=firestore.doc('pendingCustomerRegistrations/'+identityHash(email));
  return firestore.runTransaction(async tx=>{
   const [control,i,prior]=await tx.getAll(firestore.doc('accountControls/basicIdentity'),invite,pending);
   const c=control.data(),p=i.data(),old=prior.data();
   if(enrollmentMode(c)!=='controlled-test'||p?.enabled!==true||!['play-reviewer','disposable-acceptance'].includes(p.purpose)||
    p.emailHash!==identityHash(email)||!Number.isSafeInteger(p.expiresAt)||p.expiresAt<=clock()||
    !Number.isSafeInteger(p.permitExpiresAt)||p.permitExpiresAt<p.expiresAt||p.permitExpiresAt>clock()+90*86400000||
    p.purpose==='disposable-acceptance'&&p.permitExpiresAt>clock()+86400000||
    !/^[A-Za-z0-9._-]{8,100}$/.test(p.approvalReference||'')||!['available','reserved'].includes(p.state))
    fail(403,'registration-denied');
   const docs=publishedPolicies(c.policy,clock());
   if(input.accepted!==true||input.termsVersion!==docs.terms.version||input.privacyVersion!==docs.privacy.version)fail(403,'consent-required');
   const inviteKey=identityHash(input.invitation);
   if(old&&(old.inviteKey!==inviteKey||old.state!=='prepared'||old.expiresAt<=clock()))fail(409,'registration-conflict');
   if(!old){
    tx.create(pending,{...personal,inviteKey,purpose:p.purpose,state:'prepared',expiresAt:p.expiresAt,permitExpiresAt:p.permitExpiresAt,
     approvalReference:p.approvalReference,accepted:true,termsVersion:docs.terms.version,privacyVersion:docs.privacy.version});
    tx.update(invite,{state:'reserved'});
   }
   return {state:'ready-for-signup'};
  });
 };
}
