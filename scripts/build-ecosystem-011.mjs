import {readFileSync,writeFileSync,mkdirSync,copyFileSync,readdirSync} from 'node:fs';
import {resolve,basename} from 'node:path';
import {build} from 'esbuild';
import {publicFirebaseOptions} from './public-firebase-options.mjs';
const config=JSON.parse(readFileSync(process.argv[2],'utf8'));
if(config.projectId!=='lovelysirendigital-4efeb'||config.firebasePublic?.projectId!==config.projectId||
 !config.firebasePublic?.appId||!config.firebasePublic?.apiKey)throw Error('Company web configuration required');
const out=resolve('work/ecosystem-011-overlay/account'),src=resolve('staging/customer-ecosystem-011');
mkdirSync(out,{recursive:true});mkdirSync(resolve(out,'ecosystem-art'),{recursive:true});
copyFileSync(resolve(src,'index.html'),resolve(out,'ecosystem.html'));
copyFileSync(resolve(src,'dashboard.css'),resolve(out,'ecosystem.css'));
const art=resolve('staging/customer-portal/art');
for(const name of readdirSync(art).filter(n=>/^(?:(?:cartoon-(?:[1-9]|1[0-6])|road-(?:[1-9]|10))\.webp|(?:welcome-aboard|window-shopper|the-achiever)\.svg)$/.test(n))){
 copyFileSync(resolve(art,name),resolve(out,'ecosystem-art',basename(name)));
}
await build({entryPoints:[resolve(src,'client.js')],bundle:true,format:'esm',platform:'browser',
 define:{__FIREBASE_PUBLIC__:JSON.stringify(publicFirebaseOptions(config.firebasePublic))},outfile:resolve(out,'ecosystem.js')});
console.log('Dashboard overlay built locally.');
