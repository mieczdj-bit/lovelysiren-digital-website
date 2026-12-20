// Authorization uses epoch milliseconds. Firestore TTL uses a separate timestamp.
export const RETENTION_GRACE_MS=24*60*60*1000;
export const TEMPORARY_COLLECTIONS=Object.freeze([
 'identityRateLimits','publicReadLimits','adminAuthLimits','adminSessions',
 'membershipGrants','productLinkChallenges'
]);
export function expirationFields(expiresAt){
 if(!Number.isSafeInteger(expiresAt)||expiresAt<=0||!Number.isSafeInteger(expiresAt+RETENTION_GRACE_MS)||expiresAt+RETENTION_GRACE_MS>8640000000000000)throw Error('Invalid expiration');
 return {expiresAt,purgeAt:new Date(expiresAt+RETENTION_GRACE_MS)};
}
export function validExpiration(value,now){
 return Number.isSafeInteger(value)&&value>now;
}

// Operator-invoked only. Never accepts a caller-supplied collection name.
// Transactions re-read each document so renewal or concurrent cleanup is safe.
// Legacy numeric records are eligible only after the same grace period.
export async function pruneTemporaryRecords(db,{now=Date.now(),limit=100,dryRun=true}={}){
 if(!Number.isSafeInteger(now)||now<=RETENTION_GRACE_MS||!Number.isInteger(limit)||limit<1||limit>200||typeof dryRun!=='boolean')
  throw Error('Invalid cleanup bounds');
 const result={dryRun,collections:{}};
 // Pending customer registrations use the bounded application cleanup only.
 for(const collection of [...TEMPORARY_COLLECTIONS,'pendingCustomerRegistrations']){
  const stats={seen:0,deleted:0,skipped:0};result.collections[collection]=stats;
  // Numeric expiry remains authoritative for legacy and new records.
  const page=await db.collection(collection).where('expiresAt','<=',now-RETENTION_GRACE_MS)
   .orderBy('expiresAt').limit(limit).get();
  stats.seen=page.size;
  if(dryRun)continue;
  for(const doc of page.docs){
   const deleted=await db.runTransaction(async tx=>{
    const current=await tx.get(doc.ref),expiry=current.data()?.expiresAt;
    if(!current.exists||!Number.isSafeInteger(expiry)||expiry<=0||expiry>now-RETENTION_GRACE_MS)return false;
    tx.delete(doc.ref);return true;
   });
   if(deleted)stats.deleted++;else stats.skipped++;
  }
 }
 return result;
}
