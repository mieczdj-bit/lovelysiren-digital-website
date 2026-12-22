import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createGoogleBasicIdentity} from '../functions/src/google-basic-identity.js';
import {createMembershipUpgrade} from '../functions/src/membership-upgrade.js';
import {createCompanyResolver} from '../functions/src/company-resolver.js';
import {createPurchaseLinks} from '../functions/src/purchase-links.js';
import {createPurchaseRestore} from '../functions/src/purchase-restore.js';

const now=Date.parse('2026-12-16T12:00:00Z'),projectId='lovelysirendigital-4efeb',subject='12345678901234567890';
const hash=s=>createHash('sha256').update(s).digest('hex');
const policy={approved:true,minimumAge:18,termsVersion:'v1',privacyVersion:'v2',documents:{
 terms:{kind:'website-terms',status:'test-fixture',version:'v1',effectiveDate:'2026-01-01',sha256:'a'.repeat(64),url:'https://example.test/terms'},
 privacy:{kind:'website-privacy',status:'test-fixture',version:'v2',effectiveDate:'2026-01-01',sha256:'b'.repeat(64),url:'https://example.test/privacy'}}};
const input={firstName:'Test',lastName:'Player',birthDate:'1990-01-01',accepted:true,termsVersion:'v1',privacyVersion:'v2'};
function fixture(){
 const data=new Map([['accountControls/basicIdentity',{enabled:true,mode:'controlled-test',policy}],
 ['basicIdentityTestSubjects/'+hash('google.com:'+subject),{enabled:true,expiresAt:now+60000}],
 ['accountControls/purchaseLinks',{enabled:true,mode:'controlled-test',products:{rta:['rta.base-content','rta.theme-holiday']}}]]);
 let pending=Promise.resolve();
 const snap=k=>({exists:data.has(k),data:()=>structuredClone(data.get(k))});
 const firestore={doc:k=>k,runTransaction(fn){const op=pending.then(async()=>{
  const writes=new Map(),tx={getAll:async(...keys)=>keys.map(snap),get:async k=>snap(k),
   create(k,v){if(data.has(k)||writes.has(k))throw Error('exists');writes.set(k,v);},set(k,v){writes.set(k,v);},
   update(k,v){if(!data.has(k))throw Error('missing');writes.set(k,{...data.get(k),...v});}};
  const result=await fn(tx);for(const [k,v]of writes)data.set(k,v);return result;
 });pending=op.catch(()=>{});return op;}};
 const token={uid:'user1',sub:'user1',aud:projectId,iss:'https://securetoken.google.com/'+projectId,email:'test@example.test',email_verified:true,auth_time:now/1000,firebase:{sign_in_provider:'google.com',identities:{'google.com':[subject]}}};
 const user={uid:'user1',email:token.email,emailVerified:true,providerData:[{providerId:'google.com',uid:subject},{providerId:'password'}]};
 const auth={verifyIdToken:async(t,revoked)=>{assert.equal(revoked,true);return {...structuredClone(token),...(t==='password'?{firebase:{...token.firebase,sign_in_provider:'password'}}:{})};},getUser:async()=>structuredClone(user)};
 const opts={firestore,auth,projectId,enabled:()=>true,clock:()=>now};
 return {data,auth,token,basic:createGoogleBasicIdentity(opts),membership:createMembershipUpgrade(opts),resolve:createCompanyResolver(opts),links:createPurchaseLinks({...opts,authorizeService:async a=>{if(a!=='trusted')throw Error('denied');return {product:'rta'};}}),restore:createPurchaseRestore({...opts,authorizeService:async()=>({product:'rta'})})};
}
const previous=process.env.FUNCTIONS_EMULATOR;process.env.FUNCTIONS_EMULATOR='true';
test('concurrent Google enrollment and full upgrade retain canonical ID and purchases',async()=>{
 const f=fixture(),results=await Promise.all(Array.from({length:10},()=>f.basic(input,'google')));
 const id=results[0].lovelySirenId;assert.equal(new Set(results.map(r=>r.lovelySirenId)).size,1);assert.equal(results.filter(r=>r.created).length,1);
 const purchase={version:1,lovelySirenId:id,purchaseRef:'opaque_purchase_12345',sku:'rta.base-content',revision:1,state:'active'};
 await f.links(purchase,'trusted');
 const grant=await f.membership.prepare({accepted:true,termsVersion:'v1',privacyVersion:'v2'},'google');
 const upgraded=await f.membership.complete({grant:grant.grant},'password');
 assert.equal(upgraded.lovelySirenId,id);assert.equal(upgraded.membership,'full');
 assert.equal((await f.resolve('password')).lovelySirenId,id);
 assert.equal((await f.restore({version:1,lovelySirenId:id,purchaseRef:purchase.purchaseRef},'trusted')).state,'active');
 assert.deepEqual(await f.membership.complete({grant:grant.grant},'password'),upgraded);
});
test('purchase conflicts, replay, refund and service authorization',async()=>{
 const f=fixture(),{lovelySirenId:id}=await f.basic(input,'google');
 const p={version:1,lovelySirenId:id,purchaseRef:'opaque_purchase_12345',sku:'rta.theme-holiday',revision:1,state:'active'};
 await assert.rejects(f.links(p,'user'),/denied/);await f.links(p,'trusted');
 assert.deepEqual(await f.links(p,'trusted'),{version:1,status:'active',revision:1});
 await assert.rejects(f.links({...p,sku:'rta.base-content'},'trusted'),e=>e.code==='ownership-conflict');
 await f.links({...p,revision:2,state:'refunded'},'trusted');
 await assert.rejects(f.links(p,'trusted'),e=>e.code==='revision-conflict');
 assert.equal((await f.restore({version:1,lovelySirenId:id,purchaseRef:p.purchaseRef},'trusted')).state,'refunded');
});
test('missing, expired permit, unverified and changed policy fail closed',async()=>{
 const f=fixture();await assert.rejects(f.resolve('google'),e=>e.code==='missing-company-account');
 await f.basic(input,'google');
 const permit=f.data.get('basicIdentityTestSubjects/'+hash('google.com:'+subject));permit.expiresAt=now;
 await assert.rejects(f.basic(input,'google'),e=>e.code==='not-authorized');
 await assert.rejects(f.resolve('google'),e=>e.code==='not-authorized');
 permit.expiresAt=now+60000;f.token.email_verified=false;
 await assert.rejects(f.resolve('google'),e=>e.code==='email-verification-required');
 f.token.email_verified=true;f.data.get('accountControls/basicIdentity').policy={...policy,privacyVersion:'v3'};
 await assert.rejects(f.resolve('google'));
});
test.after(()=>{if(previous===undefined)delete process.env.FUNCTIONS_EMULATOR;else process.env.FUNCTIONS_EMULATOR=previous;});
