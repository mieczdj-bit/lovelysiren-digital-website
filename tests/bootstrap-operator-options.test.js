import test from 'node:test';
import assert from 'node:assert/strict';
import {bootstrapOperatorOptions} from '../scripts/bootstrap-operator-options.mjs';

test('bootstrap listeners retain fixed defaults and can reuse only localhost 5000',()=>{
 for(const port of [8765,8766]){
  assert.deepEqual(bootstrapOperatorOptions(['private.json'],port),{
   file:'private.json',apply:false,renew:false,port,origin:'http://localhost:'+port,host:'localhost:'+port});
  const selected=bootstrapOperatorOptions(['private.json','--localhost-5000','--apply'],port);
  assert.equal(selected.port,5000);assert.equal(selected.origin,'http://localhost:5000');assert.equal(selected.apply,true);
 }
});
test('bootstrap rejects ambiguous arguments and unapproved origins',()=>{
 for(const args of [[],['a','b'],['a','--port=1234'],['a','--apply','--apply'],['a','--renew']])
  assert.throws(()=>bootstrapOperatorOptions(args,8765));
 assert.throws(()=>bootstrapOperatorOptions(['a','--renew'],8766,{allowRenew:true}));
 assert.equal(bootstrapOperatorOptions(['a','--apply','--renew'],8766,{allowRenew:true}).renew,true);
 assert.throws(()=>bootstrapOperatorOptions(['a'],1234));
});
