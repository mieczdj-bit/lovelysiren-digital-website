import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual as equal} from 'node:util';
import {execFileSync} from 'node:child_process';
const directory=process.env.GOOGLE_LAUNCH_PRIVATE_DIR;
if(!directory||process.argv[2]!=='--dry-run')throw Error('Read-only --dry-run/private directory required');
const baseline=JSON.parse(readFileSync(join(directory,'hosting-baseline.json')));
const plan=JSON.parse(readFileSync(join(directory,'candidate-manifest.json')));
const hash=data=>createHash('sha256').update(data).digest('hex');
if(plan.version!==baseline.version||plan.configChange!==false||plan.backendChange!==false)throw Error('Candidate plan mismatch');
for(const [path,digest] of Object.entries(plan.paths)){
 if(!/^\/account\/[^/]+\.(html|js|css)$/.test(path))throw Error('Unexpected release path');
 if(hash(readFileSync(join(directory,'candidate',path.slice(1))))!==digest)throw Error('Candidate artifact drift');
}
const main=execFileSync('git',['ls-remote','origin','refs/heads/main'],{encoding:'utf8'}).split(/\s+/)[0];
if(main!=='d63877cca8a1f14d93ddb2a1ed2096418cc0d913')throw Error('Public main changed');
const require=createRequire(import.meta.url),cli=require(join(process.env.APPDATA,'npm/node_modules/firebase-tools/lib/auth'));
const token=await cli.getAccessToken(cli.selectAccount('lovelysirendigital@gmail.com').tokens.refresh_token,[]);
const headers={Authorization:'Bearer '+token.access_token,'x-goog-user-project':'lovelysirendigital-4efeb'};
async function get(path){const r=await fetch('https://firebasehosting.googleapis.com/v1beta1/'+path,{headers});if(!r.ok)throw Error('Read HTTP '+r.status);return r.json();}
const version=(await get('sites/lovelysiren-account/releases?pageSize=1')).releases[0].version.name;
if(version!==baseline.version)throw Error('Serving Hosting version changed');
if(!equal((await get(version)).config,baseline.config))throw Error('Hosting configuration changed');
let page='',files=[];
do{const r=await get(version+'/files?pageSize=1000'+(page?'&pageToken='+encodeURIComponent(page):''));files.push(...r.files||[]);page=r.nextPageToken||'';}while(page);
const index=list=>Object.fromEntries(list.map(f=>[f.path,f.hash]));
if(!equal(index(files),index(baseline.files)))throw Error('Baseline inventory drift');
const r=await fetch('https://account.lovelysirendigital.com/assets/brand/google-g.svg',{method:'HEAD'});
if(!r.ok)throw Error('Google mark unavailable');
console.log('Read-only PASS: candidate hashes, all account-only overlay paths, public main, Hosting version/config/full inventory and Google mark');
