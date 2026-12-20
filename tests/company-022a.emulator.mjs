import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createHash,randomUUID} from 'node:crypto';
import {createGoogleBasicIdentity} from '../functions/src/google-basic-identity.js';
import {createAccountContext} from '../functions/src/company-context.js';
import {createCompanyLifecycle} from '../functions/src/company-lifecycle.js';
import {createCompanyFeatures} from '../functions/src/company-features.js';
import {createProductLinking} from '../functions/src/product-linking.js';
const require=createRequire(new URL('../functions/package.json',import.meta.url));
const {initializeApp,deleteApp}=require('firebase-admin/app'),{getFirestore}=require('firebase-admin/firestore');
if(process.env.FIRESTORE_EMULATOR_HOST!=='127.0.0.1:18080')throw Error('Isolated emulator required');
process.env.FUNCTIONS_EMULATOR='true';
const projectId='demo-lovelysiren-company',app=initializeApp({projectId},'022a-'+randomUUID()),db=getFirestore(app);
const hash=s=>createHash('sha256').update(s).digest('hex'),now=Date.now();
const policy={approved:true,minimumAge:18,termsVersion:'v1',privacyVersion:'v2',documents:{
 terms:{kind:'website-terms',status:'test-fixture',version:'v1',effectiveDate:'2026-01-01',sha256:'a'.repeat(64),url:'https://example.test/terms'},
 privacy:{kind:'website-privacy',status:'test-fixture',version:'v2',effectiveDate:'2026-01-01',sha256:'b'.repeat(64),url:'https://example.test/privacy'}}};
const users={};for(const [uid,sub] of [['user1','12345678901234567890'],['user2','22345678901234567890']])users[uid]={uid,sub:uid,aud:projectId,iss:'https://securetoken.google.com/'+projectId,email:uid+'@example.test',email_verified:true,auth_time:Math.floor(now/1000),firebase:{sign_in_provider:'google.com',identities:{'google.com':[sub]}}};
const deleted=new Set();const auth={verifyIdToken:async(uid,revoked)=>{assert.equal(revoked,true);if(deleted.has(uid)||!users[uid])throw Error();return users[uid];},getUser:async uid=>({uid,email:users[uid].email,emailVerified:true,providerData:[{providerId:'google.com',uid:users[uid].firebase.identities['google.com'][0]}]}),deleteUser:async uid=>{if(deleted.has(uid))throw Object.assign(Error(),{code:'auth/user-not-found'});deleted.add(uid);}};
const opts={firestore:db,auth,projectId,enabled:()=>true};
try{
 await db.doc('accountControls/basicIdentity').set({enabled:true,mode:'controlled-test',policy});
 await db.doc('accountControls/features').set({enabled:true,mode:'controlled-test',products:['rta'],standardAvatars:['test-standard'],premiumAvatars:{'test-premium':10},stats:{rta:{hunt:['boards']}},achievements:{'company.website-visit':{points:20},'rta.first-hunt':{gameId:'hunt',points:5}}});
 await db.doc('accountControls/productLinks').set({enabled:true,mode:'controlled-test',products:['rta']});
 for(const u of Object.values(users))await db.doc('basicIdentityTestSubjects/'+hash('google.com:'+u.firebase.identities['google.com'][0])).set({enabled:true,expiresAt:now+600000});
 const basic=createGoogleBasicIdentity(opts),input={firstName:'Local',lastName:'Tester',birthDate:'1990-01-01',accepted:true,termsVersion:'v1',privacyVersion:'v2'};
 const one=await basic(input,'user1'),two=await basic(input,'user2');
 const context=createAccountContext(opts),lifecycle=createCompanyLifecycle({...opts,context});
 // Simulate a completed membership upgrade for the product integration fixture.
 const uidKey=hash(projectId+':user1');await db.runTransaction(async tx=>{tx.update(db.doc('lovelySirenIdentities/'+one.lovelySirenId),{membership:'full'});tx.update(db.doc('firebaseIdentities/'+uidKey),{membership:'full'});});
 const authorizeService=async token=>{if(token!=='trusted')throw Error('denied');return {product:'rta'};};
 const features=createCompanyFeatures({firestore:db,context,authorizeService,enabled:()=>true});
 const links=createProductLinking({firestore:db,context,authorizeService,enabled:()=>true});
 await assert.rejects(features.redeemAvatar({avatarId:'test-premium',requestId:'req1'},'user1'),e=>e.code==='redemption-disabled');
 await assert.rejects(features.ingest({lovelySirenId:one.lovelySirenId,eventId:'e1',gameId:'hunt',kind:'achievement',achievementId:'fake'},'trusted'));
 const visits=await Promise.all(Array.from({length:4},()=>features.websiteVisit('user1')));assert.equal(visits.filter(x=>!x.duplicate).length,1);
 await features.claimStandard({avatarId:'cartoon-2'},'user1');await features.selectAvatar({avatarId:'cartoon-2'},'user1');
 await Promise.all(Array.from({length:3},()=>assert.rejects(features.redeemAvatar({avatarId:'test-premium',requestId:'redeem1'},'user1'),e=>e.code==='redemption-disabled')));
 assert.equal((await db.doc('companyRewards/'+one.lovelySirenId).get()).data().available,visits.find(x=>!x.duplicate).points??15);
 await assert.rejects(features.selectAvatar({avatarId:'test-premium'},'user2'),e=>e.code==='avatar-not-owned');
 const challenge=await links.challenge({product:'rta'},'user1');await links.complete({challenge:challenge.challenge,productUid:'rta-user1'},'trusted');
 const other=await links.challenge({product:'rta'},'user2');await assert.rejects(links.complete({challenge:other.challenge,productUid:'rta-user1'},'trusted'),e=>e.code==='ownership-conflict');
 const event={lovelySirenId:one.lovelySirenId,eventId:'offline-1',gameId:'hunt',kind:'stat',stat:'boards',value:3};
 const synced=await Promise.all(Array.from({length:4},()=>features.ingest(event,'trusted')));assert.equal(synced.filter(x=>!x.duplicate).length,1);
 await assert.rejects(features.ingest({...event,value:4},'trusted'),e=>e.code==='event-conflict');
 await features.ingest({...event,eventId:'award1',kind:'achievement',achievementId:'first-hunt',stat:undefined,value:undefined},'trusted');
 await lifecycle.profile({displayName:'Test Player'},'user1');assert.equal((await lifecycle.readProfile({},'user2')).lovelySirenId,two.lovelySirenId);
 const control=await db.doc('accountControls/basicIdentity').get();await db.doc('accountControls/basicIdentity').update({policy:{...policy,privacyVersion:'v3',documents:{...policy.documents,privacy:{...policy.documents.privacy,version:'v3',sha256:'c'.repeat(64)}}}});
 await assert.rejects(lifecycle.readProfile({},'user1'),e=>e.code==='consent-required');
 await lifecycle.acceptPolicies({accepted:true,termsVersion:'v1',privacyVersion:'v3'},'user1');
 const op=await lifecycle.deleteAccount({confirm:true},'user1');assert.equal(op.state,'fenced');
 await assert.rejects(features.websiteVisit('user1'),e=>['account-unavailable','identity-conflict'].includes(e.code));
 await assert.rejects(lifecycle.resumeDeletion({operationId:op.operationId,secret:'x'.repeat(43)}),e=>e.code==='invalid-operation');
 let deletion;for(let i=0;i<20;i++){deletion=await lifecycle.resumeDeletion({operationId:op.operationId,secret:op.secret});if(deletion.state==='completed')break;}
 assert.equal(deletion.state,'completed');
 assert.equal((await lifecycle.resumeDeletion({operationId:op.operationId,secret:op.secret})).state,'completed');
 assert.equal((await db.doc('companyRewards/'+one.lovelySirenId).get()).exists,false);
 assert.equal((await db.doc('lovelySirenIdentities/'+one.lovelySirenId).get()).data().state,'deleted');
 assert.equal((await db.doc('lovelySirenIdentities/'+two.lovelySirenId).get()).data().state,'active');
 console.log('PASS: Firestore isolation, concurrency, offline deduplication, rewards, avatars, policy, linking and fenced deletion');
}finally{await db.terminate();await deleteApp(app);}
