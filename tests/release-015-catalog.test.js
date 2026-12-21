import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {RTA_STATISTICS} from '../functions/src/statistic-aggregation.js';
import {validReviewerScope} from '../functions/src/reviewer-access.js';
const read=p=>JSON.parse(readFileSync(new URL('../'+p,import.meta.url),'utf8'));
test('approved RTA catalog matches the reviewed mapping and bundled artwork',()=>{
 const c=read('functions/src/rta-achievements-v1.json'),m=read('contracts/rta-mapping-review-010b.json');
 assert.equal(Object.keys(c).length,18);
 assert.equal(Object.values(c).reduce((s,v)=>s+v.points,0),1500);
 for(const a of m.achievements){
  const d=c['rta.'+a.companyId];assert.equal(d.points,a.points);assert.equal(d.gameId,a.gameId);
  const image=readFileSync(new URL('../staging/customer-portal/art/'+d.artwork,import.meta.url));
  assert.equal(image.subarray(8,12).toString(),'WEBP');
 }
 assert.equal(Object.keys(RTA_STATISTICS).length,24);
 const modes=Object.values(RTA_STATISTICS).map(x=>x.aggregation);
 assert.equal(modes.filter(x=>x==='sum-deduplicated-event-deltas').length,23);
 assert.equal(modes.filter(x=>x==='set-union-US-state-code').length,1);
 assert.equal(validReviewerScope(m.reviewer),true);
});
