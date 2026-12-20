import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {serviceControlAllowed} from '../functions/src/service-control.js';
import {adminBootstrapAllowed} from '../functions/src/enrollment-control.js';
import {verifyIamReview} from '../scripts/verify-release-003-iam.mjs';
import {createAdminSessionHandler} from '../functions/src/admin-handler.js';
import {validateReleaseConfig,validateRuntimeActivation,GATES} from '../functions/src/release-configuration.js';

test('production controls require current explicit approval; test mode remains isolated',()=>{
 const c={enabled:true,mode:'production-approved',productionApproval:{approved:true,reference:'review-003',expiresAt:101}};
 assert.equal(serviceControlAllowed(c,100),true);
 for(const v of [{...c,enabled:false},{...c,productionApproval:null},{...c,productionApproval:{...c.productionApproval,expiresAt:100}},{...c,mode:'unknown'}])assert.equal(serviceControlAllowed(v,100),false);
 assert.equal(serviceControlAllowed({enabled:true,mode:'controlled-test'},100),true);
});
test('admin bootstrap is scoped, expiring and independently gated',()=>{
 const permit={enabled:true,purpose:'admin-bootstrap',expiresAt:200,approvalReference:'review-003'};
 assert.equal(adminBootstrapAllowed(true,permit,100),true);
 for(const [enabled,p,t] of [[false,permit,100],[true,permit,200],[true,{...permit,purpose:'customer'},100],[true,{...permit,approvalReference:''},100]])
  assert.equal(adminBootstrapAllowed(enabled,p,t),false);
});
test('Hosting admin session uses the forwarded cookie and enforces origin',async()=>{
 const seen=[],handler=createAdminSessionHandler({allowedOrigin:'https://admin.example.org',sessionAuth:{
  start:async()=>({secret:'synthetic-secret',expiresAt:Date.now()+60000}),
  logout:async s=>seen.push(s)
 }});
 async function request(path,origin,cookie,authorization){
  const headers={},result={statusCode:200,headers};
  const res={set(k,v){headers[k]=v;return this},status(s){result.statusCode=s;return this},json(v){result.body=v;return result}};
  await handler({path,method:'POST',is:()=>true,get:k=>({'Origin':origin,'Cookie':cookie,'Authorization':authorization})[k]},res);return result;
 }
 const started=await request('/admin/api/session','https://admin.example.org','','Bearer '+'a'.repeat(24));
 assert.match(started.headers['Set-Cookie'],/^__session=synthetic-secret;.*Secure; HttpOnly; SameSite=Strict/);
 const ended=await request('/admin/api/logout','https://admin.example.org','__session=synthetic-secret','');
 assert.equal(ended.statusCode,200);assert.deepEqual(seen,['synthetic-secret']);
 assert.equal((await request('/admin/api/session','https://wrong.example.org','','Bearer '+'a'.repeat(24))).statusCode,403);
});
test('IAM review rejects inherited privilege and RTA access',()=>{
 const config={projectId:'synthetic-project',serviceAccounts:{api:'a',authGuard:'b',admin:'c',publicRead:'d'}};
 const read=['datastore.entities.get'],write=[...read,'datastore.entities.list','datastore.entities.create','datastore.entities.update'];
 const permissions={api:[...write,'datastore.entities.delete','firebaseauth.users.get','firebaseauth.users.delete'],authGuard:read,admin:[...write,'datastore.entities.delete','firebaseauth.users.get'],publicRead:write};
 const review={projectId:config.projectId,completeInheritedReview:true,evidenceReference:'synthetic-review',identities:Object.fromEntries(
  Object.entries(permissions).map(([k,p])=>[k,{email:config.serviceAccounts[k],effectiveCompanyPermissions:p,effectiveRoles:[],rtaEffectivePermissions:[]}]))};
 assert.deepEqual(verifyIamReview(config,review),[]);
 review.identities.api.effectiveRoles=['roles/editor'];assert.ok(verifyIamReview(config,review).length);
 review.identities.api.effectiveRoles=[];review.identities.admin.rtaEffectivePermissions=['datastore.entities.get'];assert.ok(verifyIamReview(config,review).length);
});
test('release preflight rejects templates, unsafe origins, identity reuse and enabled gates',()=>{
 const template=JSON.parse(readFileSync(new URL('../deployment/release-003/config.example.json',import.meta.url)));
 assert.ok(validateReleaseConfig(template).length);
 const account=n=>n+'@lovelysirendigital-4efeb.iam.gserviceaccount.com';
 const c={...template,firebasePublic:{projectId:template.projectId,authDomain:template.projectId+'.firebaseapp.com',apiKey:'synthetic-public-key',appId:'synthetic-public-app'},serviceAccounts:{api:account('api-runtime'),authGuard:account('guard-runtime'),admin:account('admin-runtime'),publicRead:account('public-runtime')},
 policies:{approved:true,minimumAge:18,termsVersion:'website-terms-v1.1',privacyVersion:'website-privacy-v1.2',
 documents:Object.fromEntries([['terms','website-terms','website-terms-v1.1','terms'],['privacy','website-privacy','website-privacy-v1.2','privacy']].map(([k,kind,version,path])=>[k,{kind,version,status:'published',effectiveDate:'2026-12-10',sha256:'a'.repeat(64),url:'https://lovelysirendigital.com/'+path+'.html'}]))},
 adminOrigin:'https://admin.example.org',customerOrigins:['https://account.example.org'],publicOrigins:['https://site.example.org'],
 serviceAudience:'https://service.example.org',serviceCallers:[{subject:'123456789',email:'rta@road-trip-arcade.iam.gserviceaccount.com',product:'rta'}],
 reviewEvidence:Object.fromEntries(Object.keys(template.reviewEvidence).map(k=>[k,'review-record-003']))};
 assert.deepEqual(validateReleaseConfig(c),[]);
 assert.deepEqual(validateRuntimeActivation({}),[]);
 assert.ok(validateRuntimeActivation({COMPANY_FEATURES_ENABLED:'true'}).length);
 const env={...Object.fromEntries(GATES.map(k=>[k,'false'])),COMPANY_FEATURES_ENABLED:'true',COMPANY_IDENTITY_ENABLED:'true',
  COMPANY_RELEASE_CONFIG:JSON.stringify({...c,activationAuthorization:{reference:'approval-003',expiresAt:200,gates:['COMPANY_FEATURES_ENABLED','COMPANY_IDENTITY_ENABLED']}}),
  ACCOUNT_API_SERVICE_ACCOUNT:c.serviceAccounts.api,ACCOUNT_AUTH_GUARD_SERVICE_ACCOUNT:c.serviceAccounts.authGuard,
  COMPANY_ADMIN_SERVICE_ACCOUNT:c.serviceAccounts.admin,COMPANY_PUBLIC_SERVICE_ACCOUNT:c.serviceAccounts.publicRead,
  COMPANY_ADMIN_ORIGIN:c.adminOrigin,BASIC_IDENTITY_ORIGINS:JSON.stringify(c.customerOrigins),COMPANY_PUBLIC_ORIGINS:JSON.stringify(c.publicOrigins),
  IDENTITY_SERVICE_AUDIENCE:c.serviceAudience,IDENTITY_SERVICE_CALLERS:JSON.stringify(c.serviceCallers)};
 assert.deepEqual(validateRuntimeActivation(env,100),[]);
 assert.ok(validateRuntimeActivation(env,200).length);
 assert.ok(validateRuntimeActivation({...env,COMPANY_ADMIN_ENABLED:'true'},100).length);
 const reviewerGates=['COMPANY_IDENTITY_ENABLED','COMPANY_LINKS_ENABLED','COMPANY_REVIEWER_ACCESS_ENABLED'];
 const reviewerConfig={...c,serviceAudience:'https://us-central1-lovelysirendigital-4efeb.cloudfunctions.net/lovelysirenCompanyIdentityApi',
  activationAuthorization:{reference:'reviewer-approval',expiresAt:200,gates:reviewerGates}};
 const reviewerEnv={...env,...Object.fromEntries(GATES.map(k=>[k,reviewerGates.includes(k)?'true':'false'])),
  COMPANY_RELEASE_CONFIG:JSON.stringify(reviewerConfig),IDENTITY_SERVICE_AUDIENCE:reviewerConfig.serviceAudience};
 assert.deepEqual(validateRuntimeActivation(reviewerEnv,100),[]);
 assert.ok(validateRuntimeActivation({...reviewerEnv,IDENTITY_SERVICE_AUDIENCE:c.serviceAudience,
  COMPANY_RELEASE_CONFIG:JSON.stringify({...reviewerConfig,serviceAudience:c.serviceAudience})},100).length);
 assert.ok(validateRuntimeActivation({...env,COMPANY_IDENTITY_ENABLED:'false'},100).length);
 assert.ok(validateRuntimeActivation({...env,COMPANY_ADMIN_ORIGIN:'https://wrong.example.org'},100).length);
 for(const change of [{adminOrigin:'http://admin.example.org'},{customerOrigins:[c.adminOrigin]},{publicOrigins:['https://*.example.org']},
  {serviceAccounts:{...c.serviceAccounts,admin:c.serviceAccounts.api}},{serviceCallers:[]},{reviewEvidence:{}},
  {gates:{...c.gates,[GATES[0]]:true}},{projectId:'road-trip-arcade'}])
  assert.ok(validateReleaseConfig({...c,...change}).length);
});
