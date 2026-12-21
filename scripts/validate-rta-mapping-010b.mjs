import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {AVATAR_GALLERY} from '../functions/src/avatar-gallery.js';
import {validReviewerScope} from '../functions/src/reviewer-access.js';

const metricAliases={discoveries:'discoveries',bingoWins:'bingo-wins',bingoPatterns:'bingo-patterns',
 plateMaximum:'plate-maximum',music:'music',abc:'abc',words:'words',cleanWord:'clean-word',
 mysteries:'mysteries',quickMystery:'quick-mystery',wins:'wins',games:'games',days:'days'};
export function validateRtaMapping(m){
 const errors=[],check=(ok,message)=>{if(!ok)errors.push(message);};
 if(!m||typeof m!=='object')return ['Mapping required'];
 check(m.status==='proposed-review-only','Mapping must remain review only');
 check(m.sourceCommit==='6882c8e7241edd32cbcfa191e2814d53fa7793ae','Unexpected source commit');
 const a=Array.isArray(m.achievements)?m.achievements:[];
 check(a.length===18&&new Set(a.map(v=>v.rtaId)).size===18&&new Set(a.map(v=>v.companyId)).size===18,'18 unique achievements required');
 for(const [i,v] of a.entries()){
  check(v.rtaId==='RTA-ACH-'+String(i+1).padStart(3,'0')&&v.companyId==='rta-ach-'+String(i+1).padStart(3,'0'),'Achievement ID mismatch '+i);
  check(v.version===1&&Number.isSafeInteger(v.points)&&v.points>=0&&v.points<=100000&&Number.isSafeInteger(v.target)&&v.target>0,'Invalid achievement values '+i);
  check(metricAliases[v.metric]===v.stat&&m.stats?.[v.gameId]?.includes(v.stat),'Unmapped metric '+i);
  check(/^[a-z0-9][a-z0-9._-]{0,63}$/.test(v.gameId)&&/^[a-z0-9][a-z0-9._-]{0,63}$/.test(v.companyId),'Invalid company key '+i);
 }
 const skus=Array.isArray(m.skus)?m.skus:[];
 check(skus.length===2&&skus[0]?.playId==='road_trip_arcade_base_content'&&skus[0]?.companyId==='rta.base-content'&&
  skus[1]?.playId==='road_trip_arcade_theme_holiday'&&skus[1]?.companyId==='rta.theme-holiday','Unexpected SKU mapping');
 check(validReviewerScope(m.reviewer)&&m.reviewer.features.length===2,'Invalid reviewer scope');
 const avatars=Array.isArray(m.avatars)?m.avatars:[];
 check(avatars.length===AVATAR_GALLERY.length&&new Set(avatars.map(v=>v.company)).size===avatars.length,'Avatar coverage mismatch');
 for(const [i,v] of avatars.entries()){
  const expected=AVATAR_GALLERY[i];
  check(expected&&v.company===expected.id&&v.rta===(i<16?'portrait-'+(i+1):'badge-'+(i-15)),'Avatar order mismatch '+i);
 }
 return errors;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 const m=JSON.parse(readFileSync(resolve('contracts/rta-mapping-review-010b.json'),'utf8'));
 const errors=validateRtaMapping(m);
 if(errors.length){console.error(errors.join('\n'));process.exitCode=1;}
 else console.log('Proposed mapping structurally compatible. Production approval remains required.');
}
