import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {verifyPublishedPolicies} from '../scripts/preflight-release-003.mjs';
import {validateReleaseConfig,validateRuntimeActivation,GATES,releaseGateEnabled} from '../functions/src/release-configuration.js';

test('controlled hosting targets only the isolated company sites',()=>{
 const read=f=>JSON.parse(readFileSync(new URL('../'+f,import.meta.url),'utf8'));
 const sites=read('firebase.release-007.hosting.json').hosting;
 assert.deepEqual(sites.map(s=>s.site),['lovelysiren-account','lovelysiren-admin']);
 for(const site of sites)assert.ok(site.headers.some(h=>h.headers.some(v=>v.key==='X-Robots-Tag'&&v.value.includes('noindex'))));
 const config=read('firebase.release-007.functions.json');
 assert.equal(config.functions[0].source,'work/company-024/functions');
 assert.equal(config.firestore.rules,'deployment/company-024/firestore.rules');
});
test('portal policy records match approved source hashes',()=>{
 const registry=JSON.parse(readFileSync(new URL('../legal/policy-versions.json',import.meta.url),'utf8'));
 const doc=(r,kind)=>({version:r.documentId,kind,sha256:r.contentSha256,effectiveDate:r.effectiveDate,url:r.publishedUrl||r.url});
 const terms=doc(registry.websiteTerms,'website-terms');
 const privacy=doc(registry.publishedVersions.find(r=>r.documentId.startsWith('website-privacy-')&&r.status==='published-current'),'website-privacy');
 const p={documents:{terms,privacy}};
 assert.deepEqual(verifyPublishedPolicies(p),[]);
 assert.ok(verifyPublishedPolicies({documents:{terms:{...terms,sha256:'0'.repeat(64)},privacy}}).length);
});

test('admin-only activation does not require or authorize a game service caller',()=>{
 const projectId='lovelysirendigital-4efeb',account=n=>n+'@'+projectId+'.iam.gserviceaccount.com';
 const registry=JSON.parse(readFileSync(new URL('../legal/policy-versions.json',import.meta.url),'utf8'));
 const doc=(r,kind)=>({status:'published',kind,version:r.documentId,effectiveDate:r.effectiveDate,sha256:r.contentSha256,url:r.publishedUrl||r.url});
 const terms=doc(registry.websiteTerms,'website-terms'),privacy=doc(registry.publishedVersions.find(r=>r.documentId.startsWith('website-privacy-')&&r.status==='published-current'),'website-privacy');
 const c={projectId,region:'us-central1',runtime:'nodejs22',database:'(default)',minInstances:0,maxInstances:1,
  firebasePublic:{projectId,authDomain:projectId+'.firebaseapp.com',apiKey:'test-public-key',appId:'test-public-app'},
  policies:{approved:true,minimumAge:18,termsVersion:terms.version,privacyVersion:privacy.version,documents:{terms,privacy}},
  serviceAccounts:{api:account('api-runtime'),authGuard:account('guard-runtime'),admin:account('admin-runtime'),publicRead:account('public-runtime')},
  adminOrigin:'https://admin.lovelysirendigital.com',customerOrigins:['https://account.lovelysirendigital.com'],publicOrigins:['https://lovelysirendigital.com'],
  serviceAudience:null,serviceCallers:[],gates:Object.fromEntries(GATES.map(k=>[k,false])),
  reviewEvidence:Object.fromEntries(['projectOwnership','iamAndInheritedGrants','rtaIsolation','identityPlatformAndMfa','policyPublication','budgetAndQuotas','rollbackRevision'].map(k=>[k,'review-record-007'])),
  activationAuthorization:{reference:'approval-007',expiresAt:200,gates:['COMPANY_ADMIN_ENABLED']}};
 const env={COMPANY_ADMIN_ENABLED:'true',COMPANY_RELEASE_CONFIG:JSON.stringify(c),
  ACCOUNT_API_SERVICE_ACCOUNT:c.serviceAccounts.api,ACCOUNT_AUTH_GUARD_SERVICE_ACCOUNT:c.serviceAccounts.authGuard,
  COMPANY_ADMIN_SERVICE_ACCOUNT:c.serviceAccounts.admin,COMPANY_PUBLIC_SERVICE_ACCOUNT:c.serviceAccounts.publicRead,
  COMPANY_ADMIN_ORIGIN:c.adminOrigin,BASIC_IDENTITY_ORIGINS:JSON.stringify(c.customerOrigins),COMPANY_PUBLIC_ORIGINS:JSON.stringify(c.publicOrigins),IDENTITY_SERVICE_CALLERS:'[]'};
 assert.ok(validateReleaseConfig(c).length);
 assert.deepEqual(validateRuntimeActivation(env,100),[]);
 const player={...env,COMPANY_ADMIN_ENABLED:'false',BASIC_IDENTITY_ENABLED:'true',COMPANY_IDENTITY_ENABLED:'true',
  COMPANY_RELEASE_CONFIG:JSON.stringify({...c,activationAuthorization:{reference:'approval-008',expiresAt:200,
   gates:['BASIC_IDENTITY_ENABLED','COMPANY_IDENTITY_ENABLED','COMPANY_LIFECYCLE_ENABLED','COMPANY_FEATURES_ENABLED']}})};
 assert.deepEqual(validateRuntimeActivation({...player,COMPANY_LIFECYCLE_ENABLED:'true'},100),[]);
 assert.ok(validateRuntimeActivation({...player,COMPANY_FEATURES_ENABLED:'true'},100).length);
 assert.ok(validateRuntimeActivation({...player,COMPANY_PUBLIC_ENROLLMENT_ENABLED:'true'},100).length);
 const publicEnrollmentAuthorization={mode:'public-enrollment',reference:'LSD-RELEASE-017',approvedAt:100,
  gates:['BASIC_IDENTITY_ENABLED','COMPANY_PUBLIC_ENROLLMENT_ENABLED'],termsVersion:terms.version,privacyVersion:privacy.version};
 const publicConfig={...JSON.parse(player.COMPANY_RELEASE_CONFIG),publicEnrollmentAuthorization};
 const publicEnv={...player,COMPANY_PUBLIC_ENROLLMENT_ENABLED:'true',COMPANY_RELEASE_CONFIG:JSON.stringify(publicConfig)};
 assert.deepEqual(validateRuntimeActivation(publicEnv,100),[]);
 assert.equal(releaseGateEnabled(publicEnv,'COMPANY_PUBLIC_ENROLLMENT_ENABLED',Date.now()+10*365*86400000),true);
 assert.ok(validateRuntimeActivation({...publicEnv,COMPANY_RELEASE_CONFIG:JSON.stringify({...publicConfig,
  publicEnrollmentAuthorization:{...publicEnrollmentAuthorization,privacyVersion:'unapproved'}})},100).length);
 assert.ok(validateRuntimeActivation({...env,COMPANY_FEATURES_ENABLED:'true',COMPANY_IDENTITY_ENABLED:'true'},100).length);
 assert.ok(validateRuntimeActivation(env,200).length);
});
