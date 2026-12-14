const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
test('Pass 017 policy package is local, noindex, unchanged and explicit about undeployed RTA B2',()=>{
 const folder=require('../scripts/prepare-privacy-review-017.cjs').build(),pub=path.join(folder,'public');
 const manifest=JSON.parse(fs.readFileSync(path.join(folder,'policy-review-015-manifest.json'),'utf8'));
 assert.equal(manifest.rtaB2Status,'development-only-not-deployed-or-live-verified');
 assert.equal(manifest.publication.publicationApproval,false);assert.equal(manifest.effectiveDates.website,null);assert.equal(manifest.approvedPolicyHashes.rta,null);
 for(const route of ['/privacy.html','/games/road-trip-arcade-privacy.html','/delete-account.html']){
  const html=fs.readFileSync(path.join(pub,route.slice(1)),'utf8');assert.match(html,/<meta name="robots" content="noindex,nofollow">/);assert.match(html,/Local review preview/);
 }
 const archive=fs.readFileSync(path.join(pub,'legal/archive/privacy-2026-10-05.html'),'utf8');assert.match(archive,/<meta name="robots" content="noindex,nofollow">/);assert.match(archive,/Archived review copy/);
 const rta=fs.readFileSync(path.join(pub,'games/road-trip-arcade-privacy.html'),'utf8');assert.match(rta,/not been verified as deployed/);assert.ok(rta.indexOf('rta-release-status')<rta.indexOf('<article class="legal-reading">'));
 assert.match(fs.readFileSync(path.join(pub,'delete-account.html'),'utf8'),/not completion of an RTA deletion/);
 assert.match(fs.readFileSync(path.join(pub,'account/config.js'),'utf8'),/registrationEnabled: false/);
 const source=fs.readFileSync(path.join(root,'legal/producer-015/archive/privacy-2026-10-05-combined.html'),'utf8');const main=source.slice(source.indexOf('<main>'),source.indexOf('</main>')+'</main>'.length);assert.ok(archive.includes(main));assert.match(archive,/combined Privacy Policy effective October 5, 2026/);
 assert.match(rta,/Complete automatic removal of all online RTA records is not currently available/);
});
test('Pass 017 shared-project staging generator is superseded by Pass 020 company-project separation',()=>{
 assert.throws(()=>require('../scripts/prepare-account-staging-017.cjs').build(),/Pass 014 shared-project candidate is superseded by Pass 020 company-project separation/);
 const config=JSON.parse(fs.readFileSync(path.join(root,'firebase.account-company.template.json'),'utf8'));
 assert.equal(config.hosting[0].target,'company-account');assert.equal(config.database[0].target,'company-account');assert.equal(config.functions[0].codebase,'lovelysiren-account-company-020');
 const registry=JSON.parse(fs.readFileSync(path.join(root,'legal/policy-versions.json'),'utf8'));
 const client=JSON.parse(fs.readFileSync(path.join(root,'staging/client-config.review.json'),'utf8'));
 assert.equal(client.policies.termsVersion,registry.websiteTerms.documentId);assert.equal(client.policies.privacyVersion,registry.websitePrivacy.documentId);assert.equal(client.registrationEnabled,false);assert.equal(client.enabled,false);
 const rules=JSON.parse(fs.readFileSync(path.join(root,'firebase/account-database-staging.review.rules.json'),'utf8'));assert.match(rules.rules.lovelySirenAccountsV1['.read'],/lovelysiren-account-service/);assert.match(rules.rules.lovelySirenAccountsV1['.write'],/lovelysiren-account-service/);
 assert.deepEqual(JSON.parse(fs.readFileSync(path.join(root,'firebase/account-database-staging.deny-all.rollback.json'),'utf8')).rules,{'.read':false,'.write':false});
});
