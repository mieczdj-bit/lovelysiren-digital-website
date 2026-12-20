import test from 'node:test';
import assert from 'node:assert/strict';
import {customerAvatarCatalog,confirmedCustomerBalance} from '../functions/src/customer-avatar-catalog.js';
import {createCompanyLifecycle} from '../functions/src/company-lifecycle.js';
import {createHash} from 'node:crypto';
const id='lsid_12345678-1234-1234-1234-123456789abc';
const key=createHash('sha256').update('rta:'+id).digest('hex');
function fixture(opened=false){
 const data=new Map(),writes=[];
 if(opened){
  const productKey='a'.repeat(64);
  data.set('companyProductLaunches/'+key,{event:'installed-app-opened',product:'rta',lsid:id,platform:'android',firstOpenedAt:1,productKey});
  data.set('companyProductOwners/'+key,{lsid:id,productKey});
 }
 const snap=p=>({exists:data.has(p),data:()=>data.get(p)});
 const db={doc:path=>({path}),collection:path=>({where(){return this;},limit(){return {query:path};}})};
 const tx={get:async ref=>ref.query?{empty:!data.has('ledger')}:snap(ref.path),
  getAll:async(...refs)=>refs.map(r=>snap(r.path)),
  set:(ref,value)=>{writes.push(['set',ref.path,value]);data.set(ref.path,value);},
  update:(ref,value)=>{writes.push(['update',ref.path,value]);}};
 db.runTransaction=fn=>fn(tx);
 return {db,tx,data,writes,snap};
}
test('standard catalog is available immediately; game catalog requires verified launch',async()=>{
 const a=fixture(),b=fixture(true);
 assert.equal((await customerAvatarCatalog(a.tx,a.db,id)).length,16);
 assert.equal((await customerAvatarCatalog(b.tx,b.db,id)).length,26);
 assert.equal(a.writes.length+b.writes.length,0);
});
test('zero requires absent balance, ledger and legacy progress',async()=>{
 const f=fixture(),missing=f.snap('companyRewards/'+id);
 assert.equal(await confirmedCustomerBalance(f.tx,f.db,id,missing),0);
 f.data.set('ledger',{});assert.equal(await confirmedCustomerBalance(f.tx,f.db,id,missing),null);
 f.data.delete('ledger');f.data.set('companyProgress/'+id,{});
 assert.equal(await confirmedCustomerBalance(f.tx,f.db,id,missing),null);
 f.data.set('companyRewards/'+id,{available:42});
 assert.equal(await confirmedCustomerBalance(f.tx,f.db,id,f.snap('companyRewards/'+id)),42);
 f.data.set('companyRewards/'+id,{available:'42'});
 assert.equal(await confirmedCustomerBalance(f.tx,f.db,id,f.snap('companyRewards/'+id)),null);
});
test('selection preserves ownership and rejects unverified RTA or unknown avatars',async()=>{
 const f=fixture(),inventory='companyAvatarInventory/'+id;
 f.data.set(inventory,{owned:{'cartoon-1':{kind:'standard'},'legacy':{kind:'special'}}});
 const context={authenticate:async()=>({}),read:async()=>({record:{lovelySirenId:id,state:'active'},ref:f.db.doc('identity')})};
 const lifecycle=createCompanyLifecycle({firestore:f.db,context});
 await lifecycle.profile({selectedAvatarId:'cartoon-16'},'test');
 assert.ok(f.data.get(inventory).owned.legacy);assert.ok(f.data.get(inventory).owned['cartoon-16']);
 await assert.rejects(lifecycle.profile({selectedAvatarId:'road-1'},'test'));
 await assert.rejects(lifecycle.profile({selectedAvatarId:'unknown'},'test'));
});
