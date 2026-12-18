import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {resolve,join,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';

test('review configuration uses root-relative paths and keeps all controls disabled',()=>{
 const root=fileURLToPath(new URL('../',import.meta.url));
 const template=JSON.parse(readFileSync(join(root,'deployment/release-003/config.example.json'),'utf8'));
 const account=n=>n+'@lovelysirendigital-4efeb.iam.gserviceaccount.com';
 const c={...template,firebasePublic:{projectId:template.projectId,authDomain:template.projectId+'.firebaseapp.com',apiKey:'synthetic-public-key',appId:'synthetic-public-app'},
  serviceAccounts:{api:account('api-runtime'),authGuard:account('guard-runtime'),admin:account('admin-runtime'),publicRead:account('public-runtime')},
  policies:{approved:true,minimumAge:18,termsVersion:'website-terms-v1.1',privacyVersion:'website-privacy-v1.2',
   documents:Object.fromEntries([['terms','website-terms','website-terms-v1.1'],['privacy','website-privacy','website-privacy-v1.2']].map(([k,kind,version])=>[k,{kind,version,status:'published',effectiveDate:'2026-12-10',sha256:'a'.repeat(64),url:'https://lovelysirendigital.com/'+k+'.html'}]))},
  adminOrigin:'https://admin.example.org',customerOrigins:['https://account.example.org'],publicOrigins:['https://site.example.org'],
  serviceAudience:'https://service.example.org',serviceCallers:[{subject:'123456789',email:'rta@road-trip-arcade.iam.gserviceaccount.com',product:'rta'}],
  reviewEvidence:Object.fromEntries(Object.keys(template.reviewEvidence).map(k=>[k,'synthetic-review-record']))};
 const dir=mkdtempSync(join(tmpdir(),'lsd-release-005-'));
 try{
  const file=join(dir,'fixture.json');writeFileSync(file,JSON.stringify(c));
  const result=spawnSync(process.execPath,[join(root,'scripts/prepare-release-003.mjs'),file],{cwd:dir,encoding:'utf8'});
  assert.equal(result.status,0,result.stderr);
  const config=JSON.parse(readFileSync(join(dir,'firebase.release-003.review.json'),'utf8'));
  assert.equal(config.functions[0].source,'work/company-024/functions');
  assert.equal(config.firestore.rules,'deployment/company-024/firestore.rules');
  assert.equal(config.firestore.indexes,'deployment/release-003/firestore.indexes.json');
  assert.equal(config.hosting.length,2);
  const controls=JSON.parse(readFileSync(join(dir,'work/release-003/controls.disabled.review.json'),'utf8'));
  assert.ok(Object.values(controls).every(c=>c.enabled===false&&c.mode==='disabled'));
  const env=readFileSync(join(dir,'work/release-003/runtime.env.review'),'utf8');
  for(const gate of Object.keys(template.gates))assert.ok(env.includes(gate+"='false'"));
 }finally{
  assert.ok(resolve(dir).startsWith(resolve(tmpdir())+sep+'lsd-release-005-'));
  rmSync(dir,{recursive:true,force:true});
 }
});

test('admin portal tolerates removal of the local-only test button',()=>{
 const script=readFileSync(new URL('../admin-local/portal.js',import.meta.url),'utf8');
 assert.match(script,/if\(byId\('test-customer'\)\)byId\('test-customer'\)\.onclick/);
});
