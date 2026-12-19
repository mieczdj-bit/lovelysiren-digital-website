import test from 'node:test';
import assert from 'node:assert/strict';
import {userTransport} from '../functions/src/user-transport.js';

const request={method:'POST',path:'identity.resolve.v1',authorization:'Bearer '+ 'a'.repeat(30),origins:['https://account.example.com']};
test('native user transport requires a bearer and an explicitly allowed operation',()=>{
 assert.equal(userTransport(request),'native');
 for(const change of [{authorization:''},{cookie:'__session=x'},{method:'OPTIONS'},
  {path:'product.link.complete.v1'},{path:'purchase.apply.v1'},{path:'account.delete-resume.v1'},
  {path:'ecosystem.game.v1'},{origin:'https://evil.example.com'}])
  assert.equal(userTransport({...request,...change}),null);
});
test('browser transport retains exact origin checks and preflight support',()=>{
 assert.equal(userTransport({...request,origin:request.origins[0],method:'OPTIONS',authorization:''}),'browser');
 assert.equal(userTransport({...request,origin:'https://account.example.com.evil.test'}),null);
});
