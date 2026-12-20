import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,readFileSync,existsSync,unlinkSync,rmdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {GATES} from '../functions/src/release-configuration.js';

test('admin preparation creates a private, non-overwriting admin-only environment',()=>{
 const dir=mkdtempSync(join(tmpdir(),'lsd-admin-review-')),input=join(dir,'input.json'),out=join(dir,'runtime.env');
 const registry=JSON.parse(readFileSync('legal/policy-versions.json','utf8'));
 const doc=(r,kind)=>({status:'published',kind,version:r.documentId,effectiveDate:r.effectiveDate,sha256:r.contentSha256,url:r.publishedUrl||r.url});
 const terms=doc(registry.websiteTerms,'website-terms'),privacy=doc(registry.publishedVersions.find(r=>r.documentId.startsWith('website-privacy-')&&r.status==='published-current'),'website-privacy');
 const projectId='lovelysirendigital-4efeb',account=n=>n+'@'+projectId+'.iam.gserviceaccount.com';
 const config={projectId,region:'us-central1',runtime:'nodejs22',database:'(default)',minInstances:0,maxInstances:1,
  firebasePublic:{projectId,authDomain:projectId+'.firebaseapp.com',apiKey:'synthetic-public-key',appId:'synthetic-public-app'},
  policies:{approved:true,minimumAge:18,termsVersion:terms.version,privacyVersion:privacy.version,documents:{terms,privacy}},
  serviceAccounts:{api:account('api-runtime'),authGuard:account('guard-runtime'),admin:account('admin-runtime'),publicRead:account('public-runtime')},
  adminOrigin:'https://lovelysiren-admin.web.app',customerOrigins:['https://lovelysiren-account.web.app'],publicOrigins:['https://lovelysirendigital.com'],
  serviceAudience:null,serviceCallers:[],gates:Object.fromEntries(GATES.map(k=>[k,false])),
  reviewEvidence:Object.fromEntries(['projectOwnership','iamAndInheritedGrants','rtaIsolation','identityPlatformAndMfa','policyPublication','budgetAndQuotas','rollbackRevision'].map(k=>[k,'synthetic-review-record'])),
  activationAuthorization:{reference:'synthetic-approval',expiresAt:Date.now()+600000,gates:['COMPANY_ADMIN_ENABLED']}};
 const run=()=>spawnSync(process.execPath,['scripts/prepare-admin-activation-007.mjs',input,out],{encoding:'utf8'});
 try{
  writeFileSync(input,JSON.stringify(config));assert.equal(run().status,0);
  const env=readFileSync(out,'utf8');assert.match(env,/COMPANY_ADMIN_ENABLED='true'/);
  for(const gate of GATES.filter(k=>k!=='COMPANY_ADMIN_ENABLED'))assert.ok(env.includes(gate+"='false'"));
  assert.notEqual(run().status,0);assert.equal(readFileSync(out,'utf8'),env);
  unlinkSync(out);config.activationAuthorization.gates.push('BASIC_IDENTITY_ENABLED');writeFileSync(input,JSON.stringify(config));
  assert.notEqual(run().status,0);assert.equal(existsSync(out),false);
  const player=()=>spawnSync(process.execPath,['scripts/prepare-player-activation-009.mjs',input,out],{encoding:'utf8'});
  config.activationAuthorization.gates=['BASIC_IDENTITY_ENABLED','COMPANY_IDENTITY_ENABLED','COMPANY_LIFECYCLE_ENABLED'];
  writeFileSync(input,JSON.stringify(config));assert.equal(player().status,0);
  const playerEnv=readFileSync(out,'utf8');assert.ok(playerEnv.includes("COMPANY_ADMIN_ENABLED='false'"));
  assert.ok(playerEnv.includes("COMPANY_PUBLIC_ENROLLMENT_ENABLED='false'"));
  assert.ok(playerEnv.includes("COMPANY_IDENTITY_ENABLED='true'"));
  unlinkSync(out);config.activationAuthorization.gates.push('COMPANY_ADMIN_ENABLED');writeFileSync(input,JSON.stringify(config));
  assert.notEqual(player().status,0);
  const combined=()=>spawnSync(process.execPath,['scripts/prepare-player-activation-009.mjs',input,out,'--preserve-admin'],{encoding:'utf8'});
  assert.equal(combined().status,0);assert.ok(readFileSync(out,'utf8').includes("COMPANY_ADMIN_ENABLED='true'"));
  unlinkSync(out);config.activationAuthorization.gates.push('COMPANY_FEATURES_ENABLED');writeFileSync(input,JSON.stringify(config));
  assert.notEqual(player().status,0);assert.equal(existsSync(out),false);
  assert.notEqual(combined().status,0);assert.equal(existsSync(out),false);
  config.serviceAudience='https://us-central1-lovelysirendigital-4efeb.cloudfunctions.net/lovelysirenCompanyIdentityApi';
  config.serviceCallers=[{subject:'123456789',email:'rta@road-trip-arcade.iam.gserviceaccount.com',product:'rta'}];
  config.activationAuthorization.gates=['BASIC_IDENTITY_ENABLED','COMPANY_IDENTITY_ENABLED','COMPANY_LIFECYCLE_ENABLED','COMPANY_LINKS_ENABLED','COMPANY_REVIEWER_ACCESS_ENABLED'];
  writeFileSync(input,JSON.stringify(config));
  const reviewer=()=>spawnSync(process.execPath,['scripts/prepare-reviewer-activation-009b.mjs',input,out],{encoding:'utf8'});
  assert.equal(reviewer().status,0);assert.ok(readFileSync(out,'utf8').includes("PURCHASE_LINKS_ENABLED='false'"));
  unlinkSync(out);config.activationAuthorization.gates.push('PURCHASE_LINKS_ENABLED');writeFileSync(input,JSON.stringify(config));
  assert.notEqual(reviewer().status,0);assert.equal(existsSync(out),false);
 }finally{if(existsSync(out))unlinkSync(out);if(existsSync(input))unlinkSync(input);rmdirSync(dir);}
});
