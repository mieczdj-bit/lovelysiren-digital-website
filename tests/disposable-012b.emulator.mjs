import assert from 'node:assert/strict';
import {randomUUID,randomBytes} from 'node:crypto';
import {createRequire} from 'node:module';
import {createCustomerRegistration} from '../functions/src/customer-registration.js';
import {createUniversalIdentity} from '../functions/src/universal-identity.js';
import {createAccountContext} from '../functions/src/company-context.js';
import {createCompanyLifecycle} from '../functions/src/company-lifecycle.js';
import {createCompanyFeatures} from '../functions/src/company-features.js';
import {controlledSignupAllowed} from '../functions/src/controlled-signup-policy.js';
import {identityHash} from '../functions/src/company-principal.js';
if(process.env.FIRESTORE_EMULATOR_HOST!=='127.0.0.1:18080'||
 process.env.FIREBASE_AUTH_EMULATOR_HOST!=='127.0.0.1:19109')throw Error('Isolated emulators required');
process.env.FUNCTIONS_EMULATOR='true';
const require=createRequire(new URL('../functions/package.json',import.meta.url));
const {initializeApp,deleteApp}=require('firebase-admin/app'),{getAuth}=require('firebase-admin/auth'),{getFirestore}=require('firebase-admin/firestore');
const projectId='demo-lovelysiren-company',app=initializeApp({projectId},'disposable-'+randomUUID());
const auth=getAuth(app),db=getFirestore(app),email=randomUUID()+'@example.test',password='Local-only-'+randomUUID(),uids=[];
const policy={approved:true,minimumAge:18,termsVersion:'v1',privacyVersion:'v2',documents:{
 terms:{kind:'website-terms',status:'test-fixture',version:'v1',effectiveDate:'2026-01-01',sha256:'a'.repeat(64),url:'https://example.test/terms'},
 privacy:{kind:'website-privacy',status:'test-fixture',version:'v2',effectiveDate:'2026-01-01',sha256:'b'.repeat(64),url:'https://example.test/privacy'}}};
async function rest(action,body,ok=true){
 const r=await fetch('http://127.0.0.1:19109/identitytoolkit.googleapis.com/v1/accounts:'+action+'?key=emulator-only',{
  method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
 if(ok)assert.equal(r.status,200,action);else assert.notEqual(r.status,200,action);return r.json();
}
const prepare=createCustomerRegistration({firestore:db,enabled:()=>true});
const opts={firestore:db,auth,projectId,enabled:()=>true},identity=createUniversalIdentity(opts);
const context=createAccountContext(opts),life=createCompanyLifecycle({...opts,context});
async function register(){
 const invitation=randomBytes(32).toString('base64url'),now=Date.now();
 await db.doc('registrationInvitations/'+identityHash(invitation)).set({enabled:true,purpose:'disposable-test',
  emailHash:identityHash(email),expiresAt:now+600000,permitExpiresAt:now+3600000,approvalReference:'LSD-RELEASE-012B',state:'available'});
 await prepare({email,invitation,firstName:'Local',lastName:'Tester',birthDate:'1990-01-01',
  accepted:true,termsVersion:'v1',privacyVersion:'v2'},'local-'+randomUUID());
 const pending=(await db.doc('pendingCustomerRegistrations/'+identityHash(email)).get()).data();
 assert.equal(controlledSignupAllowed({provider:'password',mode:'controlled-test',pending,playerEnabled:true,now}),true);
 assert.equal(controlledSignupAllowed({provider:'password',mode:'controlled-test',pending:null,playerEnabled:true,now}),false);
 const signup=await rest('signUp',{email,password,returnSecureToken:true});uids.push(signup.localId);
 await auth.updateUser(signup.localId,{emailVerified:true});
 const login=await rest('signInWithPassword',{email,password,returnSecureToken:true});
 const result=await identity({},login.idToken);
 assert.equal((await life.readProfile({},login.idToken)).deletionAllowed,true);
 return {uid:signup.localId,token:login.idToken,id:result.lovelySirenId};
}
try{
 await db.doc('accountControls/basicIdentity').set({enabled:true,mode:'controlled-test',policy});
 const first=await register();
 const features=createCompanyFeatures({firestore:db,context});
 assert.equal(await features.disposableWebsiteEligible(first.token),false);
 const uidKey=identityHash(projectId+':'+first.uid),permitRef=db.doc('companyUidTestPermits/'+uidKey),permit=(await permitRef.get()).data();
 await permitRef.update({websiteAchievementTest:true});
 assert.equal(await features.disposableWebsiteEligible(first.token),true);
 const awards=await Promise.all(Array.from({length:4},()=>features.websiteVisit(first.token,'achievements-page',null,{disposableOnly:true})));
 assert.equal(awards.filter(a=>!a.duplicate).length,1);
 assert.equal((await db.doc('companyRewards/'+first.id).get()).data().available,15);
 await permitRef.update({purpose:'permanent-player'});
 assert.equal(await features.disposableWebsiteEligible(first.token),false);
 await assert.rejects(()=>features.websiteVisit(first.token,'sign-in',null,{disposableOnly:true}));
 await permitRef.set(permit);
 const op=await life.deleteAccount({confirm:true},first.token),resume={operationId:op.operationId,secret:op.secret};
 let result;for(let i=0;i<60;i++){result=await life.resumeDeletion(resume);if(result.state==='completed')break;}
 assert.equal(result.state,'completed');
 await assert.rejects(()=>life.readProfile({},first.token));
 await rest('signInWithPassword',{email,password,returnSecureToken:true},false);
 const second=await register();
 assert.notEqual(second.id,first.id);assert.notEqual(second.uid,first.uid);
 assert.equal((await db.doc('companyRewards/'+second.id).get()).exists,false);
 assert.equal((await db.doc('companyRewards/'+first.id).get()).exists,false);
 console.log('PASS: disposable invitation, guarded registration, deletion, stale session denial and clean re-registration');
}finally{
 for(const uid of uids)await auth.deleteUser(uid).catch(()=>{});
 await db.terminate();await deleteApp(app);
}
