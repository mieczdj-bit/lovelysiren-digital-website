import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createPurchaseRecognition} from '../functions/src/purchase-recognition.js';

test('recognition requires reciprocal linkage and returns only active scoped ownership',async()=>{
 const id='lsid_12345678-1234-1234-1234-123456789abc';
 const uid='verified-player';
 const hash=s=>createHash('sha256').update(s).digest('hex');
 const key=hash('rta:'+uid);
 const rows=[
  {product:'rta',lovelySirenId:id,sku:'rta.base-content',state:'active'},
  {product:'rta',lovelySirenId:id,sku:'rta.theme-holiday',state:'revoked'},
  {product:'rta',lovelySirenId:'other',sku:'rta.theme-holiday',state:'active'},
 ];
 const docs=new Map([
  ['productIdentityLinks/'+key,{product:'rta',lsid:id}],
  ['companyProductOwners/'+hash('rta:'+id),{productKey:key,lsid:id}],
  ['lovelySirenIdentities/'+id,{lovelySirenId:id,state:'active'}],
  ['accountControls/purchaseLinks',{enabled:true,mode:'controlled-test',products:{rta:['rta.base-content','rta.theme-holiday']}}],
 ]);
 const db={doc:path=>path,collection:()=>{
  const filters=[];
  return {where(field,op,value){filters.push([field,value]);return this;},limit(){return filters;}};
 },runTransaction:fn=>fn({
  getAll:async(...paths)=>paths.map(path=>({data:()=>docs.get(path)})),
  get:async filters=>({empty:!rows.some(row=>filters.every(([field,value])=>row[field]===value))}),
 })};
 const recognize=createPurchaseRecognition({firestore:db,enabled:()=>true,authorizeService:async token=>({product:token})});
 const input={version:1,productUid:uid};
 await assert.rejects(recognize(input,'other'),e=>e.status===403);
 assert.deepEqual(await recognize(input,'rta'),{version:1,state:'linked',ownership:[{sku:'rta.base-content',state:'active'}]});
 assert.deepEqual(await recognize({...input,productUid:'unlinked'},'rta'),{version:1,state:'unlinked',ownership:[]});
 docs.delete('companyProductOwners/'+hash('rta:'+id));
 await assert.rejects(recognize(input,'rta'),e=>e.status===403);
});
