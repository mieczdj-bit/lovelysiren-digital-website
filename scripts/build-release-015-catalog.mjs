// Build only from the pinned RC 006 RTA checkout and the reviewed company mapping.
import {readFileSync,writeFileSync,copyFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
const rta=process.argv[2];if(!rta)throw Error('RTA checkout path required');
const source=readFileSync(join(rta,'src/lib/achievements/catalog.ts'),'utf8');
const rows=JSON.parse((source.match(/const rows: .*? = (\[[\s\S]*?\]);/)?.[1]||'null').replace(/,\s*]/g,']'));
const mapping=JSON.parse(readFileSync('contracts/rta-mapping-review-010b.json','utf8'));
if(!Array.isArray(rows)||rows.length!==18||mapping.achievements.length!==18)throw Error('Unexpected catalog');
const definitions={};
for(const [i,[game,title,description,metric,target,points]] of rows.entries()){
 const number=String(i+1).padStart(3,'0'),m=mapping.achievements[i],id='rta-ach-'+number;
 if(m.companyId!==id||m.rtaId!=='RTA-ACH-'+number||m.metric!==metric||m.target!==target||m.points!==points)
  throw Error('Catalog mapping mismatch '+number);
 const artwork=id+'.webp';
 definitions['rta.'+id]={title,description,gameId:m.gameId,origin:'rta',points,version:1,artwork};
 copyFileSync(join(rta,'public/assets/achievements',artwork),resolve('staging/customer-portal/art',artwork));
}
if(Object.values(definitions).reduce((a,d)=>a+d.points,0)!==1500)throw Error('Unexpected reward total');
writeFileSync('functions/src/rta-achievements-v1.json',JSON.stringify(definitions,null,2)+'\n');
console.log('Validated 18 achievements and 1,500 Pearls.');
