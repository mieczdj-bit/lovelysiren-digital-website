import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createAdminAuth} from '../functions/src/admin-auth.js';

test('eligibility rejects customers, expired roles and revoked credentials without creating sessions',async()=>{
 let role,revoked=false,audits=0;
 const auth={verifyIdToken:async()=>{if(revoked)throw Error();return {uid:'user',aud:'demo',firebase:{sign_in_provider:'google.com'}}},
  getUser:async()=>({emailVerified:true,disabled:false})};
 const db={doc:()=>({get:async()=>({data:()=>role})}),collection:()=>({doc:()=>({})}),
  runTransaction:async fn=>fn({get:async()=>({data:()=>null}),create(){audits++},set(){}})};
 const service=createAdminAuth({db,auth,projectId:'demo',enabled:()=>true,clock:()=>1000});
 await assert.rejects(service.eligibility('token'),e=>e.code==='access-denied');
 role={enabled:true,roles:['administrator'],sessionExpiresAt:1000};
 await assert.rejects(service.eligibility('token'),e=>e.code==='access-denied');
 role.sessionExpiresAt=2000;
 assert.deepEqual(await service.eligibility('token'),{eligible:true});
 revoked=true;await assert.rejects(service.eligibility('token'),e=>e.code==='sign-in-required');
 assert.ok(audits>=2);
});
test('admin markup is excluded and public navigation contains no admin links',()=>{
 const read=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8');
 assert.match(read('admin-local/index.html'),/name="robots" content="noindex,nofollow"/);
 for(const f of ['index.html','account/index.html','staging/customer-portal/index.html'])
  assert.doesNotMatch(read(f),/href=["'][^"']*\/admin(?:\/|["'])/i);
});
