import test from 'node:test';
import assert from 'node:assert/strict';
import {createGoogleBasicIdentity} from '../functions/src/google-basic-identity.js';
import {assertAccountPasswordProvisioning} from '../functions/src/auth-blocking-policy.js';
import {createHash} from 'node:crypto';

const now=Date.parse('2026-12-16T12:00:00Z');
const projectId='lovelysirendigital-4efeb';
const token={uid:'google-user',sub:'google-user',aud:projectId,iss:'https://securetoken.google.com/'+projectId,auth_time:now/1000,email:'test@example.test',email_verified:true,firebase:{sign_in_provider:'google.com',identities:{'google.com':['12345678901234567890']}}};
const user={uid:token.uid,email:token.email,emailVerified:true,providerData:[{providerId:'google.com',uid:'12345678901234567890'}]};
const policy={approved:true,minimumAge:18,termsVersion:'v1',privacyVersion:'v2',documents:{
 terms:{kind:'website-terms',status:'test-fixture',version:'v1',effectiveDate:'2026-01-01',sha256:'a'.repeat(64),url:'https://example.test/terms'},
 privacy:{kind:'website-privacy',status:'test-fixture',version:'v2',effectiveDate:'2026-01-01',sha256:'b'.repeat(64),url:'https://example.test/privacy'}
}};
const input={firstName:'Test',lastName:'Player',birthDate:'1990-01-01',accepted:true,termsVersion:'v1',privacyVersion:'v2'};
function fixture(){
 const data=new Map([['accountControls/basicIdentity',{enabled:true,mode:'controlled-test',policy}]]);
 data.set('basicIdentityTestSubjects/'+createHash('sha256').update('google.com:12345678901234567890').digest('hex'),{enabled:true,expiresAt:now+60000});
 let pending=Promise.resolve();
 const snap=key=>({exists:data.has(key),data:()=>data.get(key)});
 const firestore={doc:key=>key,runTransaction(fn){
  const operation=pending.then(async()=>{
   const writes=new Map();
   const tx={getAll:async(...keys)=>keys.map(snap),get:async key=>snap(key),create(key,value){if(data.has(key)||writes.has(key))throw Error('exists');writes.set(key,value);}};
   const result=await fn(tx);for(const [key,value] of writes)data.set(key,value);return result;
  });pending=operation.catch(()=>{});return operation;
 }};
 const auth={verifyIdToken:async()=>structuredClone(token),getUser:async()=>structuredClone(user)};
 const establish=createGoogleBasicIdentity({firestore,auth,projectId,enabled:()=>true,clock:()=>now});
 return {data,auth,establish};
}
// The local fixture is accepted only in emulator mode, as in the existing policy checks.
const previous=process.env.FUNCTIONS_EMULATOR;
process.env.FUNCTIONS_EMULATOR='true';
test('concurrent requests keep one canonical identity and preserve full membership',async()=>{
 const {data,establish}=fixture();
 const results=await Promise.all(Array.from({length:12},()=>establish(input,'token')));
 assert.equal(new Set(results.map(r=>r.lovelySirenId)).size,1);
 assert.equal(results.filter(r=>r.created).length,1);
 assert.equal([...data.keys()].filter(k=>k.startsWith('lovelySirenIdentities/')).length,1);
 const uid=[...data.keys()].find(k=>k.startsWith('firebaseIdentities/'));
 data.get(uid).membership='full';
 const canonical=[...data.keys()].find(k=>k.startsWith('lovelySirenIdentities/'));data.get(canonical).membership='full';
 assert.equal((await establish({},'token')).membership,'full');
});
test('gate, provider, age, policy and ownership failures create no identity',async()=>{
 const {data,auth,establish}=fixture();
 data.get('accountControls/basicIdentity').enabled=false;
 await assert.rejects(establish(input,'token'),e=>e.code==='not-ready');
 data.get('accountControls/basicIdentity').enabled=true;
 await assert.rejects(establish({...input,birthDate:'2015-01-01'},'token'),e=>e.code==='eligibility-required');
 await assert.rejects(establish({...input,accepted:false},'token'),e=>e.code==='consent-required');
 auth.verifyIdToken=async()=>({...token,aud:'road-trip-arcade'});
 await assert.rejects(establish(input,'token'),e=>['not-authorized','google-verification-required'].includes(e.code));
 auth.verifyIdToken=async()=>({...token,firebase:{...token.firebase,identities:{'google.com':['999999']}}});
 await assert.rejects(establish(input,'token'),e=>['not-authorized','google-verification-required'].includes(e.code));
 assert.equal(data.size,2);
});
test('client creation requires an explicit controlled Google permit',()=>{
 const event={eventType:'providers/cloud.auth/eventTypes/user.beforeCreate:google.com'};
 assert.equal(assertAccountPasswordProvisioning(event).allowed,false);
 assert.equal(assertAccountPasswordProvisioning(event,true).allowed,true);
 assert.equal(assertAccountPasswordProvisioning({eventType:'providers/cloud.auth/eventTypes/user.beforeCreate:password'},true).allowed,false);
});
test.after(()=>{if(previous===undefined)delete process.env.FUNCTIONS_EMULATOR;else process.env.FUNCTIONS_EMULATOR=previous;});
