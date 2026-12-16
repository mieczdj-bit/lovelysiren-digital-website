import assert from 'node:assert/strict';
import {createAdminAuth,phoneFingerprint} from '../functions/src/admin-auth.js';
import {createAdminPortal} from '../functions/src/admin-portal.js';
import {createAdminDelivery} from '../functions/src/admin-delivery.js';
import {createRequire} from 'node:module';
const require=createRequire(new URL('../functions/package.json',import.meta.url));
const {initializeApp}=require('firebase-admin/app'),{getFirestore}=require('firebase-admin/firestore');
assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:18080');
const app=initializeApp({projectId:'demo-lovelysiren-admin'},'consolidation'),db=getFirestore(app);
let now=Date.now(),phone='+12025550123',uid='admin',provider='google.com',factor='phone',disabled=false,revoked=false;
const auth={
 verifyIdToken:async token=>{if(token!=='valid')throw Error();return {uid,aud:'demo-lovelysiren-admin',auth_time:Math.floor(now/1000),firebase:{sign_in_provider:provider,sign_in_second_factor:factor,second_factor_identifier:'factor'}}},
 getUser:async()=>({emailVerified:true,disabled,...(revoked?{tokensValidAfterTime:new Date(now+10000).toISOString()}:{}),multiFactor:{enrolledFactors:[{uid:'factor',factorId:factor,phoneNumber:phone}]}})
};
await db.doc('adminPermissions/admin').set({enabled:true,roles:['administrator'],phoneHash:phoneFingerprint(phone),sessionExpiresAt:now+86400000});
const sessions=createAdminAuth({db,auth,projectId:'demo-lovelysiren-admin',enabled:()=>true,clock:()=>now});
const portal=createAdminPortal({db,sessionAuth:sessions,enabled:()=>true,clock:()=>now});
const account='lsid_00000000-0000-0000-0000-000000000001',other='lsid_00000000-0000-0000-0000-000000000002';
await db.doc('lovelySirenIdentities/'+account).set({state:'active'});
await db.doc('lovelySirenIdentities/'+account).set({state:'active'});
const delivery=createAdminDelivery({db,clock:()=>now,authorizeCustomer:async t=>t==='customer'?account:t==='other'?other:null});
factor='totp';await assert.rejects(sessions.start('valid'));factor='phone';
provider='password';await assert.rejects(sessions.start('valid'));provider='google.com';
uid='customer';await assert.rejects(sessions.start('valid'));uid='admin';
const {secret}=await sessions.start('valid');assert.equal(await portal.authorize(secret),'admin');
const mail={title:'Test',subject:'Hello',body:'Safe text',category:'General Announcement',publishAt:now,expiresAt:now+86400000,accountsOnly:false};
async function publish(audience,extra={}){const {id}=await portal.save('mail',{data:{...mail,audience,...(['account','created','entitlements'].includes(audience.kind)?{accountsOnly:true}:{}),...extra}},secret);await portal.transition('mail',{id,action:extra.publishAt>now?'schedule':'publish',confirmed:true},secret);return id}
const all=await publish({kind:'all'}),single=await publish({kind:'products',products:['road-trip-arcade']}),privateId=await publish({kind:'account',accountId:account});
const guestMessages=(await delivery.retrieve({product:'road-trip-arcade'})).messages.filter(m=>!m.removed);
assert.deepEqual(new Set(guestMessages.map(m=>m.id)),new Set([all,single]));
assert.ok((await delivery.retrieve({product:'road-trip-arcade',token:'customer'})).messages.some(m=>m.id===privateId));
assert.ok(!(await delivery.retrieve({product:'road-trip-arcade',token:'other'})).messages.some(m=>m.id===privateId));
await assert.rejects(delivery.markRead('other','road-trip-arcade',privateId));
await delivery.markRead('customer','road-trip-arcade',privateId);
assert.equal((await delivery.readChanges('customer')).items[0].id,privateId);
assert.equal((await delivery.readChanges('other')).items.length,0);
const scheduled=await publish({kind:'all'},{publishAt:now+60000,expiresAt:now+120000});
const before=await delivery.retrieve({product:'road-trip-arcade'});assert.ok(!before.messages.some(m=>m.id===scheduled));
now+=61000;assert.ok((await delivery.retrieve({product:'road-trip-arcade',after:before.cursor})).messages.some(m=>m.id===scheduled&&!m.removed));
await portal.transition('mail',{id:all,action:'recall',confirmed:true},secret);
assert.ok((await delivery.retrieve({product:'road-trip-arcade'})).messages.some(m=>m.id===all&&m.removed));
now+=60000;assert.ok((await delivery.retrieve({product:'road-trip-arcade'})).messages.some(m=>m.id===scheduled&&m.removed));
disabled=true;await assert.rejects(portal.list('mail',secret));disabled=false;
revoked=true;await assert.rejects(portal.save('mail',{data:{...mail,audience:{kind:'all'}}},secret));revoked=false;
factor='totp';await assert.rejects(portal.authorize(secret));factor='phone';
now+=1800001;await assert.rejects(portal.authorize(secret));
console.log('Consolidated admin security and delivery checks passed');
process.exit(0);
