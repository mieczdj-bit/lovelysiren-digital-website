import {randomBytes} from 'node:crypto';
import {AccountError} from './accounts.js';
import {companyPrincipal,identityHash,readPrincipalPermit} from './company-principal.js';
import {enrollmentMode,enrollmentPermit} from './enrollment-control.js';
import {expirationFields,validExpiration} from './retention.js';
const fail=(s,c)=>{throw new AccountError(s,c);};
export function createProviderLinking({firestore,auth,projectId,context,enabled=()=>false,clock=Date.now}){
 return {
  async prepare(token){
   if(!enabled())fail(503,'not-ready');
   const a=await companyPrincipal({auth,projectId,clock},token,{recent:true});
   if(a.provider!=='password')fail(403,'password-reauth-required');
   const secret=randomBytes(32).toString('base64url');
   return firestore.runTransaction(async tx=>{
    const {record}=await context.read(tx,a);
    tx.create(firestore.doc('providerLinkGrants/'+identityHash(secret)),{uid:a.uid,lsid:record.lovelySirenId,...expirationFields(clock()+300000)});
    return {grant:secret,expiresAt:clock()+300000};
   });
  },
  async complete(input,token){
   if(!enabled())fail(503,'not-ready');
   if(!input||Object.keys(input).some(k=>k!=='grant')||!/^[-A-Za-z0-9_]{43}$/.test(input.grant||''))fail(400,'invalid-input');
   const a=await companyPrincipal({auth,projectId,clock},token,{recent:true});
   if(a.provider!=='google.com'||!a.googleKey)fail(403,'google-verification-required');
   return firestore.runTransaction(async tx=>{
    const grantRef=firestore.doc('providerLinkGrants/'+identityHash(input.grant));
    const googleRef=firestore.doc('googleSubjects/'+a.googleKey);
    const [grant,google,uid,control]=await tx.getAll(grantRef,googleRef,firestore.doc('firebaseIdentities/'+a.uidKey),firestore.doc('accountControls/basicIdentity'));
    const g=grant.data(),existing=google.data(),u=uid.data();
    if(!g||g.uid!==a.uid||!validExpiration(g.expiresAt,clock())||!u||g.lsid!==u.lovelySirenId)fail(403,'invalid-grant');
    const permit=await readPrincipalPermit(tx,firestore,a,u.subjectKey,clock());
    if(!enrollmentPermit(enrollmentMode(control.data()),permit,clock()))fail(403,'not-authorized');
    if(existing&&(existing.firebaseUid!==a.uid||existing.lovelySirenId!==g.lsid||existing.state!=='active'))fail(409,'identity-conflict');
    const record=(await tx.get(firestore.doc('lovelySirenIdentities/'+g.lsid))).data();
    if(!record||record.firebaseUid!==a.uid||record.subjectKey!==u.subjectKey||record.state!=='active')fail(409,'identity-conflict');
    if(!existing)tx.create(googleRef,{firebaseUid:a.uid,lovelySirenId:g.lsid,state:'active'});
    tx.update(grantRef,{completedAt:clock()});
    if(!existing)tx.create(firestore.collection('providerLinkAudit').doc(),{uid:a.uid,lsid:g.lsid,provider:'google.com',at:clock()});
    return {lovelySirenId:g.lsid,linked:true};
   });
  }
 };
}
