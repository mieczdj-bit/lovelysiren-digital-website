import {readFileSync,writeFileSync,mkdirSync,copyFileSync,rmSync} from 'node:fs';
import {resolve,dirname,basename} from 'node:path';
const root=process.cwd(),out=resolve(root,'work/company-024/functions');
if(process.versions.node.split('.')[0]!=='22')throw Error('Node 22 required');
// Remove stale build output only inside the fixed, ignored build directory.
rmSync(out,{recursive:true,force:true});mkdirSync(resolve(out,'src'),{recursive:true});
const seen=new Set();
function copy(file){
 const name=basename(file);if(seen.has(name))return;seen.add(name);
 if(!/^[a-z0-9-]+\.js$/.test(name)||/test|fixture|local|blocking-policy-test/i.test(name))throw Error('Unsafe source '+name);
 const source=readFileSync(file,'utf8');copyFileSync(file,resolve(out,'src',name));
 for(const m of source.matchAll(/from\s*['"]\.\/([a-z0-9-]+\.json)['"]/g)){
  if(!/^rta-statistics-v1\.json$/.test(m[1]))throw Error('Unsafe data source '+m[1]);
  copyFileSync(resolve(dirname(file),m[1]),resolve(out,'src',m[1]));seen.add(m[1]);
 }
 for(const m of source.matchAll(/(?:from\s*|import\s*\(?\s*)['"]\.\/([^'"]+\.js)['"]/g))copy(resolve(dirname(file),m[1]));
}
copy(resolve(root,'functions/src/company-entry.js'));
const pkg=JSON.parse(readFileSync(resolve(root,'functions/package.json'),'utf8'));
pkg.main='src/company-entry.js';writeFileSync(resolve(out,'package.json'),JSON.stringify(pkg,null,2));
copyFileSync(resolve(root,'functions/package-lock.json'),resolve(out,'package-lock.json'));
writeFileSync(resolve(out,'source-manifest.json'),JSON.stringify([...seen].sort(),null,2));
console.log('Prepared isolated company package:',seen.size,'source modules');
