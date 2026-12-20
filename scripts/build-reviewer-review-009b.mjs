import {readFileSync,mkdirSync,copyFileSync,existsSync} from 'node:fs';
import {resolve} from 'node:path';
import {build} from 'esbuild';
import {publicFirebaseOptions} from './public-firebase-options.mjs';
import {verifyPublishedPolicies} from './preflight-release-003.mjs';
const file=process.argv[2];if(!file)throw Error('Private reviewed configuration required');
const c=JSON.parse(readFileSync(file,'utf8'));
if(c.projectId!=='lovelysirendigital-4efeb'||c.customerOrigins?.[0]!=='https://lovelysiren-account.web.app'||
 c.firebasePublic?.projectId!==c.projectId||c.firebasePublic?.authDomain!==c.projectId+'.firebaseapp.com'||
 !c.firebasePublic?.apiKey||!c.firebasePublic?.appId||verifyPublishedPolicies(c.policies).length)
 throw Error('Verified company configuration required');
const config={firebase:publicFirebaseOptions(c.firebasePublic),endpoint:c.customerOrigins[0]+'/api/company',
 termsVersion:c.policies.termsVersion,privacyVersion:c.policies.privacyVersion};
const root=resolve('work/release-009b-player-reviewer');if(!existsSync(resolve(root,'index.html')))throw Error('Build the combined player assets first');
const out=resolve(root,'reviewer');mkdirSync(out,{recursive:true});
copyFileSync('staging/release-009b-reviewer/index.html',resolve(out,'index.html'));
await build({entryPoints:['staging/release-009b-reviewer/client.js'],bundle:true,format:'esm',platform:'browser',
 define:{__PLAYER_CONFIG__:JSON.stringify(config)},outfile:resolve(out,'client.js')});
console.log('Controlled reviewer setup assets built locally.');
