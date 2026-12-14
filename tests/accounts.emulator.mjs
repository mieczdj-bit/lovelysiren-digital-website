import test from 'node:test';import assert from 'node:assert/strict';import {createRequire} from 'node:module';import {readFileSync} from 'node:fs';
import {initializeApp as initClient,deleteApp} from 'firebase/app';import {getAuth as clientAuth,connectAuthEmulator,signInWithEmailAndPassword,signInWithCustomToken,createUserWithEmailAndPassword,sendEmailVerification,applyActionCode,reload,sendPasswordResetEmail,confirmPasswordReset,signOut,GoogleAuthProvider,EmailAuthProvider,linkWithCredential,signInWithCredential} from 'firebase/auth';
import {pruneExpiredCapabilities} from '../functions/src/maintenance.js';
import {createIdentityResolver,createIdentityHandler} from '../functions/src/identity.js';import {createServiceAuthorizer} from '../functions/src/identity-service-auth.js';import {audience,caller,invoke} from './identity-fixtures.mjs';
import {hash,NAMESPACE,createAccountBackend} from '../functions/src/accounts.js';
if(process.env.FIREBASE_AUTH_EMULATOR_HOST!=='127.0.0.1:19099'||process.env.FIREBASE_DATABASE_EMULATOR_HOST!=='127.0.0.1:19000')throw Error('Refusing tests without both loopback emulator hosts');
const require=createRequire(new URL('../functions/package.json',import.meta.url));const {initializeApp}=require('firebase-admin/app');const {getAuth}=require('firebase-admin/auth');const {getDatabase}=require('firebase-admin/database');
const adminApp=initializeApp({projectId:'demo-road-trip-arcade',databaseURL:'https://demo-road-trip-arcade-default-rtdb.firebaseio.com'},'account-e2e');const adminAuth=getAuth(adminApp);const db=getDatabase(adminApp);const base='http://127.0.0.1:19501/demo-road-trip-arcade/us-central1/lovelysirenAccountsApi/';const origin=`http://127.0.0.1:${Number(process.env.ACCOUNT_EMULATOR_PREVIEW_PORT||18766)}`;const invitation='emulator-only-invitation-code-256-bit-fixture';const password='Emulator only passphrase 987!';
const config={serviceEnabled:true,mode:'controlled-test',registrationEnabled:true,googleEnrollmentEnabled:true,googleLinkingEnabled:true,allowedOrigins:[origin],policy:{approved:true,minimumAge:18,termsVersion:'emulator-terms-v1',privacyVersion:'emulator-privacy-v1',documents:{terms:{kind:'website-terms',status:'test-fixture',version:'emulator-terms-v1',effectiveDate:'2026-01-01',sha256:'a'.repeat(64),url:`${origin}/drafts/emulator-policy-fixture.html`},privacy:{kind:'website-privacy',status:'test-fixture',version:'emulator-privacy-v1',effectiveDate:'2026-01-01',sha256:'b'.repeat(64),url:`${origin}/drafts/emulator-policy-fixture.html`}}}};
const body=(email,overrides={})=>({method:'password',invitationCode:invitation,displayName:'Captain Test',birthDate:'1990-01-01',email,accepted:true,termsVersion:config.policy.termsVersion,privacyVersion:config.policy.privacyVersion,...overrides});
async function invite(email,extra={}){await db.ref(`${NAMESPACE}/testInvitations/${hash(email.toLowerCase())}`).set({enabled:true,codeHash:hash(invitation),expiresAt:Date.now()+3600000,...extra});}
async function api(path,data={},token){const res=await fetch(base+path,{method:'POST',headers:{Origin:origin,'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify(data)});return{status:res.status,body:await res.json()};}
function client(name){const app=initClient({apiKey:'emulator-test-key',appId:'emulator-test-app',projectId:'demo-road-trip-arcade'},name);const auth=clientAuth(app);connectAuthEmulator(auth,'http://127.0.0.1:19099',{disableWarnings:true});return{app,auth};}
async function action(email,type){const res=await fetch('http://127.0.0.1:19099/emulator/v1/projects/demo-road-trip-arcade/oobCodes');const codes=(await res.json()).oobCodes;return codes.filter(c=>c.email===email&&c.requestType===type).at(-1);}
await test('real Firebase emulators: controlled registration, ownership, verification, recovery and RTA compatibility',async t=>{
 await fetch('http://127.0.0.1:19099/emulator/v1/projects/demo-road-trip-arcade/accounts',{method:'DELETE'});
 await db.ref(NAMESPACE).remove();await db.ref(NAMESPACE+'/controls/config').set(config);
 await test('emulated beforeCreate blocking denies direct SDK and REST password signup before Auth records are created',async()=>{
  const raw=client('direct-signup-'+Date.now());
  await assert.rejects(createUserWithEmailAndPassword(raw.auth,'raw-direct-signup@example.test',password),error=>error.code==='auth/internal-error');
  await assert.rejects(adminAuth.getUserByEmail('raw-direct-signup@example.test'),error=>error.code==='auth/user-not-found');
  const rest=await fetch('http://127.0.0.1:19099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=emulator-test-key',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:'raw-rest-signup@example.test',password,returnSecureToken:true})});
  assert.equal(rest.ok,false);await assert.rejects(adminAuth.getUserByEmail('raw-rest-signup@example.test'),error=>error.code==='auth/user-not-found');
  await deleteApp(raw.app);
 });
 const sentinel={displayName:'Existing RTA Player',playerId:'Otter0042',createdAt:123};await db.ref('users/existing_rta_test_uid').set(sentinel);await db.ref('playerIds/otter0042').set('existing_rta_test_uid');await db.ref('playerIdClaims/existing_rta_test_uid').set('Otter0042');
 await adminAuth.createUser({uid:'existing_rta_test_uid',email:'rta-existing@example.test',password,emailVerified:true,displayName:'Existing RTA Player'}).catch(e=>{if(e.code!=='auth/uid-already-exists')throw e;});
 const a=client('emulator-a-'+Date.now());let grant,token,uid,id;
 await t.test('unauthorized, bad invitation, underage and stale policy requests create no ownership',async()=>{
  assert.equal((await api('registration/prepare',body('unauthorized@example.test'))).status,403);
  await invite('blocked@example.test');for(const overrides of [{invitationCode:'wrong-invitation-code-1234567890'},{birthDate:'2015-01-01'},{termsVersion:'unapproved'},{accepted:false}])assert.equal((await api('registration/prepare',body('blocked@example.test',overrides))).status,403);
  assert.equal((await db.ref(NAMESPACE+'/identityByUid').get()).exists(),false);
  const accidental=body('google-through-password-endpoint@example.test',{method:'google'});assert.equal((await api('registration/prepare',accidental)).body.error,'provider-disabled');assert.equal((await db.ref(NAMESPACE+'/registrationReservations/'+hash(accidental.email)).get()).exists(),false);
  await db.ref(NAMESPACE+'/controls/config/googleEnrollmentEnabled').set(false);const disabled=body('google-feature-off@example.test');delete disabled.method;assert.equal((await api('registration/google/prepare',disabled)).status,403);assert.equal((await db.ref(NAMESPACE+'/googleEnrollmentGrants').get()).exists(),false);await db.ref(NAMESPACE+'/controls/config/googleEnrollmentEnabled').set(true);
 });
 await t.test('allowed invitation provisions a real emulator Auth user, without storing DOB or password',async()=>{
  await invite('captain-a@example.test');const prepared=await api('registration/prepare',body('captain-a@example.test'));assert.equal(prepared.status,200);grant=prepared.body.registrationGrant;assert.equal(prepared.body.flow,'controlled-provisioning');
  const provision=await api('registration/provision',{registrationGrant:grant,password});assert.equal(provision.status,200);
  let userRecord=await adminAuth.getUserByEmail('captain-a@example.test');assert.equal((await db.ref(`${NAMESPACE}/authAccess/${userRecord.uid}`).get()).val().state,'provisioned');
  const login=await signInWithEmailAndPassword(a.auth,'captain-a@example.test',password);uid=login.user.uid;token=await login.user.getIdToken();
  const grants=JSON.stringify((await db.ref(NAMESPACE+'/registrationGrants').get()).val());assert.equal(grants.includes(password),false);assert.equal(grants.includes('1990-01-01'),false);
 });
 await t.test('simultaneous completion and retries allocate one immutable company ID',async()=>{
  const results=await Promise.all(Array.from({length:6},()=>api('registration/complete',{registrationGrant:grant},token)));assert.ok(results.every(r=>r.status===200),JSON.stringify(results));
  assert.equal((await db.ref(`${NAMESPACE}/authAccess/${uid}`).get()).val().state,'pendingVerification');
  const identity=(await db.ref(NAMESPACE+'/identityByUid/'+uid).get()).val();id=identity.lovelySirenId;assert.match(id,/^lsid_[0-9a-f-]{36}$/);assert.equal((await db.ref(NAMESPACE+'/uidByIdentity/'+id).get()).val(),uid);
  assert.equal((await api('registration/complete',{registrationGrant:grant},token)).status,200);assert.equal((await db.ref(NAMESPACE+'/identityByUid/'+uid).get()).val().lovelySirenId,id);
 });
 await t.test('unverified account denied; real Auth emulator verification action enables access',async()=>{
  assert.equal((await api('profile/read',{},token)).status,403);assert.equal((await api('verification/authorize',{},token)).status,200);assert.equal((await api('verification/authorize',{},token)).status,429);
  await sendEmailVerification(a.auth.currentUser,{url:origin+'/account/verify-email.html'});const code=await action('captain-a@example.test','VERIFY_EMAIL');assert.ok(code?.oobCode);await applyActionCode(a.auth,code.oobCode);await reload(a.auth.currentUser);token=await a.auth.currentUser.getIdToken(true);assert.equal(a.auth.currentUser.emailVerified,true);
  const reads=await Promise.all(Array.from({length:6},()=>api('profile/read',{},token)));assert.ok(reads.every(result=>result.status===200),JSON.stringify(reads));assert.equal(reads[0].body.profile.lovelySirenId,id);
 });
 await t.test('own-profile editing works, but supplied identity fields cannot change ownership',async()=>{
  assert.equal((await api('profile/update',{displayName:'New Captain',phone:'+12125550123'},token)).status,200);
  assert.equal((await api('profile/update',{displayName:'Other',phone:null,firebaseUid:'victim'},token)).status,400);
  const profile=await api('profile/read',{},token);assert.equal(profile.body.profile.displayName,'New Captain');assert.equal(profile.body.profile.phone,'+12125550123');assert.equal(profile.body.profile.lovelySirenId,id);
 });
 await t.test('duplicate registration cannot replace a password or allocate a second identity',async()=>{assert.equal((await api('registration/prepare',body('captain-a@example.test'))).status,403);assert.equal((await db.ref(NAMESPACE+'/identityByUid/'+uid).get()).val().lovelySirenId,id);});
 await t.test('wrong password, reset action, sign-out and signing in again use the real Auth emulator',async()=>{
  await signOut(a.auth);await assert.rejects(signInWithEmailAndPassword(a.auth,'captain-a@example.test','incorrect password'),e=>['auth/wrong-password','auth/invalid-credential'].includes(e.code));
  await sendPasswordResetEmail(a.auth,'captain-a@example.test');const code=await action('captain-a@example.test','PASSWORD_RESET');assert.ok(code?.oobCode);const updated='A new emulator passphrase 456!';await confirmPasswordReset(a.auth,code.oobCode,updated);await signInWithEmailAndPassword(a.auth,'captain-a@example.test',updated);token=await a.auth.currentUser.getIdToken(true);assert.equal((await api('profile/read',{},token)).body.profile.lovelySirenId,id);
 });
 await t.test('cross-account access and direct client writes are denied by backend and actual RTDB rules',async()=>{
  await adminAuth.createUser({uid:'unapproved_test_uid',email:'unapproved@example.test',password,emailVerified:true});const b=client('emulator-b-'+Date.now());await assert.rejects(signInWithEmailAndPassword(b.auth,'unapproved@example.test',password),error=>error.code==='auth/internal-error');await signInWithCustomToken(b.auth,await adminAuth.createCustomToken('unapproved_test_uid'));const bt=await b.auth.currentUser.getIdToken();assert.equal((await api('profile/read',{},bt)).status,403);assert.equal((await api('registration/complete',{registrationGrant:grant},bt)).status,403);assert.equal((await api('profile/read',{uid},token)).status,400);
  for(const method of ['GET','PUT']){const res=await fetch(`http://127.0.0.1:19000/${NAMESPACE}/identityByUid/${uid}.json?ns=demo-road-trip-arcade-default-rtdb&auth=${bt}`,{method,...(method==='PUT'?{body:JSON.stringify({lovelySirenId:'stolen'})}:{})});assert.equal(res.status,401);}
  await deleteApp(b.app);
 });
 await t.test('disabled provider linking fails closed; RTA existing records stay byte-for-byte intact',async()=>{
  await db.ref(NAMESPACE+'/controls/config/googleLinkingEnabled').set(false);assert.equal((await api('providers/google/prepare',{},token)).status,403);await db.ref(NAMESPACE+'/controls/config/googleLinkingEnabled').set(true);
  assert.deepEqual((await db.ref('users/existing_rta_test_uid').get()).val(),sentinel);assert.equal((await db.ref('playerIds/otter0042').get()).val(),'existing_rta_test_uid');assert.equal((await db.ref('playerIdClaims/existing_rta_test_uid').get()).val(),'Otter0042');
 });
 await t.test('identity collision and interrupted reservation recover without a second ID',async()=>{
  const backend=createAccountBackend({db,auth:adminAuth});await db.ref(NAMESPACE+'/identityClaims/recover_test_uid').set({lovelySirenId:'lsid_recovered',createdAt:123});await db.ref(NAMESPACE+'/uidByIdentity/lsid_recovered').set('recover_test_uid');
  await invite('recover@example.test',{existingUid:'recover_test_uid'});await adminAuth.createUser({uid:'recover_test_uid',email:'recover@example.test',password,emailVerified:true});const g=await api('registration/prepare',body('recover@example.test'));assert.equal(g.status,200);const c=client('recover-'+Date.now());await signInWithEmailAndPassword(c.auth,'recover@example.test',password);const ct=await c.auth.currentUser.getIdToken();assert.equal((await api('registration/complete',{registrationGrant:g.body.registrationGrant},ct)).status,200);assert.equal((await db.ref(NAMESPACE+'/identityByUid/recover_test_uid').get()).val().lovelySirenId,'lsid_recovered');await deleteApp(c.app);
 });
 await t.test('real Auth emulator Google linking preserves UID; duplicate provider is rejected',async()=>{
  const linkGrant=await api('providers/google/prepare',{},token);assert.equal(linkGrant.status,200);
  const credential=GoogleAuthProvider.credential(JSON.stringify({sub:'emulator-google-owner-a',email:'google-a@example.test',email_verified:true}));
  await linkWithCredential(a.auth.currentUser,credential);token=await a.auth.currentUser.getIdToken(true);assert.equal((await api('providers/google/complete',{linkGrant:linkGrant.body.linkGrant},token)).status,200);assert.equal((await api('profile/read',{},token)).body.profile.lovelySirenId,id);
  await invite('unapproved@example.test',{existingUid:'unapproved_test_uid'});const setup=await api('registration/prepare',body('unapproved@example.test'));const b=client('link-conflict-'+Date.now());await signInWithEmailAndPassword(b.auth,'unapproved@example.test',password);let bt=await b.auth.currentUser.getIdToken();assert.equal((await api('registration/complete',{registrationGrant:setup.body.registrationGrant},bt)).status,200);const bId=(await api('profile/read',{},bt)).body.profile.lovelySirenId;
  const bg=await api('providers/google/prepare',{},bt);assert.equal(bg.status,200);await assert.rejects(linkWithCredential(b.auth.currentUser,credential),e=>e.code==='auth/credential-already-in-use');bt=await b.auth.currentUser.getIdToken(true);assert.equal((await api('providers/google/complete',{linkGrant:bg.body.linkGrant},bt)).status,403);assert.equal((await api('profile/read',{},bt)).body.profile.lovelySirenId,bId);assert.notEqual(bId,id);await deleteApp(b.app);
 });
 await t.test('forced ID collision retries without taking ownership of another UID',async()=>{
  await adminAuth.createUser({uid:'collision_test_uid',email:'collision@example.test',password,emailVerified:true});await invite('collision@example.test',{existingUid:'collision_test_uid'});const g=await api('registration/prepare',body('collision@example.test'));const c=client('collision-'+Date.now());await signInWithEmailAndPassword(c.auth,'collision@example.test',password);const ct=await c.auth.currentUser.getIdToken();const decoded=await adminAuth.verifyIdToken(ct,true);
  await db.ref(NAMESPACE+'/uidByIdentity/lsid_collision_fixed').set('different_uid');let first=true;const backend=createAccountBackend({db,auth:adminAuth,uuid:()=>{if(first){first=false;return 'collision_fixed';}return 'recovered_'+Date.now();}});await backend.complete({registrationGrant:g.body.registrationGrant},decoded);
  assert.equal((await db.ref(NAMESPACE+'/uidByIdentity/lsid_collision_fixed').get()).val(),'different_uid');assert.notEqual((await db.ref(NAMESPACE+'/identityByUid/collision_test_uid').get()).val().lovelySirenId,'lsid_collision_fixed');await deleteApp(c.app);
 });
 await t.test('credential-create response failure recovers the same UID without resetting its password',async()=>{
  await invite('retry@example.test');const g=await api('registration/prepare',body('retry@example.test'));const flakyAuth={createUser:async options=>{await adminAuth.createUser(options);throw Object.assign(new Error('Emulator injected transport failure'),{code:'test/transport-failure'});},getUser:uid=>adminAuth.getUser(uid)};
  const backend=createAccountBackend({db,auth:flakyAuth});await assert.rejects(backend.provision({registrationGrant:g.body.registrationGrant,password},{ip:'retry-case'}));assert.equal((await api('registration/provision',{registrationGrant:g.body.registrationGrant,password})).status,200);const c=client('retry-'+Date.now());await signInWithEmailAndPassword(c.auth,'retry@example.test',password);const ct=await c.auth.currentUser.getIdToken();assert.equal((await api('registration/complete',{registrationGrant:g.body.registrationGrant},ct)).status,200);await deleteApp(c.app);
 });
 await t.test('expired capabilities are pruned without deleting profiles, identities or existing RTA data',async()=>{
  await db.ref(NAMESPACE+'/registrationGrants/expired_test').set({expiresAt:Date.now()-1000,state:'prepared'});await db.ref(NAMESPACE+'/googleEnrollmentGrants/expired_test').set({expiresAt:Date.now()-1000,state:'prepared'});await db.ref(NAMESPACE+'/googleEnrollmentReservations/expired_test').set({expiresAt:Date.now()-1000});await db.ref(NAMESPACE+'/throttles/expired_test').set({expiresAt:Date.now()-1000,count:1});
  const dry=await pruneExpiredCapabilities(db);assert.ok(dry.counts.registrationGrants>=1);assert.ok(dry.counts.googleEnrollmentGrants>=1);assert.ok(dry.counts.googleEnrollmentReservations>=1);assert.ok((await db.ref(NAMESPACE+'/registrationGrants/expired_test').get()).exists());await pruneExpiredCapabilities(db,{dryRun:false});for(const group of ['registrationGrants','googleEnrollmentGrants','googleEnrollmentReservations'])assert.equal((await db.ref(`${NAMESPACE}/${group}/expired_test`).get()).exists(),false);assert.equal((await db.ref(NAMESPACE+'/identityByUid/'+uid).get()).val().lovelySirenId,id);assert.deepEqual((await db.ref('users/existing_rta_test_uid').get()).val(),sentinel);
 });
 await t.test('backend kill switch and disallowed origins fail closed',async()=>{
  const denied=await fetch(base+'profile/read',{method:'POST',headers:{Origin:'https://unapproved.invalid','Content-Type':'application/json',Authorization:'Bearer '+token},body:'{}'});assert.equal(denied.status,403);
  await db.ref(NAMESPACE+'/controls/config/serviceEnabled').set(false);assert.equal((await api('profile/read',{},token)).status,503);await db.ref(NAMESPACE+'/controls/config/serviceEnabled').set(true);
 });
 await t.test('explicitly invited existing RTA user reconciles without changing the friendly Player ID or profile',async()=>{
  await invite('rta-existing@example.test',{existingUid:'existing_rta_test_uid'});const g=await api('registration/prepare',body('rta-existing@example.test'));assert.equal(g.status,200);assert.equal(g.body.flow,'sign-in-existing');assert.equal((await api('registration/provision',{registrationGrant:g.body.registrationGrant,password})).status,403);
  const c=client('existing-rta-'+Date.now());await signInWithEmailAndPassword(c.auth,'rta-existing@example.test',password);const ct=await c.auth.currentUser.getIdToken();assert.equal((await api('registration/complete',{registrationGrant:g.body.registrationGrant},ct)).status,200);const profile=await api('profile/read',{},ct);assert.equal(profile.status,200);assert.match(profile.body.profile.lovelySirenId,/^lsid_/);assert.deepEqual((await db.ref('users/existing_rta_test_uid').get()).val(),sentinel);assert.equal((await db.ref('playerIds/otter0042').get()).val(),'existing_rta_test_uid');await deleteApp(c.app);
 });
 await t.test('existing RTA Google UID explicitly enrolls once and resolves to the same canonical company ID',async t=>{
  const email='rta-google-existing@example.test',c=client('google-enroll-'+Date.now()),credential=GoogleAuthProvider.credential(JSON.stringify({sub:'emulator-rta-google-subject-013',email,email_verified:true}));
  const signed=await signInWithCredential(c.auth,credential),googleUid=signed.user.uid,googleToken=await signed.user.getIdToken(true);
  let otherClient,otherUid;t.after(async()=>{const updates={};for(const path of [NAMESPACE+'/googleEnrollmentReservations/'+googleUid,'users/'+googleUid,'playerIds/roadfriend013','purchases/pass013_rta_sentinel'])updates[path]=null;await db.ref().update(updates);for(const group of ['profiles','identityByUid','identityClaims','uidByIdentity'])await db.ref(NAMESPACE+'/'+group+'/'+googleUid).remove();await db.ref(NAMESPACE+'/googleEnrollmentGrants').remove();await adminAuth.deleteUser(googleUid).catch(()=>{});if(otherUid)await adminAuth.deleteUser(otherUid).catch(()=>{});await deleteApp(c.app);if(otherClient)await deleteApp(otherClient.app);});
  const rtaUser={displayName:'RTA Google Player 013',playerId:'RoadFriend013',marker:'keep-game-data'};await db.ref('users/'+googleUid).set(rtaUser);await db.ref('playerIds/roadfriend013').set(googleUid);await db.ref('purchases/pass013_rta_sentinel').set({ownerUid:googleUid,baseOwned:true,marker:'preserve-purchase'});
  await invite(email,{existingUid:googleUid});const values=body(email);delete values.method;
  const prepared=await api('registration/google/prepare',values);assert.equal(prepared.status,200);
  assert.equal((await api('registration/google/prepare',values)).status,409,'a live per-UID enrollment reservation prevents parallel grant creation');
  assert.equal((await db.ref(NAMESPACE+'/identityByUid/'+googleUid).get()).exists(),false);
  const registrationGrant=prepared.body.registrationGrant;assert.equal(prepared.body.flow,'existing-google-account');
  const decoded=await adminAuth.verifyIdToken(googleToken,true);assert.equal(decoded.uid,googleUid);assert.equal(decoded.firebase.sign_in_provider,'google.com');
  otherClient=client('google-enroll-mismatch-'+Date.now());const other=await signInWithCredential(otherClient.auth,GoogleAuthProvider.credential(JSON.stringify({sub:'emulator-other-google-subject-013',email:'other-google-013@example.test',email_verified:true})));otherUid=other.user.uid;assert.equal((await api('registration/google/complete',{registrationGrant},await other.user.getIdToken(true))).status,403);assert.equal((await db.ref(NAMESPACE+'/identityByUid/'+otherUid).get()).exists(),false);
  const simultaneous=await Promise.all(Array.from({length:6},()=>api('registration/google/complete',{registrationGrant},googleToken)));assert.ok(simultaneous.some(result=>result.status===200));assert.ok(simultaneous.every(result=>[200,409].includes(result.status)),JSON.stringify(simultaneous));
  const profile=(await db.ref(NAMESPACE+'/profiles/'+googleUid).get()).val(),canonical=(await db.ref(NAMESPACE+'/identityByUid/'+googleUid).get()).val().lovelySirenId;
  assert.equal(profile.firebaseUid,googleUid);assert.equal(profile.lovelySirenId,canonical);assert.equal(profile.state,'active');assert.equal(profile.policyAcceptance.termsVersion,config.policy.termsVersion);
  const repeated=await api('registration/google/complete',{registrationGrant},googleToken);assert.equal(repeated.status,200);assert.equal(repeated.body.lovelySirenId,canonical);
  const resolverConfig={...config,identityResolutionEnabled:true};await db.ref(NAMESPACE+'/controls/config').set(resolverConfig);
  const issuedAt=Math.floor(Date.now()/1000),serviceClaims={iss:'https://accounts.google.com',sub:caller.subject,email:caller.email,email_verified:true,aud:audience,iat:issuedAt,exp:issuedAt+300};
  const resolver=createIdentityResolver({db,auth:adminAuth,projectId:'demo-road-trip-arcade'}),handler=createIdentityHandler({resolve:resolver,authorizeService:createServiceAuthorizer({audience,callers:[caller],verify:async token=>token==='test-only-rta-service-token'?serviceClaims:null}),enabled:()=>true});
  const resolved=await invoke(handler,{version:1,requestId:'rta_google_013',product:'rta',endUserIdToken:googleToken},{Authorization:'Bearer test-only-rta-service-token'});assert.equal(resolved.code,200);assert.equal(resolved.body.lovelySirenId,canonical);assert.equal(resolved.body.firebaseUid,googleUid);
  assert.deepEqual((await db.ref('users/'+googleUid).get()).val(),rtaUser);assert.equal((await db.ref('playerIds/roadfriend013').get()).val(),googleUid);assert.deepEqual((await db.ref('purchases/pass013_rta_sentinel').get()).val(),{ownerUid:googleUid,baseOwned:true,marker:'preserve-purchase'});
  assert.equal((await db.ref(NAMESPACE+'/identityByUid').get()).val()[googleUid].lovelySirenId,canonical);
  await db.ref(NAMESPACE+'/controls/config').set(config);
 });
 await t.test('an un-enrolled RTA Google user cannot gain password sign-in by linking a password provider',async t=>{
  const email='un-enrolled-link@example.test',c=client('un-enrolled-link-'+Date.now()),google=GoogleAuthProvider.credential(JSON.stringify({sub:'unenrolled-link-subject-019',email,email_verified:true}));
  const session=await signInWithCredential(c.auth,google),uid=session.user.uid;t.after(async()=>{await adminAuth.deleteUser(uid).catch(()=>{});await deleteApp(c.app);});
  try{await linkWithCredential(session.user,EmailAuthProvider.credential(email,'Unapproved linked passphrase 019!'));}catch(error){assert.ok(['auth/internal-error','auth/email-already-in-use'].includes(error.code));}
  const linked=(await adminAuth.getUser(uid)).providerData.some(provider=>provider.providerId==='password');
  await signOut(c.auth);
  const passwordSignIn=await signInWithEmailAndPassword(c.auth,email,'Unapproved linked passphrase 019!').then(()=>({ok:true}),error=>({ok:false,error}));assert.equal(passwordSignIn.ok,false);if(linked)assert.equal(passwordSignIn.error.code,'auth/internal-error');
  const googleAgain=await signInWithCredential(c.auth,google);assert.equal(googleAgain.user.uid,uid);
  assert.equal((await db.ref(NAMESPACE+'/identityByUid/'+uid).get()).exists(),false);
 });
 await t.test('failure after canonical allocation recovers without allocating a different ID',async()=>{
  await adminAuth.createUser({uid:'profile_retry_uid',email:'profile-retry@example.test',password,emailVerified:true});await invite('profile-retry@example.test',{existingUid:'profile_retry_uid'});const g=await api('registration/prepare',body('profile-retry@example.test'));const c=client('profile-retry-'+Date.now());await signInWithEmailAndPassword(c.auth,'profile-retry@example.test',password);const ct=await c.auth.currentUser.getIdToken();const decoded=await adminAuth.verifyIdToken(ct,true);
  let inject=true;const flakyDb={app:db.app,ref(path){const reference=db.ref(path);if(path!==NAMESPACE)return reference;return new Proxy(reference,{get(target,key){if(key==='transaction')return async(...args)=>{if(inject){inject=false;throw Error('Injected profile transaction interruption');}return target.transaction(...args);};const value=target[key];return typeof value==='function'?value.bind(target):value;}});}};
  const backend=createAccountBackend({db:flakyDb,auth:adminAuth});await assert.rejects(backend.complete({registrationGrant:g.body.registrationGrant},decoded));const firstId=(await db.ref(NAMESPACE+'/identityByUid/profile_retry_uid').get()).val().lovelySirenId;assert.equal((await api('registration/complete',{registrationGrant:g.body.registrationGrant},ct)).status,200);assert.equal((await db.ref(NAMESPACE+'/profiles/profile_retry_uid').get()).val().lovelySirenId,firstId);await deleteApp(c.app);
 });
 await t.test('age-only eligibility rejects unrelated fields and creates no permanent identity',async()=>{
  const before=(await db.ref(NAMESPACE+'/identityByUid').get()).val();
  assert.deepEqual((await api('registration/eligibility',{birthDate:'2020-01-01'})).body,{eligible:false});
  assert.deepEqual((await api('registration/eligibility',{birthDate:'1990-01-01'})).body,{eligible:true});
  assert.equal((await api('registration/eligibility',{birthDate:'1990-01-01',email:'not-collected@example.test'})).status,400);
  assert.deepEqual((await db.ref(NAMESPACE+'/identityByUid').get()).val(),before);
 });
 await t.test('draft policies block preparation and provision; version-aware renewal keeps identity and history',async()=>{
  await invite('policy-gate@example.test');const prepared=await api('registration/prepare',body('policy-gate@example.test'));assert.equal(prepared.status,200);
  await db.ref(NAMESPACE+'/controls/config/policy/documents/terms/status').set('review');
  assert.equal((await api('registration/prepare',body('policy-gate@example.test'))).status,503);
  assert.equal((await api('registration/provision',{registrationGrant:prepared.body.registrationGrant,password})).status,503);
  await db.ref(NAMESPACE+'/controls/config/policy').set({...config.policy,requiresReacceptance:true,termsVersion:'emulator-terms-v2',documents:{...config.policy.documents,terms:{...config.policy.documents.terms,version:'emulator-terms-v2'}}});
  assert.equal((await api('profile/read',{},token)).status,428);
  assert.equal((await api('profile/update',{displayName:'No change',phone:null},token)).status,428);
  const current=await api('policies/status',{},token);assert.equal(current.status,200);assert.equal(current.body.terms.version,'emulator-terms-v2');
  assert.equal((await api('policies/accept',{accepted:true,termsVersion:config.policy.termsVersion,privacyVersion:config.policy.privacyVersion},token)).status,403);
  assert.equal((await api('policies/accept',{accepted:false,termsVersion:'emulator-terms-v2',privacyVersion:config.policy.privacyVersion},token)).status,403);
  assert.equal((await api('policies/accept',{accepted:true,termsVersion:'emulator-terms-v2',privacyVersion:config.policy.privacyVersion},token)).status,200);
  assert.equal((await api('profile/read',{},token)).body.profile.lovelySirenId,id);
  const history=(await db.ref(NAMESPACE+'/policyHistory/'+uid).get()).val();assert.equal(Object.keys(history).length,2);assert.ok(Object.values(history).every(a=>typeof a.acceptedAt==='number'&&!a.rtaTermsVersion));
  await db.ref(NAMESPACE+'/controls/config/policy').set(config.policy);
 });

 await t.test('registration-only kill switch rejects outstanding grants before credential creation and completion',async()=>{
  await invite('kill004@example.test');const prepared=await api('registration/prepare',body('kill004@example.test'));assert.equal(prepared.status,200);
  await db.ref(NAMESPACE+'/controls/config/registrationEnabled').set(false);
  assert.equal((await api('registration/provision',{registrationGrant:prepared.body.registrationGrant,password})).status,403);
  assert.equal((await api('registration/complete',{registrationGrant:grant},token)).status,403);
  await assert.rejects(adminAuth.getUserByEmail('kill004@example.test'),e=>e.code==='auth/user-not-found');
  assert.equal((await api('profile/read',{},token)).status,200,'existing verified account remains usable');
  await db.ref(NAMESPACE+'/controls/config/registrationEnabled').set(true);
 });
 await t.test('expired registration/link/invitation capabilities deny use before physical cleanup',async()=>{
  await invite('expiry004@example.test');const prepared=await api('registration/prepare',body('expiry004@example.test'));assert.equal(prepared.status,200);
  const futureBackend=createAccountBackend({db,auth:adminAuth,clock:()=>Date.now()+16*60000});
  await assert.rejects(futureBackend.provision({registrationGrant:prepared.body.registrationGrant,password},{ip:'expiry004'}),e=>e.code==='not-authorized');
  assert.ok((await db.ref(NAMESPACE+'/registrationGrants/'+hash(prepared.body.registrationGrant)).get()).exists());
  await assert.rejects(adminAuth.getUserByEmail('expiry004@example.test'),e=>e.code==='auth/user-not-found');
  const checkedBackend=createAccountBackend({db,auth:adminAuth});for(const expiresAt of [null,String(Date.now()+3600000)]){await db.ref(NAMESPACE+'/registrationGrants/'+hash(prepared.body.registrationGrant)).update({expiresAt});await assert.rejects(checkedBackend.provision({registrationGrant:prepared.body.registrationGrant,password},{ip:'malformed-expiry004'}),e=>e.code==='not-authorized');}
  await invite('invalid-expiry004@example.test');await db.ref(NAMESPACE+'/testInvitations/'+hash('invalid-expiry004@example.test')+'/expiresAt').remove();await assert.rejects(checkedBackend.prepare(body('invalid-expiry004@example.test'),{ip:'malformed-expiry004'}),e=>e.code==='not-authorized');
  const link='expired-link-grant-004-long-enough-for-validation';await db.ref(NAMESPACE+'/linkGrants/'+hash(link)).set({uid,lovelySirenId:id,expiresAt:Date.now()-1000});
  assert.equal((await api('providers/google/complete',{linkGrant:link},token)).status,403);assert.ok((await db.ref(NAMESPACE+'/linkGrants/'+hash(link)).get()).exists());await db.ref(NAMESPACE+'/linkGrants/'+hash(link)+'/expiresAt').remove();assert.equal((await api('providers/google/complete',{linkGrant:link},token)).status,403);
  await invite('expired-invite004@example.test',{expiresAt:Date.now()-1000});assert.equal((await api('registration/prepare',body('expired-invite004@example.test'))).status,403);
 });
 await t.test('cleanup is bounded, dry-run safe and preserves permanent, policy, control and purchase records',async()=>{
  await pruneExpiredCapabilities(db,{dryRun:false});const now=Date.now();const permanent={identityByUid:(await db.ref(NAMESPACE+'/identityByUid').get()).val(),profiles:(await db.ref(NAMESPACE+'/profiles').get()).val(),policyHistory:(await db.ref(NAMESPACE+'/policyHistory').get()).val(),registrationReservations:(await db.ref(NAMESPACE+'/registrationReservations').get()).val(),controls:(await db.ref(NAMESPACE+'/controls').get()).val()};
  await db.ref('purchases/account004sentinel').set({owner:'synthetic-owner',baseOwned:true});await db.ref(NAMESPACE+'/throttles/a004_missing_expiry').set({count:1});await db.ref(NAMESPACE+'/throttles/a004_invalid_expiry').set({expiresAt:'invalid',count:1});
  for(const group of ['registrationGrants','googleEnrollmentGrants','googleEnrollmentReservations','linkGrants','throttles','testInvitations'])for(let n=0;n<3;n++)await db.ref(NAMESPACE+'/'+group+'/a004_bound_'+n).set({expiresAt:1,value:'synthetic'});
  const before=(await db.ref(NAMESPACE).get()).val();const dry=await pruneExpiredCapabilities(db,{now,limit:1});assert.deepEqual((await db.ref(NAMESPACE).get()).val(),before);assert.ok(Object.values(dry.counts).every(n=>n===1));
  const applied=await pruneExpiredCapabilities(db,{now,limit:1,dryRun:false});assert.ok(Object.values(applied.removed).every(n=>n===1));
  for(const group of Object.keys(applied.removed)){const left=await db.ref(NAMESPACE+'/'+group).get();let count=0;left.forEach(c=>{if(c.key.startsWith('a004_bound_'))count++;});assert.equal(count,2);}
  await pruneExpiredCapabilities(db,{now,dryRun:false});const repeated=await pruneExpiredCapabilities(db,{now,dryRun:false});assert.equal(Object.values(repeated.removed).reduce((a,b)=>a+b,0),0);assert.deepEqual((await db.ref(NAMESPACE+'/throttles/a004_missing_expiry').get()).val(),{count:1});assert.deepEqual((await db.ref(NAMESPACE+'/throttles/a004_invalid_expiry').get()).val(),{expiresAt:'invalid',count:1});
  for(const [path,value]of Object.entries(permanent))assert.deepEqual((await db.ref(NAMESPACE+'/'+path).get()).val(),value);
  assert.deepEqual((await db.ref('purchases/account004sentinel').get()).val(),{owner:'synthetic-owner',baseOwned:true});assert.deepEqual((await db.ref('users/existing_rta_test_uid').get()).val(),sentinel);
 });
 await t.test('cleanup partial failure is retriable without deleting a renewed invitation',async()=>{
  const now=Date.now();for(let n=0;n<3;n++)await db.ref(NAMESPACE+'/registrationGrants/a004_retry_'+n).set({expiresAt:1});
  let failOnce=true;const flaky={ref:path=>{const r=db.ref(path);if(path===NAMESPACE+'/registrationGrants/a004_retry_1')return new Proxy(r,{get(target,key){if(key==='transaction')return async(...args)=>{if(failOnce){failOnce=false;throw Error('Injected cleanup interruption');}return target.transaction(...args);};const v=target[key];return typeof v==='function'?v.bind(target):v;}});return r;}};
  await assert.rejects(pruneExpiredCapabilities(flaky,{now,dryRun:false}),/Injected cleanup/);
  assert.equal((await db.ref(NAMESPACE+'/registrationGrants/a004_retry_0').get()).exists(),false);assert.equal((await db.ref(NAMESPACE+'/registrationGrants/a004_retry_1').get()).exists(),true);
  await pruneExpiredCapabilities(flaky,{now,dryRun:false});for(let n=0;n<3;n++)assert.equal((await db.ref(NAMESPACE+'/registrationGrants/a004_retry_'+n).get()).exists(),false);
  await db.ref(NAMESPACE+'/testInvitations/a004_renewed').set({enabled:true,expiresAt:1});let injected=false;
  const wrap=query=>new Proxy(query,{get(target,key){if(key==='get')return async()=>{const snapshot=await target.get();if(!injected){injected=true;await db.ref(NAMESPACE+'/testInvitations/a004_renewed').update({expiresAt:now+3600000});}return snapshot;};const v=target[key];if(['orderByChild','startAt','endAt','limitToFirst'].includes(key))return(...args)=>wrap(v.apply(target,args));return typeof v==='function'?v.bind(target):v;}});
  const concurrent={ref:path=>path===NAMESPACE+'/testInvitations'?wrap(db.ref(path)):db.ref(path)};
  const result=await pruneExpiredCapabilities(concurrent,{now,dryRun:false});assert.equal(result.skipped.testInvitations,1);assert.equal((await db.ref(NAMESPACE+'/testInvitations/a004_renewed').get()).val().expiresAt,now+3600000);
 });
 await t.test('revoked and disabled credentials cannot read protected profiles',async()=>{
  await adminAuth.createUser({uid:'security004uid',email:'security004@example.test',password,emailVerified:true});await invite('security004@example.test',{existingUid:'security004uid'});
  const g=await api('registration/prepare',body('security004@example.test'));const c=client('security004-'+Date.now());await signInWithEmailAndPassword(c.auth,'security004@example.test',password);let ct=await c.auth.currentUser.getIdToken();assert.equal((await api('registration/complete',{registrationGrant:g.body.registrationGrant},ct)).status,200);const identity=(await api('profile/read',{},ct)).body.profile.lovelySirenId;
  await new Promise(resolve=>setTimeout(resolve,1100));await adminAuth.revokeRefreshTokens('security004uid');assert.equal((await api('profile/read',{},ct)).status,401);
  await signOut(c.auth);await signInWithEmailAndPassword(c.auth,'security004@example.test',password);ct=await c.auth.currentUser.getIdToken();assert.equal((await api('profile/read',{},ct)).body.profile.lovelySirenId,identity);
  await adminAuth.updateUser('security004uid',{disabled:true});assert.equal((await api('profile/read',{},ct)).status,401);await adminAuth.updateUser('security004uid',{disabled:false});await signOut(c.auth);await deleteApp(c.app);
 });
 await signOut(a.auth);await deleteApp(a.app);
});
await db.goOffline();
