import {companyUsername} from './ecosystem-access.js';
import {enrollmentMode,enrollmentPermit} from './enrollment-control.js';
import {createHash,randomUUID} from 'node:crypto';
import {eligibleAdult,publishedPolicies,AccountError} from './accounts.js';

const digest=value=>createHash('sha256').update(value).digest('hex');
const reject=(status,code)=>{throw new AccountError(status,code);};
const idPattern=/^lsid_[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

// The Firebase Google provider UID is the Google subject. Never use email as a key.
export function createGoogleBasicIdentity({firestore,auth,projectId,enabled=()=>false,clock=Date.now,uuid=randomUUID}){
 return async function establish(input,idToken){
  if(!enabled())reject(503,'not-ready');
  if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).some(k=>!['birthDate','accepted','termsVersion','privacyVersion'].includes(k)))reject(400,'invalid-input');
  let token,user;
  try{token=await auth.verifyIdToken(idToken,true);user=await auth.getUser(token.uid);}catch{reject(401,'sign-in-required');}
  if(!/^[A-Za-z0-9_-]{1,128}$/.test(token.uid||'')||token.sub!==token.uid||token.aud!==projectId||token.iss!==`https://securetoken.google.com/${projectId}`||token.firebase?.tenant||token.firebase?.sign_in_provider!=='google.com'||token.email_verified!==true||user.uid!==token.uid||user.disabled||user.emailVerified!==true)reject(403,'google-verification-required');
  if(!Number.isFinite(token.auth_time)||token.auth_time>clock()/1000||clock()/1000-token.auth_time>300)reject(401,'recent-login-required');
  const google=user.providerData?.find(p=>p.providerId==='google.com')?.uid;
  if(typeof google!=='string'||!/^\d{5,128}$/.test(google)||!token.firebase?.identities?.['google.com']?.includes(google))reject(403,'google-verification-required');
  const subjectKey=digest('google.com:'+google),uidKey=digest(projectId+':'+token.uid);
  const subjectRef=firestore.doc('googleSubjects/'+subjectKey),uidRef=firestore.doc('firebaseIdentities/'+uidKey);
  const controlRef=firestore.doc('accountControls/basicIdentity');
  const permitRef=firestore.doc('basicIdentityTestSubjects/'+subjectKey);
  // Generate once outside the transaction so retries use the same candidate.
  const candidate='lsid_'+uuid();
  if(!idPattern.test(candidate))reject(503,'identity-conflict');
  return firestore.runTransaction(async tx=>{
   const [control,subject,uid,permit]=await tx.getAll(controlRef,subjectRef,uidRef,permitRef);
   const config=control.data();
   const mode=enrollmentMode(config);
   if(!mode)reject(503,'not-ready');
   if(!enrollmentPermit(mode,permit.data(),clock()))reject(403,'not-authorized');
   // Only a completed deletion may release a Google subject for a fresh UID.
   const previous=subject.data();
   const reenroll=previous?.state==='deleted'&&idPattern.test(previous.lovelySirenId||'')&&previous.lovelySirenId!==candidate&&!uid.exists;
   if(reenroll){
    const old=await tx.get(firestore.doc('lovelySirenIdentities/'+previous.lovelySirenId));
    if(!old.exists||old.data().state!=='deleted'||old.data().lovelySirenId!==previous.lovelySirenId)reject(409,'identity-conflict');
   }
   if((subject.exists||uid.exists)&&!reenroll){
    const s=subject.data(),u=uid.data();
    if(!s||!u||s.firebaseUid!==token.uid||u.subjectKey!==subjectKey||s.lovelySirenId!==u.lovelySirenId||!idPattern.test(s.lovelySirenId||'')||s.state!=='active'||!['basic','full'].includes(u.membership))reject(409,'identity-conflict');
    const canonical=await tx.get(firestore.doc('lovelySirenIdentities/'+s.lovelySirenId));
    if(!canonical.exists||canonical.data().state!=='active'||canonical.data().subjectKey!==subjectKey||canonical.data().firebaseUid!==token.uid||canonical.data().membership!==u.membership||canonical.data().ageCategory!=='adult')reject(409,'identity-conflict');
    const docs=publishedPolicies(config.policy,clock()),a=canonical.data().policyAcceptance;
    if(!a||a.termsVersion!==docs.terms.version||a.privacyVersion!==docs.privacy.version||a.termsSha256!==docs.terms.sha256||a.privacySha256!==docs.privacy.sha256)reject(428,'consent-required');
    return {lovelySirenId:s.lovelySirenId,membership:u.membership||'basic',created:false};
   }
   const docs=publishedPolicies(config.policy,clock());
   if(input.accepted!==true||input.termsVersion!==docs.terms.version||input.privacyVersion!==docs.privacy.version||!eligibleAdult(input.birthDate,clock()))reject(403,'eligibility-required');
   const idRef=firestore.doc('lovelySirenIdentities/'+candidate);
   const username=companyUsername({lovelySirenId:candidate}),nameRef=firestore.doc('companyUsernames/'+username.toLowerCase());
   const [id,name]=await tx.getAll(idRef,nameRef);
   if(id.exists||name.exists)reject(409,'retry-later');
   const createdAt=clock(),record={lovelySirenId:candidate,firebaseUid:token.uid,subjectKey,state:'active',companyUsername:companyUsername({lovelySirenId:candidate}),membership:'basic',createdAt,ageCategory:'adult',policyAcceptance:{termsVersion:docs.terms.version,termsSha256:docs.terms.sha256,privacyVersion:docs.privacy.version,privacySha256:docs.privacy.sha256,acceptedAt:createdAt}};
   tx.create(idRef,record);tx.create(nameRef,{lsid:candidate});
   if(reenroll)tx.set(subjectRef,{firebaseUid:token.uid,lovelySirenId:candidate,state:'active'});
   else tx.create(subjectRef,{firebaseUid:token.uid,lovelySirenId:candidate,state:'active'});
   tx.create(uidRef,{subjectKey,lovelySirenId:candidate,membership:'basic'});
   tx.create(firestore.doc('companyAvatarInventory/'+candidate),{owned:{'cartoon-1':{kind:'standard'}}});
   return {lovelySirenId:candidate,membership:'basic',created:true};
  });
 };
}
