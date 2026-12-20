import test from 'node:test';
import assert from 'node:assert/strict';
import {adminRoleDeadline,createAdminAuth,phoneFingerprint} from '../functions/src/admin-auth.js';
import {CONTROLLED_PLAYER_GATES,GATES,validateRuntimeActivation,releaseGateEnabled} from '../functions/src/release-configuration.js';
import {readPrincipalPermit} from '../functions/src/company-principal.js';
import {enrollmentPermit,protectedDuringAcceptance} from '../functions/src/enrollment-control.js';
import {controlledSignupAllowed} from '../functions/src/controlled-signup-policy.js';

const now=Date.now(),reference='ep-009c-test';
const user={email:'lovelysirendigital@gmail.com',emailVerified:true,disabled:false,
 providerData:[{providerId:'google.com'}],multiFactor:{enrolledFactors:[{uid:'factor',factorId:'phone',phoneNumber:'+12025550123'}]}};
const role={enabled:true,roles:['administrator'],authorizationMode:'permanent',authorizationReference:reference,phoneHash:phoneFingerprint('+12025550123')};
test('native signup is limited to verified Google permits or prepared password invitations',()=>{
 const base={mode:'controlled-test',playerEnabled:true,adminEnabled:true,now};
 const emailPermit={enabled:true,purpose:'permanent-player',state:'available',expiresAt:now+1000,approvalReference:reference};
 assert.equal(controlledSignupAllowed({...base,provider:'google.com',emailVerified:true,emailPermit}),true);
 assert.equal(controlledSignupAllowed({...base,provider:'google.com',emailVerified:false,emailPermit}),false);
 assert.equal(controlledSignupAllowed({...base,provider:'google.com',emailVerified:true,emailPermit:{...emailPermit,state:'consumed'}}),false);
 assert.equal(controlledSignupAllowed({...base,provider:'password',pending:{state:'prepared',approvalReference:reference,expiresAt:now+1000}}),true);
 for(const change of [{provider:'password'},{provider:'anonymous'},{provider:'google.com',emailVerified:true},
  {provider:'password',pending:{state:'prepared',approvalReference:reference,expiresAt:now}},
  {provider:'password',playerEnabled:false,pending:{state:'prepared',approvalReference:reference,expiresAt:now+1000}}])
  assert.equal(controlledSignupAllowed({...base,...change}),false);
});
test('permanent role requires pinned identity and matching runtime approval',()=>{
 assert.equal(adminRoleDeadline(role,user,now,reference),Infinity);
 for(const [p,u,r] of [[role,user,null],[role,user,'wrong-ref'],[role,{...user,email:'other@example.org'},reference],
  [{...role,roles:['administrator','mailEditor']},user,reference],[{...role,enabled:false},user,reference]])
  assert.equal(adminRoleDeadline(p,u,now,r),0);
 assert.equal(adminRoleDeadline({enabled:true,roles:['administrator'],sessionExpiresAt:now},user,now,null),0);
});
test('permanent role still creates a one-hour MFA-bound session',async()=>{
 const docs=new Map([['adminPermissions/user',role]]),ref=path=>({path,get:async()=>({data:()=>docs.get(path)})});
 const db={doc:ref,collection:()=>({doc:()=>ref('audit')}),runTransaction:async fn=>fn({
  get:async r=>({data:()=>docs.get(r.path)}),set:(r,v)=>docs.set(r.path,v),create:(r,v)=>docs.set(r.path,v),
  update:(r,v)=>docs.set(r.path,{...docs.get(r.path),...v})})};
 const auth={getUser:async()=>user,verifyIdToken:async()=>({uid:'user',aud:'project',auth_time:Math.floor(now/1000),
  firebase:{sign_in_provider:'google.com',sign_in_second_factor:'phone',second_factor_identifier:'factor'}})};
 const service=createAdminAuth({db,auth,projectId:'project',enabled:()=>true,permanentReference:()=>reference,clock:()=>now});
 const session=await service.start('token');
 assert.equal(session.expiresAt,now+3600000);
 assert.equal(await service.check(session.secret), 'user');
 user.multiFactor.enrolledFactors=[];try{await assert.rejects(service.check(session.secret),e=>e.code==='mfa-required');}
 finally{user.multiFactor.enrolledFactors=[{uid:'factor',factorId:'phone',phoneNumber:'+12025550123'}];}
});
function environment(){
 const projectId='lovelysirendigital-4efeb',sa=n=>n+'@'+projectId+'.iam.gserviceaccount.com';
 const c={projectId,region:'us-central1',runtime:'nodejs22',database:'(default)',minInstances:0,maxInstances:1,
  firebasePublic:{projectId,authDomain:projectId+'.firebaseapp.com',apiKey:'synthetic-public-key',appId:'synthetic-public-app'},
  policies:{approved:true,minimumAge:18,termsVersion:'website-terms-v1.1',privacyVersion:'website-privacy-v1.2',
   documents:Object.fromEntries([['terms','website-terms','website-terms-v1.1'],['privacy','website-privacy','website-privacy-v1.2']].map(([k,kind,version])=>
    [k,{kind,version,status:'published',effectiveDate:'2020-01-01',sha256:'a'.repeat(64),url:'https://lovelysirendigital.com/'+k+'.html'}]))},
  serviceAccounts:{api:sa('api-runtime'),authGuard:sa('guard-runtime'),admin:sa('admin-runtime'),publicRead:sa('public-runtime')},
  adminOrigin:'https://admin.example.org',customerOrigins:['https://account.example.org'],publicOrigins:['https://site.example.org'],
  serviceAudience:null,serviceCallers:[],gates:Object.fromEntries(GATES.map(g=>[g,false])),
  reviewEvidence:Object.fromEntries(['projectOwnership','iamAndInheritedGrants','rtaIsolation','identityPlatformAndMfa','policyPublication','budgetAndQuotas','rollbackRevision'].map(k=>[k,'review-record-009c'])),
  permanentAdministratorAuthorization:{mode:'permanent',email:'lovelysirendigital@gmail.com',reference,approvedAt:now},
  controlledPlayerAuthorization:{mode:'controlled-accounts',reference:'player-009c-test',approvedAt:now,gates:[...CONTROLLED_PLAYER_GATES]},
  activationAuthorization:null};
 const env={...Object.fromEntries(GATES.map(g=>[g,'false'])),COMPANY_ADMIN_ENABLED:'true',
  ...Object.fromEntries(CONTROLLED_PLAYER_GATES.map(g=>[g,'true'])),COMPANY_RELEASE_CONFIG:JSON.stringify(c),
  ACCOUNT_API_SERVICE_ACCOUNT:c.serviceAccounts.api,ACCOUNT_AUTH_GUARD_SERVICE_ACCOUNT:c.serviceAccounts.authGuard,
  COMPANY_ADMIN_SERVICE_ACCOUNT:c.serviceAccounts.admin,COMPANY_PUBLIC_SERVICE_ACCOUNT:c.serviceAccounts.publicRead,
  COMPANY_ADMIN_ORIGIN:c.adminOrigin,BASIC_IDENTITY_ORIGINS:JSON.stringify(c.customerOrigins),
  COMPANY_PUBLIC_ORIGINS:JSON.stringify(c.publicOrigins),IDENTITY_SERVICE_CALLERS:'[]'};
 return {c,env};
}
test('combined authorization is scoped and independent of temporary approval expiry',()=>{
 const {c,env}=environment();assert.deepEqual(validateRuntimeActivation(env,now),[]);
 for(const g of ['COMPANY_ADMIN_ENABLED',...CONTROLLED_PLAYER_GATES])assert.equal(releaseGateEnabled(env,g,now+86400000),true);
 assert.equal(releaseGateEnabled(env,'COMPANY_PUBLIC_ENROLLMENT_ENABLED',now),false);
 assert.equal(releaseGateEnabled({...env,COMPANY_LINKS_ENABLED:'true'},'COMPANY_LINKS_ENABLED',now),false);
 assert.ok(validateRuntimeActivation({...env,COMPANY_RELEASE_CONFIG:JSON.stringify({...c,permanentAdministratorAuthorization:{...c.permanentAdministratorAuthorization,email:'other@example.org'}})},now).length);
 const mixed={...c,controlledPlayerAuthorization:null,activationAuthorization:{reference:'temporary-009c',expiresAt:now+1000,gates:[...CONTROLLED_PLAYER_GATES]}};
 const temporary={...env,COMPANY_RELEASE_CONFIG:JSON.stringify(mixed)};
 assert.equal(releaseGateEnabled(temporary,'BASIC_IDENTITY_ENABLED',now+1001),false);
 assert.equal(releaseGateEnabled(temporary,'COMPANY_ADMIN_ENABLED',now+1001),true);
});
test('durable account requires matching immutable UID binding and protects deletion',async()=>{
 const docs=new Map([['companyControlledAccounts/key',{enabled:true,purpose:'permanent-player',subjectKey:'anchor',lsid:'lsid_12345678-1234-1234-1234-123456789abc'}],
 ['firebaseIdentities/key',{subjectKey:'anchor',lovelySirenId:'lsid_12345678-1234-1234-1234-123456789abc'}]]);
 const db={doc:path=>({path})},snap=r=>({exists:docs.has(r.path),data:()=>docs.get(r.path)}),
  tx={getAll:async(...rs)=>rs.map(snap),get:async r=>snap(r)};
 const permit=await readPrincipalPermit(tx,db,{uidKey:'key'},'anchor',now);
 assert.equal(enrollmentPermit('controlled-test',permit,now),true);
 assert.equal(protectedDuringAcceptance('controlled-test',permit),true);
 docs.set('companyUidTestPermits/key',{enabled:true,purpose:'permanent-player',expiresAt:now+1000});
 docs.get('companyControlledAccounts/key').enabled=false;
 assert.equal(await readPrincipalPermit(tx,db,{uidKey:'key'},'anchor',now),null);
 docs.get('companyControlledAccounts/key').enabled=true;
 docs.get('firebaseIdentities/key').lovelySirenId='other';
 assert.equal(await readPrincipalPermit(tx,db,{uidKey:'key'},'anchor',now),null);
});
