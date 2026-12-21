import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {createRequire} from 'node:module';
import {createUniversalIdentity} from '../functions/src/universal-identity.js';
import {createAccountContext} from '../functions/src/company-context.js';
import {createCompanyLifecycle} from '../functions/src/company-lifecycle.js';
import {createCompanyFeatures} from '../functions/src/company-features.js';
import {createCustomerPortal} from '../functions/src/customer-portal.js';
import {identityHash,uidIdentityKey} from '../functions/src/company-principal.js';
import {customerActivityAllowed} from '../functions/src/customer-activity-authorization.js';
if(process.env.FIRESTORE_EMULATOR_HOST!=='127.0.0.1:18080'||
 process.env.FIREBASE_AUTH_EMULATOR_HOST!=='127.0.0.1:19109')throw Error('Isolated emulators required');
process.env.FUNCTIONS_EMULATOR='true';
const require=createRequire(new URL('../functions/package.json',import.meta.url));
const {initializeApp,deleteApp}=require('firebase-admin/app');
const {getAuth}=require('firebase-admin/auth'),{getFirestore}=require('firebase-admin/firestore');
const projectId='demo-lovelysiren-company',app=initializeApp({projectId},'completion-'+randomUUID());
const auth=getAuth(app),db=getFirestore(app),email=randomUUID()+'@example.test';
const password='Local-test-'+randomUUID(),newPassword='Reset-test-'+randomUUID(),now=Date.now();
async function rest(action,body){
 const r=await fetch('http://127.0.0.1:19109/identitytoolkit.googleapis.com/v1/accounts:'+action+'?key=emulator-only',{
  method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
 assert.equal(r.status,200,action);return r.json();
}
const policy={approved:true,minimumAge:18,termsVersion:'v1',privacyVersion:'v2',documents:{
 terms:{kind:'website-terms',status:'test-fixture',version:'v1',effectiveDate:'2026-01-01',sha256:'a'.repeat(64),url:'https://example.test/terms'},
 privacy:{kind:'website-privacy',status:'test-fixture',version:'v2',effectiveDate:'2026-01-01',sha256:'b'.repeat(64),url:'https://example.test/privacy'}}};
let uid,otherUid;
try{
 // Other suites may share this emulator and change catalog points.
 await db.doc('accountControls/features').delete();
 const env={COMPANY_CUSTOMER_WEBSITE_ACHIEVEMENTS_ENABLED:'true',COMPANY_RELEASE_CONFIG:JSON.stringify({
  customerWebsiteAchievementsAuthorization:{mode:'website-events-v1',reference:'local-test-012',approvedAt:now}})};
 assert.equal(customerActivityAllowed(env,()=>true,'achievements'),true);
 assert.equal(customerActivityAllowed(env,()=>true,'mailbox'),false);
 assert.equal(customerActivityAllowed(env,()=>false,'achievements'),false);
 const signup=await rest('signUp',{email,password,returnSecureToken:true});uid=signup.localId;
 await auth.updateUser(uid,{emailVerified:true});
 const key=uidIdentityKey(projectId,uid);
 await db.doc('accountControls/basicIdentity').set({enabled:true,mode:'controlled-test',policy});
 await db.doc('companyUidTestPermits/'+key).set({enabled:true,expiresAt:now+600000});
 await db.doc('pendingCompanyRegistrations/'+key).set({uid,state:'pendingVerification',expiresAt:now+600000,
  firstName:'Local',lastName:'Tester',birthDate:'1990-01-01',accepted:true,termsVersion:'v1',privacyVersion:'v2'});
 await rest('sendOobCode',{requestType:'PASSWORD_RESET',email});
 const codes=await (await fetch('http://127.0.0.1:19109/emulator/v1/projects/'+projectId+'/oobCodes')).json();
 const code=codes.oobCodes.find(c=>c.email===email&&c.requestType==='PASSWORD_RESET')?.oobCode;
 assert.ok(code);await rest('resetPassword',{oobCode:code,newPassword});
 const login=await rest('signInWithPassword',{email,password:newPassword,returnSecureToken:true}),token=login.idToken;
 const opts={firestore:db,auth,projectId,enabled:()=>true};
 const identity=createUniversalIdentity(opts),context=createAccountContext(opts);
 const {lovelySirenId:id}=await identity({},token);
 const features=createCompanyFeatures({firestore:db,context,enabled:()=>false,websiteEnabled:()=>true});
 await db.doc('companyProgress/'+id).set({legacy:true});
 await assert.rejects(()=>features.websiteVisit(token,'sign-in'),e=>e.code==='balance-review-required');
 await db.doc('companyProgress/'+id).delete();
 const visits=await Promise.all(Array.from({length:4},()=>features.websiteVisit(token,'sign-in')));
 assert.equal(visits.filter(v=>!v.duplicate).length,1);
 assert.equal((await db.doc('companyRewards/'+id).get()).data().available,15);
 const mail=createCustomerPortal({firestore:db,context,enabled:()=>true});
 const message='test-'+randomUUID(),at=Date.now()-1000;
 await db.doc('adminMail/'+message).set({status:'published',publishedAt:at,syncAt:at,deliveryTargets:['account:'+id],
  data:{subject:'Local fixture',body:'Local only',category:'test',expiresAt:at+600000,
   audience:{kind:'account',accountId:id},attachments:[{id:'reward-0',kind:'pearls',amount:5}]}});
 assert.ok((await mail.mailbox(token)).messages.some(m=>m.id===message));
 assert.deepEqual(await mail.mailAction(token,message,'delete'),{protected:true});
 const otherEmail=randomUUID()+'@example.test',otherPassword='Local-test-'+randomUUID();
 const other=await rest('signUp',{email:otherEmail,password:otherPassword,returnSecureToken:true});otherUid=other.localId;
 await auth.updateUser(otherUid,{emailVerified:true});
 const otherKey=uidIdentityKey(projectId,otherUid);
 await db.doc('companyUidTestPermits/'+otherKey).set({enabled:true,expiresAt:now+600000});
 await db.doc('pendingCompanyRegistrations/'+otherKey).set({uid:otherUid,state:'pendingVerification',expiresAt:now+600000,
  firstName:'Other',lastName:'Tester',birthDate:'1990-01-01',accepted:true,termsVersion:'v1',privacyVersion:'v2'});
 const otherLogin=await rest('signInWithPassword',{email:otherEmail,password:otherPassword,returnSecureToken:true});
 await identity({},otherLogin.idToken);
 await assert.rejects(()=>mail.mailAction(otherLogin.idToken,message,'claim'),e=>e.code==='not-found');
 assert.ok(!(await mail.mailbox(otherLogin.idToken)).messages.some(m=>m.id===message));
 // Reproduces the reviewed candidate's limitation. No page is visited here.
 const asserted=await features.websiteVisit(otherLogin.idToken,'achievements-page');
 assert.equal(asserted.duplicate,false);
 await mail.markRead(token,message);
 assert.ok((await mail.mailbox(token)).messages.find(m=>m.id===message)?.readAt);
 const claims=await Promise.all(Array.from({length:4},()=>mail.mailAction(token,message,'claim')));
 assert.equal(claims.filter(c=>!c.duplicate).length,1);
 assert.equal((await db.doc('companyRewards/'+id).get()).data().available,20);
 const life=createCompanyLifecycle({firestore:db,auth,context});
 await db.doc('adminPermissions/'+uid).set({enabled:true});
 await assert.rejects(()=>life.deleteAccount({confirm:true},token),e=>e.code==='controlled-player-protected');
 await db.doc('adminPermissions/'+uid).delete();
 const op=await life.deleteAccount({confirm:true},token),resume={operationId:op.operationId,secret:op.secret};
 let result;for(let i=0;i<60;i++){result=await life.resumeDeletion(resume);if(result.state==='completed')break;}
 assert.equal(result.state,'completed');assert.equal((await life.resumeDeletion(resume)).state,'completed');
 await assert.rejects(()=>auth.getUser(uid),e=>e.code==='auth/user-not-found');
 console.log('PASS: local password reset, isolated registration, award and mail deduplication, protected deletion denial and disposable deletion');
}finally{
 for(const id of [uid,otherUid])if(id)await auth.deleteUser(id).catch(()=>{});
 await deleteApp(app);
}
