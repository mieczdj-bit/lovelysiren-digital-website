import {randomBytes} from 'node:crypto';
import {expirationFields,validExpiration} from './retention.js';
import {enrollmentMode,enrollmentPermit} from './enrollment-control.js';
import {AccountError,publishedPolicies} from './accounts.js';
import {companyPrincipal,readPrincipalPermit,validCompanyBinding,identityHash} from './company-principal.js';
import {passwordSignInGrant} from './company-signin-guard.js';
const fail=(s,c)=>{throw new AccountError(s,c);};
export function createMembershipUpgrade({firestore,auth,projectId,enabled=()=>false,clock=Date.now}){
 async function principal(token){return companyPrincipal({auth,projectId,clock},token,{recent:true});}
 async function readState(tx,a){
  const [control,uid]=await tx.getAll(firestore.doc('accountControls/basicIdentity'),firestore.doc('firebaseIdentities/'+a.uidKey));
  const config=control.data(),u=uid.data(),mode=enrollmentMode(config);
  if(!enabled()||!mode)fail(503,'not-ready');
  const permit=await readPrincipalPermit(tx,firestore,a,u?.subjectKey,clock());
  if(!enrollmentPermit(mode,permit,clock()))fail(403,'not-authorized');
  if(!u||!/^lsid_[0-9a-f-]{36}$/.test(u.lovelySirenId||''))fail(409,'identity-conflict');
  const ref=firestore.doc('lovelySirenIdentities/'+u.lovelySirenId),record=(await tx.get(ref)).data();
  const g=a.provider==='google.com'?(await tx.get(firestore.doc('googleSubjects/'+a.googleKey))).data():null;
  if(!validCompanyBinding(a,u,record,g)||record.state!=='active')fail(409,'identity-conflict');
  return {config,uidRef:firestore.doc('firebaseIdentities/'+a.uidKey),recordRef:ref,record};
 }
 return {
  async prepare(input,token){
   if(!enabled())fail(503,'not-ready');
   if(!input||Object.keys(input).some(k=>!['accepted','termsVersion','privacyVersion'].includes(k)))fail(400,'invalid-input');
   const a=await principal(token),secret=randomBytes(32).toString('base64url');
   return firestore.runTransaction(async tx=>{
    const {config,record}=await readState(tx,a),docs=publishedPolicies(config.policy,clock());
    if(input.accepted!==true||input.termsVersion!==docs.terms.version||input.privacyVersion!==docs.privacy.version)fail(403,'consent-required');
    if(record.membership==='full')return {membership:'full',lovelySirenId:record.lovelySirenId};
    tx.create(firestore.doc('membershipGrants/'+identityHash(secret)),{uid:a.uid,subjectKey:record.subjectKey,lsid:record.lovelySirenId,
     terms:docs.terms.sha256,privacy:docs.privacy.sha256,...expirationFields(clock()+300000)});
    const passwordGrant=passwordSignInGrant(a.uidKey,record,clock()+300000);
    tx.set(firestore.doc(passwordGrant.ref),passwordGrant.data);
    return {grant:secret,membership:'basic',lovelySirenId:record.lovelySirenId};
   });
  },
  async complete(input,token){
   if(!enabled())fail(503,'not-ready');
   if(!input||Object.keys(input).some(k=>k!=='grant')||typeof input.grant!=='string'||!/^[-A-Za-z0-9_]{43}$/.test(input.grant))fail(400,'invalid-input');
   const a=await principal(token);
   if(a.provider!=='password'||!a.user.providerData?.some(p=>p.providerId==='password'))fail(403,'not-linked');
   return firestore.runTransaction(async tx=>{
    const {config,uidRef,recordRef,record}=await readState(tx,a);
    const grantRef=firestore.doc('membershipGrants/'+identityHash(input.grant)),grant=(await tx.get(grantRef)).data();
    if(!grant||grant.uid!==a.uid||grant.subjectKey!==record.subjectKey||grant.lsid!==record.lovelySirenId||!validExpiration(grant.expiresAt,clock()))fail(403,'invalid-grant');
    const docs=publishedPolicies(config.policy,clock());
    if(grant.terms!==docs.terms.sha256||grant.privacy!==docs.privacy.sha256)fail(409,'policy-changed');
    if(record.membership==='basic'){
     tx.update(recordRef,{membership:'full',upgradedAt:clock(),membershipAcceptance:{terms:docs.terms.sha256,privacy:docs.privacy.sha256}});
     tx.update(uidRef,{membership:'full'});tx.update(grantRef,{completedAt:clock()});
    }
    return {lovelySirenId:record.lovelySirenId,membership:'full'};
   });
  }
 };
}
