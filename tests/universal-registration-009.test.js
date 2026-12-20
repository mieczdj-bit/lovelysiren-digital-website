import test from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {createPasswordRegistration} from '../functions/src/password-registration.js';
import {createCustomerRegistration} from '../functions/src/customer-registration.js';
import {createUniversalIdentity} from '../functions/src/universal-identity.js';
import {createAccountContext} from '../functions/src/company-context.js';
import {createCompanyLifecycle} from '../functions/src/company-lifecycle.js';
import {createProviderLinking} from '../functions/src/provider-linking.js';
import {createMembershipUpgrade} from '../functions/src/membership-upgrade.js';
import {identityHash,uidIdentityKey} from '../functions/src/company-principal.js';
import {rtaLaunchKey} from '../functions/src/rta-avatar-access.js';

process.env.FUNCTIONS_EMULATOR='true';
const projectId='lovelysirendigital-4efeb',now=Date.parse('2026-12-19T12:00:00Z');
const policy={approved:true,minimumAge:18,termsVersion:'v1',privacyVersion:'v2',documents:{
 terms:{kind:'website-terms',status:'test-fixture',version:'v1',effectiveDate:'2026-01-01',sha256:'a'.repeat(64),url:'https://example.test/terms'},
 privacy:{kind:'website-privacy',status:'test-fixture',version:'v2',effectiveDate:'2026-01-01',sha256:'b'.repeat(64),url:'https://example.test/privacy'}}};
function fixture(){
 const data=new Map([['accountControls/basicIdentity',{enabled:true,mode:'controlled-test',policy}]]);
 const ref=path=>({path,async get(){return snap(this);}});
 const snap=r=>({ref:r,exists:data.has(r.path),data:()=>structuredClone(data.get(r.path))});
 let queue=Promise.resolve();
 const query=(name,field,value,max)=>({query:true,name,field,value,max,
  limit(n){return query(name,field,value,n);}});
 const db={doc:ref,collection:name=>({doc:()=>ref(name+'/'+randomBytes(8).toString('hex')),
  where:(field,op,value)=>query(name,field,value)}),
  runTransaction(fn){const op=queue.then(async()=>{
   const writes=[];const read=r=>r.query?{docs:[...data.keys()].filter(k=>k.startsWith(r.name+'/')&&
    r.field.split('.').reduce((v,k)=>v?.[k],data.get(k))===r.value).slice(0,r.max||200).map(k=>snap(ref(k))),
    get size(){return this.docs.length;}}:snap(r);
   const tx={get:async r=>read(r),getAll:async(...rs)=>rs.map(snap),
    create:(r,v)=>writes.push(['create',r,v]),set:(r,v)=>writes.push(['set',r,v]),update:(r,v)=>writes.push(['update',r,v]),delete:r=>writes.push(['delete',r])};
   const result=await fn(tx);
   for(const [kind,r,v] of writes){
    if(kind==='create'&&data.has(r.path))throw Error('duplicate');
    if(kind==='update'&&!data.has(r.path))throw Error('missing');
    if(kind==='delete')data.delete(r.path);else data.set(r.path,kind==='update'?{...data.get(r.path),...v}:v);
   }return result;
  });queue=op.catch(()=>{});return op;}};
 const users=new Map();
 const auth={
  async createUser({uid,email,emailVerified}){if([...users.values()].some(u=>u.email===email))throw Error('duplicate');
   const u={uid,email,emailVerified,providerData:[{providerId:'password'}]};users.set(uid,u);return u;},
  async getUser(uid){return users.get(uid);},
  async deleteUser(uid){users.delete(uid);},
  async verifyIdToken(token){const [uid,provider]=token.split('|'),u=users.get(uid);
   return {uid,sub:uid,aud:projectId,iss:'https://securetoken.google.com/'+projectId,email:u.email,
    email_verified:u.emailVerified,auth_time:now/1000,firebase:{sign_in_provider:provider,
     identities:{'google.com':u.providerData.filter(p=>p.providerId==='google.com').map(p=>p.uid)}}};}
 };
 const opts={firestore:db,auth,projectId,clock:()=>now,enabled:()=>true};
 return {data,db,auth,users,opts,registration:createPasswordRegistration(opts),initialize:createUniversalIdentity(opts),
  context:createAccountContext(opts)};
}
const fields={email:'player@example.test',password:'a long test password',firstName:'Test',lastName:'Player',
 birthDate:'1990-01-01',accepted:true,termsVersion:'v1',privacyVersion:'v2'};
async function register(f,purpose='controlled-test'){
 const invitation=randomBytes(32).toString('base64url');
 f.data.set('registrationInvitations/'+identityHash(invitation),{enabled:true,state:'available',purpose,
  emailHash:identityHash(fields.email),expiresAt:now+3600000});
 await f.registration.register({...fields,invitation},'test-ip');
 const user=[...f.users.values()][0],token=user.uid+'|password';
 return {user,token,invitation};
}
test('password registration requires invitation, verification and consent; retries keep one UID',async()=>{
 const f=fixture(),{user,token,invitation}=await register(f);
 assert.equal((await f.registration.status(token)).state,'verification-pending');
 await assert.rejects(()=>f.initialize({},token),e=>e.code==='email-verification-required');
 await f.registration.status(token,true);
 await assert.rejects(()=>f.registration.status(token,true),e=>e.code==='rate-limited');
 await f.registration.register({...fields,invitation},'test-ip');assert.equal(f.users.size,1);
 assert.ok(!JSON.stringify([...f.data.values()]).includes(fields.password));
 user.emailVerified=true;
 const first=await f.initialize({},token),again=await f.initialize({},token);
 assert.equal(first.lovelySirenId,again.lovelySirenId);assert.equal(again.created,false);
 const record=f.data.get('lovelySirenIdentities/'+first.lovelySirenId);
 assert.match(record.displayName,/^Player_[0-9a-f]{8}$/);assert.ok(record.companyUsername);
 assert.equal([...f.data.keys()].filter(k=>k.startsWith('companyAvatarInventory/')).length,1);
});

test('reviewer invitation uses a separate bounded reusable access window',async()=>{
 const f=fixture(),invitation=randomBytes(32).toString('base64url');
 const path='registrationInvitations/'+identityHash(invitation),base={enabled:true,state:'available',purpose:'play-reviewer',
  emailHash:identityHash(fields.email),expiresAt:now+3600000};
 f.data.set(path,base);
 await assert.rejects(()=>f.registration.register({...fields,invitation},'ip'),e=>e.code==='registration-denied');
 f.data.set(path,{...base,permitExpiresAt:now+30*86400000,approvalReference:'reviewer-test-009c'});
 await f.registration.register({...fields,invitation},'ip');
 const user=[...f.users.values()][0],permit=f.data.get('companyUidTestPermits/'+uidIdentityKey(projectId,user.uid));
 assert.equal(permit.purpose,'play-reviewer');assert.equal(permit.expiresAt,now+30*86400000);
});

test('customer password preparation creates no Auth user and consumes consent after native verification',async()=>{
 const f=fixture(),invitation=randomBytes(32).toString('base64url');
 f.data.set('registrationInvitations/'+identityHash(invitation),{enabled:true,state:'available',purpose:'play-reviewer',
  emailHash:identityHash(fields.email),expiresAt:now+3600000,permitExpiresAt:now+86400000,approvalReference:'reviewer-test-009c'});
 const prepare=createCustomerRegistration({firestore:f.db,enabled:()=>true,clock:()=>now});
 const {password,...input}=fields;
 assert.deepEqual(await prepare({...input,invitation},'ip'),{state:'ready-for-signup'});
 assert.equal(f.users.size,0);
 const user=await f.auth.createUser({uid:'native-user',email:fields.email,emailVerified:false});
 await assert.rejects(()=>f.initialize({},user.uid+'|password'),e=>e.code==='email-verification-required');
 user.emailVerified=true;
 const result=await f.initialize({},user.uid+'|password');
 const durable=f.data.get('companyControlledAccounts/'+uidIdentityKey(projectId,user.uid));
 assert.equal(durable.lsid,result.lovelySirenId);assert.equal(durable.purpose,'play-reviewer');
 assert.equal(f.data.get('pendingCustomerRegistrations/'+identityHash(fields.email)).state,'consumed');
 assert.equal((await f.initialize({},user.uid+'|password')).created,false);
});

test('verified Google customer consumes only its approved email permit at initialization',async()=>{
 const f=fixture(),email='google@example.test',key='controlledEnrollmentEmails/'+identityHash(email);
 f.data.set(key,{enabled:true,state:'available',purpose:'permanent-player',expiresAt:now+3600000,approvalReference:'player-test-009c'});
 const user=await f.auth.createUser({uid:'google-user',email,emailVerified:true});
 user.providerData=[{providerId:'google.com',uid:'12345678901234567890'}];
 const token=user.uid+'|google.com';
 const result=await f.initialize({firstName:'Test',lastName:'Player',birthDate:'1990-01-01',accepted:true,termsVersion:'v1',privacyVersion:'v2'},token);
 assert.equal(f.data.get(key).state,'consumed');
 assert.equal(f.data.get('companyControlledAccounts/'+uidIdentityKey(projectId,user.uid)).lsid,result.lovelySirenId);
});

test('customer profile selects only owned avatars without changing identity',async()=>{
 const f=fixture(),{user,token}=await register(f,'permanent-player');user.emailVerified=true;
 const initial=await f.initialize({},token),lifecycle=createCompanyLifecycle({...f.opts,context:f.context});
 const profile=await lifecycle.readProfile({},token);
 assert.equal(profile.avatarIds.length,16);assert.equal(profile.avatars[0].image,'portrait-1.webp');
 assert.ok(!profile.avatarIds.includes('road-1'));
 await assert.rejects(()=>lifecycle.profile({selectedAvatarId:'road-1'},token),e=>e.code==='avatar-unavailable');
 const updated=await lifecycle.profile({selectedAvatarId:'cartoon-2'},token);
 assert.equal(updated.lovelySirenId,initial.lovelySirenId);
 assert.equal(updated.selectedAvatarId,'cartoon-2');
 const inv=f.data.get('companyAvatarInventory/'+initial.lovelySirenId);assert.ok(inv.owned['cartoon-2']);
 inv.owned['road-1']={kind:'game'};
 await assert.rejects(()=>lifecycle.profile({selectedAvatarId:'road-1'},token),e=>e.code==='avatar-unavailable');
 const key=rtaLaunchKey(initial.lovelySirenId),productKey=identityHash('rta:test-rta-user');
 f.data.set('companyProductOwners/'+key,{lsid:initial.lovelySirenId,productKey});
 f.data.set('companyProductLaunches/'+key,{lsid:initial.lovelySirenId,product:'rta',productKey,event:'installed-app-opened',platform:'android',firstOpenedAt:now});
 const refreshed=await lifecycle.readProfile({},token);assert.ok(refreshed.avatarIds.includes('road-1'));
 assert.equal((await lifecycle.profile({selectedAvatarId:'road-1'},token)).selectedAvatarId,'road-1');
});
test('password-first account links Google with recent proof and preserves identity',async()=>{
 const f=fixture(),{user,token}=await register(f);user.emailVerified=true;
 const first=await f.initialize({},token);
 const links=createProviderLinking({...f.opts,context:f.context});
 const {grant}=await links.prepare(token);
 user.providerData.push({providerId:'google.com',uid:'12345678901234567890'});
 const google=user.uid+'|google.com';
 await assert.rejects(()=>f.initialize({},google),e=>e.code==='identity-conflict');
 await links.complete({grant},google);
 assert.equal((await f.initialize({},google)).lovelySirenId,first.lovelySirenId);
 const m=createMembershipUpgrade(f.opts),upgrade=await m.prepare({accepted:true,termsVersion:'v1',privacyVersion:'v2'},token);
 assert.equal((await m.complete({grant:upgrade.grant},token)).lovelySirenId,first.lovelySirenId);
 await assert.rejects(()=>links.complete({grant},token),e=>e.code==='google-verification-required');
});
test('expired verification and protected permanent account deletion fail closed',async()=>{
 const f=fixture(),{user,token}=await register(f,'permanent-player');user.emailVerified=true;
 const result=await f.initialize({},token);
 const lifecycle=createCompanyLifecycle({...f.opts,context:f.context});
 await assert.rejects(()=>lifecycle.deleteAccount({confirm:true},token),e=>e.code==='controlled-player-protected');
 assert.equal(f.data.get('lovelySirenIdentities/'+result.lovelySirenId).state,'active');
 const pending=f.data.get('pendingCompanyRegistrations/'+uidIdentityKey(projectId,user.uid));
 pending.state='pendingVerification';pending.expiresAt=now-1;user.emailVerified=false;
 assert.equal((await f.registration.status(token)).state,'verification-expired');
});

test('permanent profile retains eligibility without retaining birth date',async()=>{
 const f=fixture(),{user,token}=await register(f);user.emailVerified=true;
 const {lovelySirenId}=await f.initialize({},token);
 assert.deepEqual(f.data.get('companyPrivateProfiles/'+lovelySirenId),{firstName:'Test',lastName:'Player'});
 assert.equal(f.data.get('lovelySirenIdentities/'+lovelySirenId).ageCategory,'adult');
 assert.equal('birthDate' in f.data.get('pendingCompanyRegistrations/'+uidIdentityKey(projectId,user.uid)),false);
});

test('disposable deletion fences, completes and preserves unrelated identities',async()=>{
 const f=fixture(),{user,token}=await register(f);user.emailVerified=true;
 const {lovelySirenId}=await f.initialize({},token);
 const lifecycle=createCompanyLifecycle({...f.opts,context:f.context});
 f.data.set('lovelySirenIdentities/other',{state:'active'});
 assert.equal((await lifecycle.readProfile({},token)).deletionAllowed,true);
 const op=await lifecycle.deleteAccount({confirm:true},token);
 assert.equal(f.data.get('lovelySirenIdentities/'+lovelySirenId).state,'closing');
 await assert.rejects(()=>lifecycle.resumeDeletion({operationId:op.operationId,secret:'x'.repeat(43)}),e=>e.code==='invalid-operation');
 let result;
 for(let i=0;i<30;i++){result=await lifecycle.resumeDeletion({operationId:op.operationId,secret:op.secret});if(result.state==='completed')break;}
 assert.equal(result.state,'completed');assert.equal(f.users.has(user.uid),false);
 assert.equal(f.data.get('lovelySirenIdentities/'+lovelySirenId).state,'deleted');
 assert.equal(f.data.has('companyPrivateProfiles/'+lovelySirenId),false);
 assert.equal(f.data.get('lovelySirenIdentities/other').state,'active');
 assert.equal((await lifecycle.resumeDeletion({operationId:op.operationId,secret:op.secret})).state,'completed');
});

test('administrator protection is checked before fencing and again before Auth deletion',async()=>{
 const f=fixture(),{user,token}=await register(f);user.emailVerified=true;
 const {lovelySirenId}=await f.initialize({},token),lifecycle=createCompanyLifecycle({...f.opts,context:f.context});
 f.data.set('adminPermissions/'+user.uid,{enabled:true});
 assert.equal((await lifecycle.readProfile({},token)).deletionAllowed,false);
 await assert.rejects(()=>lifecycle.deleteAccount({confirm:true},token),e=>e.code==='controlled-player-protected');
 f.data.delete('adminPermissions/'+user.uid);
 const op=await lifecycle.deleteAccount({confirm:true},token);
 f.data.set('adminPermissions/'+user.uid,{enabled:true});
 await assert.rejects(()=>lifecycle.resumeDeletion({operationId:op.operationId,secret:op.secret}),e=>e.code==='controlled-player-protected');
 assert.equal(f.users.has(user.uid),true);
 assert.equal(f.data.get('lovelySirenIdentities/'+lovelySirenId).state,'closing');
});

test('disposable customer invitation creates a temporary permit and permits complete deletion',async()=>{
 const f=fixture(),invitation=randomBytes(32).toString('base64url');
 f.data.set('registrationInvitations/'+identityHash(invitation),{enabled:true,state:'available',purpose:'disposable-acceptance',
  emailHash:identityHash(fields.email),expiresAt:now+3600000,permitExpiresAt:now+7200000,approvalReference:'disposable-test-011'});
 const prepare=createCustomerRegistration({firestore:f.db,enabled:()=>true,clock:()=>now});
 const {password,...input}=fields;
 await prepare({...input,invitation},'ip');
 const user=await f.auth.createUser({uid:'disposable-user',email:fields.email,emailVerified:true}),token=user.uid+'|password';
 const {lovelySirenId}=await f.initialize({},token);
 assert.equal(f.data.has('companyControlledAccounts/'+uidIdentityKey(projectId,user.uid)),false);
 assert.equal(f.data.get('companyUidTestPermits/'+uidIdentityKey(projectId,user.uid)).purpose,'disposable-acceptance');
 const lifecycle=createCompanyLifecycle({...f.opts,context:f.context});
 const op=await lifecycle.deleteAccount({confirm:true},token);let result;
 for(let i=0;i<30;i++){result=await lifecycle.resumeDeletion({operationId:op.operationId,secret:op.secret});if(result.state==='completed')break;}
 assert.equal(result.state,'completed');assert.equal(f.data.get('lovelySirenIdentities/'+lovelySirenId).state,'deleted');
});
test('invalid fields, unapproved invitations and wrong-project tokens are rejected',async()=>{
 const f=fixture(),invitation=randomBytes(32).toString('base64url');
 await assert.rejects(()=>f.registration.register({...fields,invitation,firstName:'<script>'},'ip'));
 await assert.rejects(()=>f.registration.register({...fields,invitation},'ip'),e=>e.code==='registration-denied');
 const {user,token}=await register(f);user.emailVerified=true;
 f.auth.verifyIdToken=async()=>({uid:user.uid,sub:user.uid,aud:'road-trip-arcade',email:user.email});
 await assert.rejects(()=>f.initialize({},token),e=>e.code==='not-authorized');
});

test('Google-first initialization is idempotent and conflicting Google bindings never transfer ownership',async()=>{
 const f=fixture(),{user,token}=await register(f);user.emailVerified=true;
 const original=await f.initialize({},token);
 const links=createProviderLinking({...f.opts,context:f.context});
 const {grant}=await links.prepare(token);
 const subject='12345678901234567890',key=identityHash('google.com:'+subject);
 f.data.set('googleSubjects/'+key,{firebaseUid:'other-uid',lovelySirenId:'other-id',state:'active'});
 user.providerData.push({providerId:'google.com',uid:subject});
 await assert.rejects(()=>links.complete({grant},user.uid+'|google.com'),e=>e.code==='identity-conflict');
 assert.equal(f.data.get('googleSubjects/'+key).firebaseUid,'other-uid');
 assert.equal(f.data.get('lovelySirenIdentities/'+original.lovelySirenId).firebaseUid,user.uid);
 const g=fixture(),uid='google-user';
 g.users.set(uid,{uid,email:'google@example.test',emailVerified:true,providerData:[{providerId:'google.com',uid:subject}]});
 g.data.set('basicIdentityTestSubjects/'+key,{enabled:true,expiresAt:now+3600000});
 const fields={firstName:'Google',lastName:'Player',birthDate:'1990-01-01',accepted:true,termsVersion:'v1',privacyVersion:'v2'};
 const first=await g.initialize(fields,uid+'|google.com'),again=await g.initialize(fields,uid+'|google.com');
 assert.equal(first.lovelySirenId,again.lovelySirenId);
 assert.equal(again.created,false);
});
