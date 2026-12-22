import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {RTA_PLAY_CATALOG,RTA_SKUS,canonicalPurchaseSku} from '../functions/src/rta-purchase-catalog.js';
import {createPurchaseLinks} from '../functions/src/purchase-links.js';
import {createPurchaseRestore} from '../functions/src/purchase-restore.js';
import {validReviewerScope} from '../functions/src/reviewer-access.js';
const manifest=JSON.parse(readFileSync(new URL('../contracts/rta-commercial-catalog-016.json',import.meta.url)));
test('catalog has two permanent buy options with unchanged internal entitlements',()=>{
 assert.deepEqual(manifest.products.map(p=>[p.playId,p.sku,p.purchaseOptionId]),Object.entries(RTA_PLAY_CATALOG).map(([id,p])=>[id,p.sku,p.purchaseOptionId]));
 assert.deepEqual(RTA_SKUS,['rta.base-content','rta.theme-holiday']);
 for(const p of manifest.products){
  assert.equal(p.type,'permanent-non-consumable');
  assert.equal(canonicalPurchaseSku('rta',p.playId,'buy'),p.sku);
  assert.equal(canonicalPurchaseSku('rta',p.playId,'other'),null);
  assert.equal(canonicalPurchaseSku('rta',p.playId),null);
 }
 assert.equal(canonicalPurchaseSku('rta','road_trip_arcade_base_content','buy'),null);
 assert.equal(canonicalPurchaseSku('rta','road_trip_arcade_theme_holiday','buy'),null);
 assert.equal(validReviewerScope({features:['base-content','theme-holiday'],skus:RTA_SKUS}),true);
});
test('store IDs normalize to existing ledger SKUs for replay, refund and restoration',async()=>{
 const id='lsid_12345678-1234-1234-1234-123456789abc',data=new Map([
  ['accountControls/purchaseLinks',{enabled:true,mode:'controlled-test',products:{rta:RTA_SKUS}}],
  ['lovelySirenIdentities/'+id,{state:'active',lovelySirenId:id}]
 ]);
 const hash=s=>createHash('sha256').update(s).digest('hex');
 const snap=path=>({ref:path,data:()=>data.get(path)});
 const db={doc:p=>p,runTransaction:async fn=>fn({getAll:async(...ps)=>ps.map(snap),get:async p=>snap(p),
  create:(p,v)=>{assert.equal(data.has(p),false);data.set(p,v);},update:(p,v)=>data.set(p,{...data.get(p),...v})})};
 const opts={firestore:db,enabled:()=>true,authorizeService:async a=>{if(a!=='trusted')throw Error('denied');return {product:'rta'};}};
 const apply=createPurchaseLinks(opts),restore=createPurchaseRestore(opts);
 const p={version:1,lovelySirenId:id,purchaseRef:'opaque_reference_12345',sku:'road_trip_arcade_christmas_theme',purchaseOptionId:'buy',revision:1,state:'active'};
 await assert.rejects(apply(p,'untrusted'));
 await apply(p,'trusted');
 assert.equal(data.get('verifiedPurchaseLinks/'+hash('rta:'+p.purchaseRef)).sku,'rta.theme-holiday');
 assert.equal((await apply({...p,sku:'rta.theme-holiday'},'trusted')).revision,1);
 await assert.rejects(apply({...p,purchaseOptionId:'other'},'trusted'));
 await apply({...p,revision:2,state:'refunded'},'trusted');
 await assert.rejects(apply(p,'trusted'),e=>e.code==='revision-conflict');
 assert.equal((await restore({version:1,lovelySirenId:id,purchaseRef:p.purchaseRef},'trusted')).state,'refunded');
});
