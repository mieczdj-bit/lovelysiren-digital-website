import test from 'node:test';
import assert from 'node:assert/strict';
import {aggregateStatistic,RTA_STATISTICS} from '../functions/src/statistic-aggregation.js';
import {mailEligible,mailActive,linkedMailProducts} from '../functions/src/mail-eligibility.js';
import {unifiedAvatars,assertAvatarGrant} from '../functions/src/avatar-inventory.js';
import {createHash} from 'node:crypto';

test('reviewed lifetime catalog has 24 distinct definitions and correct modes',()=>{
 const defs=Object.values(RTA_STATISTICS);assert.equal(defs.length,24);
 assert.equal(defs.filter(d=>d.aggregation==='sum-deduplicated-event-deltas').length,23);
 assert.equal(RTA_STATISTICS['the-united-states-of-you'].aggregation,'set-union-US-state-code');
});
test('sum, maximum and bounded distinct union retain their semantics',()=>{
 assert.equal(aggregateStatistic(RTA_STATISTICS['eagle-eyes'],{value:8},{value:4}).value,12);
 assert.equal(aggregateStatistic({aggregation:'maximum'},{value:8},{value:4}).value,8);
 assert.deepEqual(aggregateStatistic(RTA_STATISTICS['the-united-states-of-you'],{value:2,values:['CA','VA']},{values:['VA','NY']}),
  {aggregation:'set-union-US-state-code',value:3,values:['CA','NY','VA']});
 assert.equal(aggregateStatistic({aggregation:'distinct-qualifying-values',allowedValues:['a','b']},null,{values:['a','a']}).value,1);
 assert.throws(()=>aggregateStatistic(RTA_STATISTICS['the-united-states-of-you'],null,{values:['DC']}));
 assert.throws(()=>aggregateStatistic(RTA_STATISTICS['eagle-eyes'],null,{value:-1}));
 assert.throws(()=>aggregateStatistic({aggregation:'maximum'},{aggregation:'sum-deduplicated-event-deltas',value:1},{value:2}));
});
test('mail audience and lifecycle agree for website and product scopes',()=>{
 const base={account:'id',record:{createdAt:10},products:linkedMailProducts({rta:'key'}),purchases:[{state:'active',product:'rta',sku:'base'}]};
 for(const product of [null,'road-trip-arcade']){
  assert.ok(mailEligible({kind:'products',products:['road-trip-arcade']},{...base,product}));
  assert.ok(mailEligible({kind:'entitlements',skus:['rta:base']},{...base,product}));
  assert.ok(mailEligible({kind:'created',from:10,to:10},{...base,product}));
 }
 assert.equal(mailEligible({kind:'account',accountId:'other'},base),false);
 assert.equal(mailEligible({kind:'entitlements',skus:['rta:base']},{...base,purchases:[{state:'refunded',product:'rta',sku:'base'}]}),false);
 assert.equal(mailActive({status:'recalled',publishedAt:1,data:{expiresAt:20}},10),false);
 assert.equal(mailActive({status:'published',publishedAt:1,data:{expiresAt:10}},10),false);
});
test('unified inventory includes approved special grants and fences game grants',async()=>{
 const id='lsid_12345678-1234-1234-1234-123456789abc',data=new Map(),hash=s=>createHash('sha256').update(s).digest('hex');
 const db={doc:path=>({path})},tx={get:async r=>({data:()=>data.get(r.path)}),getAll:async(...rs)=>rs.map(r=>({data:()=>data.get(r.path)}))};
 const cfg={avatarCollections:[{id:'special-one',kind:'special',collection:'promo',artwork:'one.webp'}]},inv={owned:{'special-one':{source:'mail'},'road-1':{kind:'game'},unknown:{kind:'special'}}};
 let result=await unifiedAvatars(tx,db,id,Date.now(),cfg,inv);assert.equal(result.ownedIds.length,17);assert.ok(result.ownedIds.includes('special-one'));assert.ok(!result.ownedIds.includes('road-1'));
 await assert.rejects(()=>assertAvatarGrant(tx,db,id,'road-1',cfg.avatarCollections));
 const key=hash('rta:'+id),productKey='a'.repeat(64);
 data.set('companyProductLaunches/'+key,{event:'installed-app-opened',product:'rta',lsid:id,platform:'android',firstOpenedAt:1,productKey});data.set('companyProductOwners/'+key,{lsid:id,productKey});
 result=await unifiedAvatars(tx,db,id,Date.now(),cfg,inv);assert.equal(result.ownedIds.length,27);
});
