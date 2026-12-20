import test from 'node:test';
import assert from 'node:assert/strict';
import {createCustomerEcosystemRead,customerEcosystemReadEnabled} from '../functions/src/customer-ecosystem-read.js';
const snap=value=>({exists:value!==undefined,data:()=>value});
function fixture({blocked=[],enabled=true}={}){
 const reads=[],record={lovelySirenId:'lsid_11111111-1111-4111-8111-111111111111',state:'active',selectedAvatarId:'cartoon-2',restrictions:{blockedScopes:blocked}};
 const db={doc:path=>({path}),collection:name=>({where(field,op,id){reads.push({name,field,op,id});return {orderBy(){return {limit(){return {startAfter(){return this}}}}}}}}),
  runTransaction:async fn=>fn({getAll:async(...refs)=>refs.map(r=>r.path.startsWith('companyRewards/')?snap({available:17}):
   r.path.startsWith('companyAvatarInventory/')?snap({owned:{'cartoon-2':{kind:'standard'},'road-1':{kind:'game'}}}):snap()),
   get:async q=>q.path?.startsWith('companyRewards/')?snap({available:17}):q.path?snap():{docs:[],size:0,empty:true}})};
 const context={authenticate:async token=>{if(token!=='valid')throw Error('invalid');return {uid:'own'};},read:async()=>({record})};
 return {read:createCustomerEcosystemRead({firestore:db,context,enabled:()=>enabled}),reads};
}
test('self read uses authenticated identity and includes all standard avatars',async()=>{
 const f=fixture(),s=await f.read({section:'summary'},'valid');
 assert.equal(s.balance,17);assert.equal(s.ownedAvatars.length,16);assert.ok(s.ownedAvatars.some(a=>a.id==='cartoon-2'));
 assert.ok(!s.ownedAvatars.some(a=>a.id==='road-1'));assert.equal(s.selectedAvatarId,'cartoon-2');
 await f.read({section:'achievements'},'valid');assert.equal(f.reads[0].id,'lsid_11111111-1111-4111-8111-111111111111');
 await assert.rejects(f.read({section:'summary',uid:'other'},'valid'));await assert.rejects(f.read({section:'summary'},'invalid'));
});
test('disabled and restricted access fails closed without fabricated balances',async()=>{
 await assert.rejects(fixture({enabled:false}).read({section:'summary'},'valid'));
 const f=fixture({blocked:['pearls','avatars','achievements']});const s=await f.read({section:'summary'},'valid');
 assert.equal(s.balance,null);assert.deepEqual(s.ownedAvatars,[]);await assert.rejects(f.read({section:'achievements'},'valid'));
});
test('read gate requires independent scoped authorization and existing identity',()=>{
 const env={COMPANY_CUSTOMER_ECOSYSTEM_READ_ENABLED:'true',COMPANY_RELEASE_CONFIG:JSON.stringify({customerEcosystemReadAuthorization:{mode:'self-read-v1',reference:'EP-011A-review',approvedAt:1}})};
 assert.equal(customerEcosystemReadEnabled(env,()=>true,2),true);
 assert.equal(customerEcosystemReadEnabled(env,()=>false,2),false);
 assert.equal(customerEcosystemReadEnabled({...env,COMPANY_RELEASE_CONFIG:'{}'},()=>true,2),false);
});
