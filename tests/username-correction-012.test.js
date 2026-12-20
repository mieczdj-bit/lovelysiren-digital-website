import test from 'node:test';
import assert from 'node:assert/strict';
import {createUsernameCorrection} from '../functions/src/username-correction-preparation.js';
import {companyUsername} from '../functions/src/ecosystem-access.js';
test('correction requires approval and preserves chosen display names and aliases',async()=>{
 const id='lsid_11111111-1111-4111-8111-111111111111',record={lovelySirenId:id,state:'active',displayName:'Chosen name'};
 const store=new Map([['lovelySirenIdentities/'+id,record]]);
 const db={doc:path=>({path}),runTransaction:async fn=>fn({
  get:async r=>({data:()=>store.get(r.path)}),
  getAll:async(...refs)=>refs.map(r=>({exists:store.has(r.path),data:()=>store.get(r.path)})),
  create:(r,v)=>{assert.ok(!store.has(r.path));store.set(r.path,v);},
  update:(r,v)=>store.set(r.path,{...store.get(r.path),...v})
 })};
 await assert.rejects(()=>createUsernameCorrection({db,generate:()=> 'FixtureName'}) (id),e=>e.code==='approval-required');
 const legacy=companyUsername(record);
 const correct=createUsernameCorrection({db,generate:()=> 'FixtureName',approval:()=> 'local-test-012'});
 assert.equal((await correct(id)).state,'corrected');
 assert.equal(store.get('lovelySirenIdentities/'+id).displayName,'Chosen name');
 assert.equal(store.get('companyUsernames/'+legacy.toLowerCase()).lsid,id);
 assert.equal(store.get('companyUsernames/fixturename').lsid,id);
 assert.equal((await correct(id)).state,'review');
});
