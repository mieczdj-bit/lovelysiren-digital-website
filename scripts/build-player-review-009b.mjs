import {readFileSync,mkdirSync,copyFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {build} from 'esbuild';
import {publicFirebaseOptions} from './public-firebase-options.mjs';
import {verifyPublishedPolicies} from './preflight-release-003.mjs';

// Build isolated review assets only. No hosting or cloud changes.
const [file,...flags]=process.argv.slice(2);if(!file||flags.length>1||flags.some(x=>x!=='--with-reviewer'))throw Error('Private reviewed configuration required');
const c=JSON.parse(readFileSync(file,'utf8'));
if(c.projectId!=='lovelysirendigital-4efeb'||c.customerOrigins?.[0]!=='https://lovelysiren-account.web.app'||
 c.firebasePublic?.projectId!==c.projectId||c.firebasePublic?.authDomain!==c.projectId+'.firebaseapp.com'||
 !c.firebasePublic?.apiKey||!c.firebasePublic?.appId||verifyPublishedPolicies(c.policies).length)
 throw Error('Verified company configuration required');
const config={firebase:publicFirebaseOptions(c.firebasePublic),endpoint:c.customerOrigins[0]+'/api/company',
 termsVersion:c.policies.termsVersion,privacyVersion:c.policies.privacyVersion};
const out=resolve(flags.includes('--with-reviewer')?'work/release-009b-player-reviewer':'work/release-009b-player');mkdirSync(out,{recursive:true});
copyFileSync('staging/release-009b-player/index.html',resolve(out,'index.html'));
await build({entryPoints:['staging/release-009b-player/client.js'],bundle:true,format:'esm',platform:'browser',
 define:{__PLAYER_CONFIG__:JSON.stringify(config)},outfile:resolve(out,'client.js')});
console.log('Controlled player review assets built locally.');
