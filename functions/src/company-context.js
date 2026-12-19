import {enrollmentMode,enrollmentPermit,protectedDuringAcceptance} from './enrollment-control.js';
import {AccountError,publishedPolicies} from './accounts.js';
import {companyPrincipal,readPrincipalPermit,validCompanyBinding} from './company-principal.js';
const fail=(s,c)=>{throw new AccountError(s,c);};
const idPattern=/^lsid_[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
export function createAccountContext({firestore,auth,projectId,enabled=()=>false,clock=Date.now}){
 async function authenticate(idToken){
  if(!enabled())fail(503,'not-ready');
  return companyPrincipal({auth,projectId,clock},idToken);
 }
 async function read(tx,a,{consent=true,closing=false}={}){
  const [control,uid]=await tx.getAll(firestore.doc('accountControls/basicIdentity'),firestore.doc('firebaseIdentities/'+a.uidKey));
  const c=control.data(),u=uid.data(),mode=enrollmentMode(c);
  if(!enabled()||!mode)fail(503,'not-ready');
  const p=await readPrincipalPermit(tx,firestore,a,u?.subjectKey,clock());
  if(!enrollmentPermit(mode,p,clock()))fail(403,'not-authorized');
  if(!u)fail(404,'missing-company-account');
  if(!idPattern.test(u.lovelySirenId||''))fail(409,'identity-conflict');
  const ref=firestore.doc('lovelySirenIdentities/'+u.lovelySirenId);
  const r=(await tx.get(ref)).data();
  const googleRef=a.googleKey?firestore.doc('googleSubjects/'+a.googleKey):null;
  const g=googleRef?(await tx.get(googleRef)).data():null;
  if(!validCompanyBinding(a,u,r,g,closing))fail(409,'identity-conflict');
  if(r.ageCategory!=='adult'||(!closing&&r.state!=='active')||closing&&!['active','closing'].includes(r.state))fail(403,'account-unavailable');
  if(a.provider==='password'&&r.membership!=='full'&&r.registrationMethod!=='password')fail(403,'membership-required');
  const docs=publishedPolicies(c.policy,clock()),accept=r.policyAcceptance;
  if(consent&&(!accept||accept.termsVersion!==docs.terms.version||accept.privacyVersion!==docs.privacy.version||accept.termsSha256!==docs.terms.sha256||accept.privacySha256!==docs.privacy.sha256))fail(428,'consent-required');
  return {record:r,ref,docs,protectedPlayer:protectedDuringAcceptance(mode,p),subjectRef:g?googleRef:null,googleKey:g?a.googleKey:null,uidRef:firestore.doc('firebaseIdentities/'+a.uidKey)};
 }
 function recent(a){if(!Number.isFinite(a.authTime)||a.authTime>clock()/1000||clock()/1000-a.authTime>300)fail(401,'recent-login-required');}
 return {authenticate,read,recent};
}
