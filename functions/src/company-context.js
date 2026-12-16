import {createHash,randomBytes} from 'node:crypto';
import {enrollmentMode,enrollmentPermit} from './enrollment-control.js';
import {AccountError,publishedPolicies} from './accounts.js';
const hash=s=>createHash('sha256').update(s).digest('hex');
const fail=(s,c)=>{throw new AccountError(s,c);};
const idPattern=/^lsid_[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
export function createAccountContext({firestore,auth,projectId,enabled=()=>false,clock=Date.now}){
 async function authenticate(idToken){
  if(!enabled())fail(503,'not-ready');
  let t,u;try{t=await auth.verifyIdToken(idToken,true);u=await auth.getUser(t.uid);}catch{fail(401,'sign-in-required');}
  if(!/^[A-Za-z0-9_-]{1,128}$/.test(t.uid||'')||t.sub!==t.uid||t.aud!==projectId||t.iss!=='https://securetoken.google.com/'+projectId||t.firebase?.tenant||!['google.com','password'].includes(t.firebase?.sign_in_provider)||t.email_verified!==true||!t.email||u.uid!==t.uid||u.disabled||!u.emailVerified||u.email!==t.email)fail(403,'not-authorized');
  const google=u.providerData?.find(p=>p.providerId==='google.com')?.uid;
  if(typeof google!=='string'||!/^\d{5,128}$/.test(google)||!t.firebase?.identities?.['google.com']?.includes(google))fail(403,'not-authorized');
  return {uid:t.uid,subjectKey:hash('google.com:'+google),uidKey:hash(projectId+':'+t.uid),authTime:t.auth_time,provider:t.firebase.sign_in_provider};
 }
 async function read(tx,a,{consent=true,closing=false}={}){
  const [control,permit,subject,uid]=await tx.getAll(firestore.doc('accountControls/basicIdentity'),firestore.doc('basicIdentityTestSubjects/'+a.subjectKey),firestore.doc('googleSubjects/'+a.subjectKey),firestore.doc('firebaseIdentities/'+a.uidKey));
  const c=control.data(),p=permit.data(),s=subject.data(),u=uid.data();
  const mode=enrollmentMode(c);
  if(!enabled()||!mode)fail(503,'not-ready');
  if(!enrollmentPermit(mode,p,clock()))fail(403,'not-authorized');
  if(!s&&!u)fail(404,'missing-company-account');
  if(!s||!u||s.firebaseUid!==a.uid||u.subjectKey!==a.subjectKey||s.lovelySirenId!==u.lovelySirenId||!idPattern.test(s.lovelySirenId||''))fail(409,'identity-conflict');
  const ref=firestore.doc('lovelySirenIdentities/'+s.lovelySirenId),r=(await tx.get(ref)).data();
  if(!r||r.firebaseUid!==a.uid||r.subjectKey!==a.subjectKey||r.membership!==u.membership||!['basic','full'].includes(r.membership)||r.ageCategory!=='adult'||(!closing&&r.state!=='active')||closing&&!['active','closing'].includes(r.state))fail(403,'account-unavailable');
  if(a.provider==='password'&&r.membership!=='full')fail(403,'membership-required');
  const docs=publishedPolicies(c.policy,clock()),accept=r.policyAcceptance;
  if(consent&&(!accept||accept.termsVersion!==docs.terms.version||accept.privacyVersion!==docs.privacy.version||accept.termsSha256!==docs.terms.sha256||accept.privacySha256!==docs.privacy.sha256))fail(428,'consent-required');
  return {record:r,ref,docs,subjectRef:firestore.doc('googleSubjects/'+a.subjectKey),uidRef:firestore.doc('firebaseIdentities/'+a.uidKey)};
 }
 function recent(a){if(!Number.isFinite(a.authTime)||a.authTime>clock()/1000||clock()/1000-a.authTime>300)fail(401,'recent-login-required');}
 return {authenticate,read,recent};
}
