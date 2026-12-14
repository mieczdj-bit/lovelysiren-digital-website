const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');

test('Pass 020 builds an unbound company-only review package with all gates off',()=>{
 const folder=require('../scripts/prepare-account-activation-020.cjs').build();
 const root=path.resolve(__dirname,'..');
 assert.ok(folder.startsWith(path.join(root,'work')+path.sep));
 const manifest=JSON.parse(fs.readFileSync(path.join(folder,'account-activation-020-manifest.review.json'),'utf8'));
 const config=JSON.parse(fs.readFileSync(path.join(folder,'firebase.account-020.review.json'),'utf8'));
 const template=JSON.parse(fs.readFileSync(path.join(root,'firebase.account-company.template.json'),'utf8'));
 const env=fs.readFileSync(path.join(folder,'functions-account/.env.lovelysiren-project.example'),'utf8');
 assert.equal(manifest.projectCreated,false);assert.equal(manifest.projectIdConfirmed,false);
 assert.equal(manifest.targets.database,'unbound company-account');assert.equal(manifest.targets.hosting,'unbound account-only preview site');
 assert.deepEqual(config,template);assert.equal(config.functions[0].source,'functions-account');assert.equal(config.functions[0].codebase,'lovelysiren-account-company-020');
 assert.equal(config.database[0].rules,'account-database-staging.review.rules.json');
 assert.equal(config.hosting[0].target,'company-account');
 assert.equal(manifest.authentication.disabledUserDeletion,true);assert.equal(manifest.authentication.googleCompanyEnrollmentEnabled,false);
 assert.equal(manifest.runtime.apiServiceAccount,'unbound; must be created in company project');
 assert.equal(manifest.database.liveIsolationProof,false);
 for(const gate of ['publicRegistration','accountApi','identityResolver','googleEnrollment','billing','cloudWrites'])assert.equal(manifest.gates[gate],false);
 assert.match(env,/ACCOUNT_TEST_API_ENABLED=false/);assert.match(env,/IDENTITY_RESOLVER_ENABLED=false/);assert.match(env,/^LOVELYSIREN_FIREBASE_PROJECT_ID=$/m);
 assert.equal(crypto.createHash('sha256').update(fs.readFileSync(path.join(folder,'functions-account/src/deployment-config.js'))).digest('hex'),manifest.files.sourceSha256['src/deployment-config.js']);
 assert.doesNotMatch(JSON.stringify(manifest),/road-trip-arcade\.iam\.gserviceaccount\.com/);
});
