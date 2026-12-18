import {createHash,randomBytes} from 'node:crypto';
import {expirationFields,validExpiration} from './retention.js';
import {enrollmentMode,enrollmentPermit} from './enrollment-control.js';
import {AccountError,publishedPolicies} from './accounts.js';
const hash=s=>createHash('sha256').update(s).digest('hex');
const fail=(s,c)=>{throw new AccountError(s,c);};
const idPattern=/^lsid_[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
export function createMembershipUpgrade({firestore,auth,projectId,enabled=()=>false,clock=Date.now}){
 async function authenticate(idToken,provider){
  let token,user;try{token=await auth.verifyIdToken(idToken,true);user=await auth.getUser(token.uid);}catch{fail(401,'sign-in-required');}
  if(!/^[A-Za-z0-9_-]{1,128}$/.test(token.uid||'')||token.sub!==token.uid||token.aud!==projectId||token.iss!==`https://securetoken.google.com/${projectId}`||token.firebase?.tenant||token.firebase?.sign_in_provider!==provider||token.email_verified!==true||!token.email||user.uid!==token.uid||user.disabled||!user.emailVerified||user.email!==token.email)fail(403,'not-authorized');
  if(!Number.isFinite(token.auth_time)||token.auth_time>clock()/1000||clock()/1000-token.auth_time>300)fail(401,'recent-login-required');
  const google=user.providerData?.find(p=>p.providerId==='google.com')?.uid;
  if(typeof google!=='string'||!/^\d{5,128}$/.test(google)||!token.firebase?.identities?.['google.com']?.includes(google))fail(403,'google-verification-required');
  return {token,user,subjectKey:hash('google.com:'+google),uidKey:hash(projectId+':'+token.uid)};
 }
 async function readState(tx,a){
  const [control,subject,uid]=await tx.getAll(firestore.doc('accountControls/basicIdentity'),firestore.doc('googleSubjects/'+a.subjectKey),firestore.doc('firebaseIdentities/'+a.uidKey));
  const config=control.data(),s=subject.data(),u=uid.data();
  if(!enabled()||!enrollmentMode(config))fail(503,'not-ready');
  if(!s||!u||s.firebaseUid!==a.token.uid||s.state!=='active'||u.subjectKey!==a.subjectKey||s.lovelySirenId!==u.lovelySirenId||!idPattern.test(s.lovelySirenId||''))fail(409,'identity-conflict');
  const ref=firestore.doc('lovelySirenIdentities/'+s.lovelySirenId),snap=await tx.get(ref),record=snap.data();
  if(!record||record.state!=='active'||record.subjectKey!==a.subjectKey||record.firebaseUid!==a.token.uid||!['basic','full'].includes(record.membership)||record.membership!==u.membership)fail(403,'account-unavailable');
  return {config,uidRef:firestore.doc('firebaseIdentities/'+a.uidKey),recordRef:ref,record};
 }
 return {
  async prepare(input,idToken){
   if(!enabled())fail(503,'not-ready');
   if(!input||Object.keys(input).some(k=>!['accepted','termsVersion','privacyVersion'].includes(k)))fail(400,'invalid-input');
   const a=await authenticate(idToken,'google.com'),secret=randomBytes(32).toString('base64url');
   return firestore.runTransaction(async tx=>{
    const {config,record}=await readState(tx,a);
    const permit=await tx.get(firestore.doc('basicIdentityTestSubjects/'+a.subjectKey));
    if(!enrollmentPermit(enrollmentMode(config),permit.data(),clock()))fail(403,'not-authorized');
    const docs=publishedPolicies(config.policy,clock());
    if(input.accepted!==true||input.termsVersion!==docs.terms.version||input.privacyVersion!==docs.privacy.version)fail(403,'consent-required');
    if(record.membership==='full')return {membership:'full',lovelySirenId:record.lovelySirenId};
    tx.create(firestore.doc('membershipGrants/'+hash(secret)),{uid:a.token.uid,subjectKey:a.subjectKey,lsid:record.lovelySirenId,terms:docs.terms.sha256,privacy:docs.privacy.sha256,...expirationFields(clock()+300000)});
    return {grant:secret,membership:'basic',lovelySirenId:record.lovelySirenId};
   });
  },
  async complete(input,idToken){
   if(!enabled())fail(503,'not-ready');
   if(!input||Object.keys(input).some(k=>k!=='grant')||typeof input.grant!=='string'||!/^[-A-Za-z0-9_]{43}$/.test(input.grant))fail(400,'invalid-input');
   // Client links a password credential to the currently signed-in Google user,
   // then reauthenticates with that password. Firebase enforces provider uniqueness.
   const a=await authenticate(idToken,'password');
   if(!a.user.providerData?.some(p=>p.providerId==='password'))fail(403,'not-linked');
   return firestore.runTransaction(async tx=>{
    const {config,uidRef,recordRef,record}=await readState(tx,a);
    const grantRef=firestore.doc('membershipGrants/'+hash(input.grant)),grant=(await tx.get(grantRef)).data();
    if(!grant||grant.uid!==a.token.uid||grant.subjectKey!==a.subjectKey||grant.lsid!==record.lovelySirenId||!validExpiration(grant.expiresAt,clock()))fail(403,'invalid-grant');
    const permit=await tx.get(firestore.doc('basicIdentityTestSubjects/'+a.subjectKey));
    if(!enrollmentPermit(enrollmentMode(config),permit.data(),clock()))fail(403,'not-authorized');
    const docs=publishedPolicies(config.policy,clock());
    if(grant.terms!==docs.terms.sha256||grant.privacy!==docs.privacy.sha256)fail(409,'policy-changed');
    if(record.membership==='basic'){
     tx.update(recordRef,{membership:'full',upgradedAt:clock(),membershipAcceptance:{terms:docs.terms.sha256,privacy:docs.privacy.sha256}});
     tx.update(uidRef,{membership:'full'});
     tx.update(grantRef,{completedAt:clock()});
    }
    return {lovelySirenId:record.lovelySirenId,membership:'full'};
   });
  }
 };
}
