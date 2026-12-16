import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createHash} from 'node:crypto';
import {createCustomerPortal} from '../functions/src/customer-portal.js';
import {createGoogleBasicIdentity} from '../functions/src/google-basic-identity.js';
import {createAccountContext} from '../functions/src/company-context.js';
import {createCompanyLifecycle} from '../functions/src/company-lifecycle.js';
import {createCompanyFeatures} from '../functions/src/company-features.js';
import {createAdminAuth} from '../functions/src/admin-auth.js';
import {createAdminPortal} from '../functions/src/admin-portal.js';
import {createAdminDelivery} from '../functions/src/admin-delivery.js';
const require=createRequire(new URL('../functions/package.json',import.meta.url));
const {initializeApp}=require('firebase-admin/app'),{getFirestore}=require('firebase-admin/firestore');
assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:18080');
const projectId='demo-lovelysiren-company',db=getFirestore(initializeApp({projectId}));
const hash=s=>createHash('sha256').update(s).digest('hex'),now=Date.now();
const policy={approved:true,minimumAge:18,termsVersion:'v1',privacyVersion:'v2',documents:{
 terms:{kind:'website-terms',status:'test-fixture',version:'v1',effectiveDate:'2026-01-01',sha256:'a'.repeat(64),url:'https://example.test/terms'},
 privacy:{kind:'website-privacy',status:'test-fixture',version:'v2',effectiveDate:'2026-01-01',sha256:'b'.repeat(64),url:'https://example.test/privacy'}}};
const subjects={one:'12345678901234567890',two:'22345678901234567890',admin:'32345678901234567890'},deleted=new Set();
const auth={verifyIdToken:async uid=>{if(!subjects[uid]||deleted.has(uid))throw Error();return {uid,sub:uid,aud:projectId,iss:'https://securetoken.google.com/'+projectId,email:uid+'@example.test',email_verified:true,auth_time:Math.floor(now/1000),firebase:{sign_in_provider:'google.com',identities:{'google.com':[subjects[uid]]}}}},
 getUser:async uid=>({uid,email:uid+'@example.test',emailVerified:true,providerData:[{providerId:'google.com',uid:subjects[uid]}]}),deleteUser:async uid=>{deleted.add(uid)}};
const opts={firestore:db,auth,projectId,enabled:()=>true};
try{
 await db.doc('accountControls/basicIdentity').set({enabled:true,mode:'controlled-test',policy});
 await db.doc('accountControls/features').set({enabled:true,mode:'controlled-test',standardAvatars:['test-pearl'],premiumAvatars:{'test-shell':10},achievements:{'company.website-visit':{points:20}}});
 for(const sub of Object.values(subjects))await db.doc('basicIdentityTestSubjects/'+hash('google.com:'+sub)).set({enabled:true,expiresAt:now+600000});
 const basic=createGoogleBasicIdentity(opts),input={birthDate:'1990-01-01',accepted:true,termsVersion:'v1',privacyVersion:'v2'};
 const [one,two]=await Promise.all([basic(input,'one'),basic(input,'two')]);
 const context=createAccountContext(opts),portal=createCustomerPortal({...opts,context}),lifecycle=createCompanyLifecycle({...opts,context});
 const features=createCompanyFeatures({...opts,context,authorizeService:async()=>{throw Error()}});
 await assert.rejects(portal.account('invalid'));
 await assert.rejects(createCustomerPortal({firestore:db,context}).account('one'));
 await features.claimStandard({avatarId:'test-pearl'},'one');await features.selectAvatar({avatarId:'test-pearl'},'one');
 await assert.rejects(features.selectAvatar({avatarId:'test-pearl'},'two'));
 await assert.rejects(lifecycle.profile({selectedAvatarId:'test-pearl'},'one'));
 await Promise.all(Array.from({length:3},()=>features.websiteVisit('one')));
 await assert.rejects(features.redeemAvatar({avatarId:'test-shell',requestId:'no'},'two'));
 await Promise.all(Array.from({length:3},()=>features.redeemAvatar({avatarId:'test-shell',requestId:'same'},'one')));
 await features.selectAvatar({avatarId:'test-shell'},'one');
 assert.equal((await portal.account('one')).balance,10);assert.equal((await portal.account('two')).balance,0);
 await db.doc('adminPermissions/admin').set({enabled:true,roles:['administrator'],sessionExpiresAt:now+600000});
 const sessions=createAdminAuth({db,auth,projectId,enabled:()=>true,verifyProvider:()=>true,verifyMfa:()=>true,verifySessionFactor:()=>true});
 const admin=createAdminPortal({db,sessionAuth:sessions,enabled:()=>true}),s=await sessions.start('admin');
 const msg={title:'Private test',subject:'Hello',body:'Test only',category:'General Announcement',audience:{kind:'account',accountId:one.lovelySirenId},publishAt:now};
 const {id}=await admin.save('mail',{data:msg},s.secret);await admin.transition('mail',{id,action:'publish',confirmed:true},s.secret);
 assert.equal((await portal.mailbox('two')).messages.length,0);
 assert.ok((await portal.mailbox('one')).messages.some(m=>m.id===id&&!m.removed));
 await portal.markRead('one',id);assert.ok((await portal.mailbox('one')).messages.find(m=>m.id===id).readAt);
 await db.doc('companyProductIndex/'+one.lovelySirenId).set({rta:'synthetic'});
 const productDraft=await admin.save('mail',{data:{...msg,audience:{kind:'products',products:['road-trip-arcade']}}},s.secret);
 await admin.transition('mail',{id:productDraft.id,action:'publish',confirmed:true},s.secret);
 const companyMessages=(await portal.mailbox('one')).messages;
 assert.equal(companyMessages.filter(m=>m.id===productDraft.id).length,1);
 assert.ok(!(await portal.mailbox('two')).messages.some(m=>m.id===productDraft.id));
 await portal.markRead('one',productDraft.id);
 const index=await db.doc('companyProductIndex/'+one.lovelySirenId).get();
 await index.ref.set({...index.data(),second:'synthetic'});
 const multi=await db.doc('adminMail/synthetic-multi').set({status:'published',publishedAt:now,syncAt:now,updatedAt:now,
  deliveryTargets:['product:road-trip-arcade','product:second-game'],data:{...msg,audience:{kind:'products',products:['road-trip-arcade','second-game']}}});
 const delivery=createAdminDelivery({db,clock:()=>now,registry:[{id:'road-trip-arcade',serviceId:'rta',active:true},{id:'second-game',serviceId:'second',active:true}],authorizeCustomer:async t=>t==='one'?one.lovelySirenId:two.lovelySirenId});
 const combined=await delivery.retrieve({company:true,token:'one'});
 assert.equal(combined.messages.filter(m=>m.id==='synthetic-multi').length,1);
 await admin.transition('mail',{id,action:'recall',confirmed:true},s.secret);
 assert.ok((await portal.mailbox('one')).messages.find(m=>m.id===id).removed);
 const op=await lifecycle.deleteAccount({confirm:true},'one');await assert.rejects(portal.account('one'));
 let deletion;for(let i=0;i<20;i++){deletion=await lifecycle.resumeDeletion({operationId:op.operationId,secret:op.secret});if(deletion.state==='completed')break;}
 assert.equal(deletion.state,'completed');assert.equal((await db.doc('adminMail/'+id).get()).exists,false);
 assert.equal((await db.collection('adminMailRead').where('account','==',one.lovelySirenId).get()).size,0);
 assert.equal((await portal.account('two')).lovelySirenId,two.lovelySirenId);
 console.log('PASS: portal identity, isolation, concurrent rewards, avatar validation, mail recall and deletion');
}finally{await db.terminate();}
