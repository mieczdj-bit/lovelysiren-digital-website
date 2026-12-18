import test from 'node:test';
import assert from 'node:assert/strict';
import {expirationFields,validExpiration,RETENTION_GRACE_MS,TEMPORARY_COLLECTIONS,pruneTemporaryRecords} from '../functions/src/retention.js';
import {readFileSync} from 'node:fs';

test('authorization expires independently of delayed timestamp cleanup',()=>{
 const f=expirationFields(100000);
 assert.equal(f.expiresAt,100000);
 assert.equal(f.purgeAt.getTime(),100000+RETENTION_GRACE_MS);
 for(const x of [null,undefined,'100000',NaN,100000])assert.equal(validExpiration(x,100000),false);
 assert.equal(validExpiration(100001,100000),true);
 assert.throws(()=>expirationFields(NaN));
});
test('TTL config covers only reviewed temporary collections',()=>{
 const indexes=JSON.parse(readFileSync(new URL('../deployment/release-003/firestore.indexes.json',import.meta.url)));
 assert.deepEqual(indexes.fieldOverrides.filter(f=>f.ttl).map(f=>f.collectionGroup).sort(),[...TEMPORARY_COLLECTIONS].sort());
 for(const f of indexes.fieldOverrides.filter(f=>f.ttl)){assert.equal(f.fieldPath,'purgeAt');assert.deepEqual(f.indexes,[]);}
 for(const name of ['adminAuthExchanges','adminAudit','lovelySirenIdentities','companyPurchaseLedger','companyAchievementRecords','companyDeletionOperations'])
  assert.ok(!TEMPORARY_COLLECTIONS.includes(name));
});
test('cleanup rejects unbounded requests before accessing storage',async()=>{
 for(const options of [{limit:0},{limit:201},{now:NaN},{dryRun:'false'}])
  await assert.rejects(pruneTemporaryRecords({},options));
});
test('cleanup rechecks renewal and safely resumes after a failed transaction',async()=>{
 let attempts=0,deleted=0;
 const ref={};
 const db={
  collection(){return {where(){return this},orderBy(){return this},limit(){return this},
   async get(){return {size:1,docs:[{ref}]}}}},
  async runTransaction(fn){
   attempts++;
   if(attempts===1)throw Error('temporary failure');
   return fn({async get(){return {exists:true,data:()=>({expiresAt:Date.now()+60000})}},delete(){deleted++}});
  }
 };
 await assert.rejects(pruneTemporaryRecords(db,{dryRun:false}));
 const result=await pruneTemporaryRecords(db,{dryRun:false});
 assert.equal(deleted,0);
 for(const row of Object.values(result.collections))assert.equal(row.skipped,1);
});
