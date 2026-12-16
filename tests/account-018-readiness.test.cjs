const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const read=path=>fs.readFileSync(path,'utf8');
const json=path=>JSON.parse(read(path));

test('account staging pins to the exact currently published Website Terms and Privacy while all gates remain off',()=>{
 const registry=json('legal/policy-versions.json');
 const candidate=json('staging/account-activation-018.review.json');
 const controls=json('staging/accounts-controls.review.json');
 const client=json('staging/client-config.review.json');
 const config=read('account/config.js');
 const legalSources={terms:read('legal/website-terms/v1.1/source.md'),websitePrivacy:read('legal/website-privacy/v1.2/source.md')};
 for(const [key,doc]of [['terms',registry.websiteTerms],['websitePrivacy',registry.websitePrivacy]]){
  assert.equal(doc.status,'published');assert.equal(doc.publicationApproved,true);assert.equal(doc.effectiveDate,'2026-12-10');
  assert.equal(crypto.createHash('sha256').update(legalSources[key].replace(/\r\n/g,'\n')).digest('hex'),doc.contentSha256);
  assert.equal(candidate.policies[key].documentId,doc.documentId);assert.equal(candidate.policies[key].sourceSha256,doc.contentSha256);assert.equal(candidate.policies[key].publishedHtmlSha256,doc.publishedHtmlSha256);
 }
 assert.equal(controls.policy.termsVersion,registry.websiteTerms.documentId);assert.equal(controls.policy.documents.terms.sha256,registry.websiteTerms.contentSha256);
 assert.equal(controls.policy.privacyVersion,registry.websitePrivacy.documentId);assert.equal(controls.policy.documents.privacy.sha256,registry.websitePrivacy.contentSha256);
 assert.equal(client.policies.termsVersion,registry.websiteTerms.documentId);assert.equal(client.policies.termsSha256,registry.websiteTerms.contentSha256);
 assert.equal(client.policies.privacyVersion,registry.websitePrivacy.documentId);assert.equal(client.policies.privacySha256,registry.websitePrivacy.contentSha256);
 for(const key of ['serviceEnabled','registrationEnabled','googleEnrollmentEnabled','googleLinkingEnabled'])assert.equal(controls[key],false,key);
 for(const key of ['enabled','registrationEnabled','googleEnabled'])assert.equal(client[key],false,key);
 assert.match(config,/enabled: false/);assert.match(config,/registrationEnabled: false/);assert.match(config,/approved: false/);
 assert.match(config,/website-terms-v1\.1/);assert.match(config,/website-privacy-v1\.2/);
});

test('Pass 018 evidence stays historical while current runtime requires explicit company-project binding',()=>{
 const candidate=json('staging/account-activation-018.review.json');
 const entry=read('functions/src/index.js');
 const reader=read('functions/src/fresh-reader.js');
 const runtime=read('functions/runtime.env.example');
 const proposal=json('staging/live-inspection-proposal.review.json');
 assert.equal(candidate.accountDatabase.status,'not created');assert.equal(candidate.accountDatabase.rtaDefaultDatabaseTarget,false);
 assert.equal(candidate.runtime.proposedServiceAccount,'lovelysiren-accounts-staging@road-trip-arcade.iam.gserviceaccount.com');
 assert.deepEqual(proposal.runtime.candidateRuntimePermissions,['firebaseauth.users.create','firebaseauth.users.get']);
 assert.match(entry,/serviceAccount:apiServiceAccount/);assert.match(entry,/resolveDeploymentConfig\(\)/);
 assert.match(entry,/minInstances:0,maxInstances:1/);assert.match(entry,/ACCOUNT_TEST_API_ENABLED!=='true'/);
 assert.match(entry,/databaseAuthVariableOverride:\{uid:accountDatabaseServiceUid\}/);
 assert.match(reader,/resolveDeploymentConfig\(\)/);assert.match(reader,/deployment\.projectId/);
 assert.match(runtime,/ACCOUNT_TEST_API_ENABLED=false/);assert.match(runtime,/IDENTITY_RESOLVER_ENABLED=false/);
 assert.equal(candidate.accountDatabase.rules,'firebase/account-database-staging.review.rules.json');
 assert.equal(candidate.activationControls.serviceEnabled,false);assert.equal(candidate.activationControls.registrationEnabled,false);
 assert.equal(candidate.activationControls.identityResolutionEnabled,false);assert.equal(candidate.activationControls.deletionEnabled,false);
});

test('Pass 018 staging generator packages the current source with unbound isolated targets and inactive gates',()=>{
 const artifact=require('../scripts/prepare-account-activation-018.cjs').build();
 const candidate=json(path.join(artifact,'account-activation-018-manifest.json'));
 const config=json(path.join(artifact,'firebase.account-018.json'));
 const env=read(path.join(artifact,'functions-account/.env.road-trip-arcade.example'));
 assert.equal(candidate.status,'LOCAL REVIEW ONLY — NOT DEPLOYABLE UNTIL SEPARATE APPROVAL AND RESOURCE BINDING');
 assert.deepEqual(candidate.targets,{hosting:'unbound account-staging',database:'unbound account-staging'});
 assert.equal(candidate.functions.node,'22');assert.equal(candidate.functions.accountApiGate,'false');
 assert.equal(candidate.functions.serviceAccountExists,false);assert.equal(candidate.database.rtaDefaultDatabaseTarget,false);
 assert.deepEqual(candidate.functions.exports,['lovelysirenAccountsApi','lovelysirenBasicIdentityApi','lovelysirenBeforeUserCreated','lovelysirenBeforeUserSignedIn','lovelysirenIdentityApi']);
 assert.equal(config.functions[0].source,'functions-account');assert.equal(config.database[0].target,'account-staging');assert.equal(config.hosting[0].target,'account-staging');
 assert.equal(crypto.createHash('sha256').update(read(path.join(artifact,'functions-account/src/index.js'))).digest('hex'),crypto.createHash('sha256').update(read('functions/src/index.js')).digest('hex'));
 assert.match(env,/ACCOUNT_TEST_API_ENABLED=false/);assert.match(env,/IDENTITY_RESOLVER_ENABLED=false/);assert.match(env,/^ACCOUNT_DATABASE_URL=$/m);
 assert.ok(!fs.existsSync(path.join(artifact,'functions-account/.env.road-trip-arcade')));
 assert.ok(!/BEGIN (?:RSA|EC|OPENSSH) PRIVATE KEY|AIza[0-9A-Za-z_-]{30,}/.test(JSON.stringify(candidate)));
});

test('published RTA Privacy v1.1 remains byte-identical and the RTA default database is not targeted by staging config',()=>{
 const registry=json('legal/policy-versions.json');
 const candidate=json('staging/account-activation-018.review.json');
 const rtaSource=read('legal/rta-privacy/v1.1/source.md');
 assert.equal(crypto.createHash('sha256').update(rtaSource.replace(/\r\n/g,'\n')).digest('hex'),registry.rtaPrivacy.contentSha256);
 assert.equal(registry.rtaPrivacy.documentId,'rta-privacy-v1.1');
 assert.equal(candidate.currentResources.accountControls,'not present in the RTA default database');
 assert.equal(candidate.accountDatabase.rtaDefaultDatabaseTarget,false);
 const isolatedRules=json('firebase/account-database-staging.review.rules.json').rules;
 assert.equal(isolatedRules['.read'],undefined);assert.equal(isolatedRules['.write'],undefined);
 assert.equal(isolatedRules.lovelySirenAccountsV1['.read'],"auth != null && auth.uid === 'lovelysiren-account-service'");
 assert.equal(isolatedRules.lovelySirenAccountsV1['.write'],"auth != null && auth.uid === 'lovelysiren-account-service'");
 const deployment=json('firebase.functions.json');
 assert.equal(deployment.database,undefined);
});
