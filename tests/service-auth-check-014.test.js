import test from 'node:test';
import assert from 'node:assert/strict';
import {serviceAuthCheck} from '../functions/src/service-auth-check.js';
import {IdentityError} from '../functions/src/identity.js';

function request(overrides={}){
 return {method:'POST',body:{},rawBody:Buffer.from('{}'),is:()=>true,
  get:k=>k==='Authorization'?'Bearer synthetic.test.token':undefined,...overrides};
}
test('read-only service check returns only the authorized product',async()=>{
 let received;
 assert.deepEqual(await serviceAuthCheck(request(),async h=>{received=h;return {product:'rta'};}),
  {version:1,authorized:true,product:'rta'});
 assert.equal(received,'Bearer synthetic.test.token');
});
test('reject browser, cookie, payload and unrelated product requests',async()=>{
 for(const r of [request({method:'GET'}),request({body:{accountId:'x'}}),request({body:[]}),
  request({is:()=>false}),request({rawBody:Buffer.alloc(1025)}),
  ...['Origin','Cookie'].map(k=>request({get:n=>n===k?'present':undefined}))]){
  await assert.rejects(serviceAuthCheck(r,async()=>({product:'rta'})),{code:'not-authorized'});
 }
 await assert.rejects(serviceAuthCheck(request(),async()=>({product:'other'})),{code:'not-authorized'});
 await assert.rejects(serviceAuthCheck(request(),async()=>{throw new IdentityError(403,'service-not-authorized');}),
  {status:403,code:'service-not-authorized'});
 await assert.rejects(serviceAuthCheck(request(),async()=>{throw Error('invalid token');}),/invalid token/);
});
