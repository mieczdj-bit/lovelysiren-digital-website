import {createHash} from 'node:crypto';
import {enrollmentMode,enrollmentPermit} from './enrollment-control.js';
import {AccountError,publishedPolicies} from './accounts.js';
const hash=s=>createHash('sha256').update(s).digest('hex');
const fail=(s,c)=>{throw new AccountError(s,c);};
export function createCompanyResolver({firestore,auth,projectId,enabled=()=>false,clock=Date.now}){
 return async function resolve(idToken){
  if(!enabled())fail(503,'not-ready');
  let token,user;try{token=await auth.verifyIdToken(idToken,true);user=await auth.getUser(token.uid);}catch{fail(401,'sign-in-required');}
  if(!/^[A-Za-z0-9_-]{1,128}$/.test(token.uid||'')||token.sub!==token.uid||token.aud!==projectId||token.iss!=='https://securetoken.google.com/'+projectId||token.firebase?.tenant||!['google.com','password'].includes(token.firebase?.sign_in_provider)||token.email_verified!==true||!token.email||user.uid!==token.uid||user.disabled||!user.emailVerified||user.email!==token.email)fail(403,'not-authorized');
  const google=user.providerData?.find(p=>p.providerId==='google.com')?.uid;
  if(typeof google!=='string'||!/^\d{5,128}$/.test(google)||!token.firebase?.identities?.['google.com']?.includes(google))fail(403,'google-verification-required');
  const key=hash('google.com:'+google);
  return firestore.runTransaction(async tx=>{
   const [control,subject,uid]=await tx.getAll(firestore.doc('accountControls/basicIdentity'),firestore.doc('googleSubjects/'+key),firestore.doc('firebaseIdentities/'+hash(projectId+':'+token.uid)));
   const c=control.data(),s=subject.data(),u=uid.data();
   const mode=enrollmentMode(c);
   if(!enabled()||!mode)fail(503,'not-ready');
   const permit=await tx.get(firestore.doc('basicIdentityTestSubjects/'+key));
   if(!enrollmentPermit(mode,permit.data(),clock()))fail(403,'not-authorized');
   if(!s&&!u)fail(404,'missing-company-account');
   if(!s||!u||s.firebaseUid!==token.uid||s.state!=='active'||u.subjectKey!==key||s.lovelySirenId!==u.lovelySirenId||!/^lsid_[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(s.lovelySirenId||''))fail(409,'identity-conflict');
   const r=(await tx.get(firestore.doc('lovelySirenIdentities/'+s.lovelySirenId))).data();
   if(!r||r.state!=='active'||r.ageCategory!=='adult'||r.firebaseUid!==token.uid||r.subjectKey!==key||r.membership!==u.membership||!['basic','full'].includes(r.membership))fail(403,'account-unavailable');
   if(token.firebase.sign_in_provider==='password'&&r.membership!=='full')fail(403,'membership-required');
   const docs=publishedPolicies(c.policy,clock()),a=r.policyAcceptance;
   if(!a||a.termsSha256!==docs.terms.sha256||a.privacySha256!==docs.privacy.sha256||a.termsVersion!==docs.terms.version||a.privacyVersion!==docs.privacy.version)fail(428,'consent-required');
   return {lovelySirenId:s.lovelySirenId,membership:r.membership};
  });
 };
}
