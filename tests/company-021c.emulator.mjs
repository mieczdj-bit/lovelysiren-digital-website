import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createHash} from 'node:crypto';
import {createGoogleBasicIdentity} from '../functions/src/google-basic-identity.js';
import {createMembershipUpgrade} from '../functions/src/membership-upgrade.js';
import {createPurchaseLinks} from '../functions/src/purchase-links.js';
import {createPurchaseRestore} from '../functions/src/purchase-restore.js';
const require=createRequire(new URL('../functions/package.json',import.meta.url));
const {initializeApp,deleteApp}=require('firebase-admin/app'),{getFirestore}=require('firebase-admin/firestore');
if(process.env.FIRESTORE_EMULATOR_HOST!=='127.0.0.1:18080')throw Error('Isolated Firestore emulator required');
process.env.FUNCTIONS_EMULATOR='true';
const projectId='demo-lovelysiren-company',app=initializeApp({projectId},'company-021c-test'),db=getFirestore(app);
const now=Date.now(),subject='12345678901234567890',hash=s=>createHash('sha256').update(s).digest('hex');
const policy={approved:true,minimumAge:18,termsVersion:'v1',privacyVersion:'v2',documents:{
 terms:{kind:'website-terms',status:'test-fixture',version:'v1',effectiveDate:'2026-01-01',sha256:'a'.repeat(64),url:'https://example.test/terms'},
 privacy:{kind:'website-privacy',status:'test-fixture',version:'v2',effectiveDate:'2026-01-01',sha256:'b'.repeat(64),url:'https://example.test/privacy'}}};
const token={uid:'user1',sub:'user1',aud:projectId,iss:'https://securetoken.google.com/'+projectId,email:'test@example.test',email_verified:true,auth_time:Math.floor(now/1000),firebase:{sign_in_provider:'google.com',identities:{'google.com':[subject]}}};
const auth={verifyIdToken:async t=>({...token,firebase:{...token.firebase,sign_in_provider:t==='password'?'password':'google.com'}}),getUser:async()=>({uid:'user1',email:token.email,emailVerified:true,providerData:[{providerId:'google.com',uid:subject},{providerId:'password'}]})};
try{
 await db.doc('accountControls/basicIdentity').set({enabled:true,mode:'controlled-test',policy});
 await db.doc('basicIdentityTestSubjects/'+hash('google.com:'+subject)).set({enabled:true,expiresAt:now+600000});
 await db.doc('accountControls/purchaseLinks').set({enabled:true,mode:'production-approved',productionApproval:{approved:true,reference:'synthetic-rta-acceptance',expiresAt:now+600000},products:{rta:['rta.base-content','rta.theme-holiday']}});
 const opts={firestore:db,auth,projectId,enabled:()=>true};
 const basic=createGoogleBasicIdentity(opts),membership=createMembershipUpgrade(opts);
 const input={firstName:'Local',lastName:'Tester',birthDate:'1990-01-01',accepted:true,termsVersion:'v1',privacyVersion:'v2'};
 const results=await Promise.all(Array.from({length:5},()=>basic(input,'google')));
 const id=results[0].lovelySirenId;assert.equal(new Set(results.map(r=>r.lovelySirenId)).size,1);assert.equal(results.filter(r=>r.created).length,1);
 const links=createPurchaseLinks({firestore:db,enabled:()=>true,authorizeService:async()=>({product:'rta'})});
 const restore=createPurchaseRestore({firestore:db,enabled:()=>true,authorizeService:async()=>({product:'rta'})});
 const purchase={version:1,lovelySirenId:id,purchaseRef:'synthetic_non_Google_non_commercial',sku:'road_trip_arcade_expanded_content',purchaseOptionId:'buy',revision:1,state:'active'};
 await links(purchase,'service');
 assert.equal((await links(purchase,'service')).revision,1);
 const grant=await membership.prepare({accepted:true,termsVersion:'v1',privacyVersion:'v2'},'google');
 assert.equal((await membership.complete({grant:grant.grant},'password')).lovelySirenId,id);
 assert.equal((await restore({version:1,lovelySirenId:id,purchaseRef:purchase.purchaseRef},'service')).state,'active');
 await links({...purchase,revision:2,state:'refunded'},'service');
 await assert.rejects(links(purchase,'service'),e=>e.code==='revision-conflict');
 assert.equal((await restore({version:1,lovelySirenId:id,purchaseRef:purchase.purchaseRef},'service')).state,'refunded');
 const key=hash('rta:'+purchase.purchaseRef);
 for(const [revision,state] of [[1,'active'],[2,'refunded']]){
  const entry=(await db.doc('purchaseRevisionAudit/'+key+'_'+revision).get()).data();
  assert.equal(entry.state,state);assert.equal(entry.sku,'rta.base-content');
 }
 console.log('PASS: Firestore emulator concurrent enrollment, membership upgrade, purchase restore and refund replay');
}finally{await db.terminate();await deleteApp(app);}
