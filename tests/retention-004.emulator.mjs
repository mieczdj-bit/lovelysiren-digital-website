import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {expirationFields,RETENTION_GRACE_MS,pruneTemporaryRecords,TEMPORARY_COLLECTIONS} from '../functions/src/retention.js';
import {createAdminAuth} from '../functions/src/admin-auth.js';
if(process.env.FIRESTORE_EMULATOR_HOST!=='127.0.0.1:18081'||process.env.GCLOUD_PROJECT!=='demo-lovelysiren-retention')
 throw Error('Isolated retention emulator required');
const require=createRequire(new URL('../functions/package.json',import.meta.url));
const {initializeApp}=require('firebase-admin/app'),{getFirestore,Timestamp}=require('firebase-admin/firestore');
const db=getFirestore(initializeApp({projectId:'demo-lovelysiren-retention'}));
const now=Date.now(),expired=now-RETENTION_GRACE_MS-1000;
for(const collection of TEMPORARY_COLLECTIONS){
 await db.doc(collection+'/old').set(expirationFields(expired));
 await db.doc(collection+'/legacy').set({expiresAt:expired});
 await db.doc(collection+'/fresh').set(expirationFields(now+60000));
 const saved=(await db.doc(collection+'/old').get()).data();
 assert.ok(saved.purgeAt instanceof Timestamp);
}
const protectedNames=['adminAuthExchanges','adminAudit','lovelySirenIdentities','companyPurchaseLedger',
 'companyAchievementRecords','companyPearlLedger','companyDeletionOperations','companyAvatarInventory'];
for(const name of protectedNames)await db.doc(name+'/protected').set({expiresAt:expired,purgeAt:new Date(expired)});
const preview=await pruneTemporaryRecords(db,{now,limit:1});
for(const stats of Object.values(preview.collections)){assert.equal(stats.seen,1);assert.equal(stats.deleted,0);}
await Promise.all([pruneTemporaryRecords(db,{now,limit:2,dryRun:false}),pruneTemporaryRecords(db,{now,limit:2,dryRun:false})]);
await pruneTemporaryRecords(db,{now,limit:2,dryRun:false});
for(const name of TEMPORARY_COLLECTIONS){
 assert.equal((await db.doc(name+'/old').get()).exists,false);
 assert.equal((await db.doc(name+'/legacy').get()).exists,false);
 assert.equal((await db.doc(name+'/fresh').get()).exists,true);
}
for(const name of protectedNames)assert.equal((await db.doc(name+'/protected').get()).exists,true);
// Exercise the real session store with synthetic verification only.
let time=now,revoked=false;
const auth={verifyIdToken:async()=>({uid:'synthetic',aud:'demo-lovelysiren-retention',auth_time:Math.floor(now/1000),
 firebase:{sign_in_provider:'google.com',second_factor_identifier:'test'}}),
 getUser:async()=>({emailVerified:true,disabled:false,...(revoked?{tokensValidAfterTime:new Date(time+1000).toISOString()}:{})})};
await db.doc('adminPermissions/synthetic').set({enabled:true,roles:['administrator'],sessionExpiresAt:now+7200000});
const sessions=createAdminAuth({db,auth,projectId:'demo-lovelysiren-retention',enabled:()=>true,clock:()=>time,
 verifyMfa:()=>true,verifySessionFactor:()=>true});
const session=await sessions.start('synthetic');
assert.equal(await sessions.check(session.secret),'synthetic');
revoked=true;await assert.rejects(sessions.check(session.secret));revoked=false;
time+=1800000;await assert.rejects(sessions.check(session.secret));
await assert.rejects(sessions.check('invalid'));
console.log('Retention emulator passed: timestamps, dry run, bounded concurrent cleanup, retries and protected records.');
