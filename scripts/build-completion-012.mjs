import {readFileSync,mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {build} from 'esbuild';
import {publicFirebaseOptions} from './public-firebase-options.mjs';
const config=JSON.parse(readFileSync(process.argv[2],'utf8'));
if(config.projectId!=='lovelysirendigital-4efeb'||config.firebasePublic?.projectId!==config.projectId||
 !config.firebasePublic?.apiKey||!config.firebasePublic?.appId)throw Error('Company web config required');
const source=resolve('staging/customer-completion-012'),out=resolve('../customer-completion-012-overlay');
mkdirSync(out,{recursive:true});
for(const [entry,target] of [['dashboard.js','customer-dashboard.js'],['account-nav.js','customer-nav.js'],
 ['bridge.js','session-bridge.js'],['public-nav.js','customer-navigation.js']]){
 await build({entryPoints:[resolve(source,entry)],bundle:true,format:'iife',platform:'browser',minify:true,
  define:{__FIREBASE_PUBLIC__:JSON.stringify(publicFirebaseOptions(config.firebasePublic))},outfile:resolve(out,target)});
}
console.log('Built Release 012 website overlay.');
