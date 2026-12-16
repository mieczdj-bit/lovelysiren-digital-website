import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createHash} from 'node:crypto';
import {createCompanyLifecycle} from '../functions/src/company-lifecycle.js';
import {createAccountContext} from '../functions/src/company-context.js';
import {createGoogleBasicIdentity} from '../functions/src/google-basic-identity.js';
const require=createRequire(new URL('../functions/package.json',import.meta.url));
const {initializeApp}=require('firebase-admin/app'),{getFirestore}=require('firebase-admin/firestore');
assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:18080');
const projectId='demo-lovelysiren-company',db=getFirestore(initializeApp({projectId}));
const hash=s=>createHash('sha256').update(s).digest('hex'),now=Date.now(),sub='12345678901234567890';
const policy={approved:true,minimumAge:18,termsVersion:'v1',privacyVersion:'v2',documents:{
 terms:{kind:'website-terms',status:'test-fixture',version:'v1',effectiveDate:'2026-01-01',sha256:'a'.repeat(64),url:'https://example.test/terms'},
 privacy:{kind:'website-privacy',status:'test-fixture',version:'v2',effectiveDate:'2026-01-01',sha256:'b'.repeat(64),url:'https://example.test/privacy'}}};
let failAuth=true,deleted=false;
const auth={verifyIdToken:async uid=>{if(deleted)throw Error();return {uid,sub:uid,aud:projectId,iss:'https://securetoken.google.com/'+projectId,email:'test@example.test',email_verified:true,auth_time:Math.floor(now/1000),firebase:{sign_in_provider:'google.com',identities:{'google.com':[sub]}}}},
 getUser:async uid=>({uid,email:'test@example.test',emailVerified:true,providerData:[{providerId:'google.com',uid:sub}]}),
 deleteUser:async()=>{if(failAuth)throw Error();deleted=true;}};
try{
 await db.doc('accountControls/basicIdentity').set({enabled:true,mode:'controlled-test',policy});
 await db.doc('basicIdentityTestSubjects/'+hash('google.com:'+sub)).set({enabled:true,expiresAt:now+600000});
 const opts={firestore:db,auth,projectId,enabled:()=>true},basic=createGoogleBasicIdentity(opts),context=createAccountContext(opts),life=createCompanyLifecycle({...opts,context});
 const {lovelySirenId:lsid}=await basic({birthDate:'1990-01-01',accepted:true,termsVersion:'v1',privacyVersion:'v2'},'player');
 for(const collection of ['adminMail','adminMailRead','companyAchievementRecords','companyStatisticRecords','companyRewardTransactions']){
  for(let start=0;start<1200;start+=200){const batch=db.batch();for(let i=start;i<start+200;i++)batch.set(db.doc(collection+'/test'+i),collection==='adminMail'?{data:{audience:{accountId:lsid}}}:collection==='adminMailRead'?{account:lsid}:{lsid});await batch.commit();}
 }
 const op=await life.deleteAccount({confirm:true},'player'),request={operationId:op.operationId,secret:op.secret};
 assert.equal((await life.resumeDeletion(request)).state,'partial');await assert.rejects(life.readProfile({},'player'));
 failAuth=false;let result;for(let i=0;i<60;i++){result=await life.resumeDeletion(request);if(result.state==='completed')break;}
 assert.equal(result.state,'completed');assert.equal((await life.resumeDeletion(request)).state,'completed');
 for(const collection of ['adminMail','adminMailRead','companyAchievementRecords','companyStatisticRecords','companyRewardTransactions'])assert.equal((await db.collection(collection).limit(1).get()).size,0);
 console.log('PASS: 6000 records, interruption, fencing, resumable cleanup and repeat completion');
}finally{await db.terminate();}
