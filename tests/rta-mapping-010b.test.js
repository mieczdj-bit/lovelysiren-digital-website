import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {validateRtaMapping} from '../scripts/validate-rta-mapping-010b.mjs';
const read=()=>JSON.parse(readFileSync(new URL('../contracts/rta-mapping-review-010b.json',import.meta.url)));
test('pinned proposed RTA mapping is structurally compatible',()=>assert.deepEqual(validateRtaMapping(read()),[]));
test('reject duplicate IDs, unknown metrics, mixed reviewer scopes and swapped avatars',()=>{
 const m=read();m.achievements[1].companyId=m.achievements[0].companyId;
 m.achievements[2].stat='unknown';m.reviewer.skus=['rta.base-content'];
 m.avatars[16].company='road-2';
 assert.ok(validateRtaMapping(m).length>=4);
});
