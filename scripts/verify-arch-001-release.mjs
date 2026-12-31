import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual as equal} from 'node:util';
import {execFileSync} from 'node:child_process';

const dir=process.env.LSD_ARCH_PRIVATE_DIR;
if(!dir||process.argv[2]!=='--dry-run')throw Error('Expected --dry-run and LSD_ARCH_PRIVATE_DIR');
const expected={
 'controlled.session-candidate.js':'ad30538dc6068e59b9b513e983127cb14aebe7fb4b30f54344216abb88432752',
 'customer-nav.session-candidate.js':'8500bffb7ece7b44fcce611e65a11937606444e5feab84b0bc25222a73bbbbb0',
 'controlled.js':'83bbe6d94e94485755cfe2be03fba2b57ddaf92e6e23bb7720d81473ad308e2d',
 'controlled.baseline.js':'20881ad9b58c5a66c268833c1c21a67fca8bbdff141ad437302e0b10413f2702',
 'settings.html':'5b28333ecea66bcdd3602e3adbf4bef53542f14a7aac8db4c21cde52e035a240',
 'api-baseline.zip':'e74ffea7c379441d0524257130f6ae3192fa7ec1e8044c4fec767393bc9f6935',
 'api-candidate.zip':'97466d033355090d3a0b9442f54b2ea1284979423eecf11d0dc0903c5870ff1e',
 'music-wheel.patch':'21a974a4cee9bc8ef3c6248225c8ffbe6374746d7d4dde5fa063b9aa3c6ee8ee',
};
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const file=name=>readFileSync(join(dir,name));
for(const [name,digest] of Object.entries(expected)){
 if(hash(file(name))!==digest)throw Error('Checksum mismatch: '+name);
}
const remote=execFileSync('git',['ls-remote','origin','refs/heads/main'],{encoding:'utf8'}).trim().split(/\s+/)[0];
if(remote!=='d63877cca8a1f14d93ddb2a1ed2096418cc0d913')throw Error('Public main drift');
const require=createRequire(import.meta.url);
const cli=require(join(process.env.APPDATA,'npm/node_modules/firebase-tools/lib/auth'));
const token=await cli.getAccessToken(cli.selectAccount('lovelysirendigital@gmail.com').tokens.refresh_token,[]);
const project='lovelysirendigital-4efeb';
const headers={Authorization:'Bearer '+token.access_token,'x-goog-user-project':project};
async function get(url,options){
 const response=await fetch(url,{...options,signal:AbortSignal.timeout(30000)});
 if(!response.ok)throw Error('Read failed: HTTP '+response.status);
 return response;
}
const site='https://firebasehosting.googleapis.com/v1beta1/sites/lovelysiren-account';
const fn='https://cloudfunctions.googleapis.com/v2/projects/'+project+'/locations/us-central1/functions/lovelysirenCompanyIdentityApi';
const [hosting,live]=await Promise.all([
 get(site+'/releases?pageSize=1',{headers}).then(r=>r.json()),
 get(fn,{headers}).then(r=>r.json()),
]);
const prior=JSON.parse(file('api-baseline.json'));
if(hosting.releases[0].version.name!=='sites/lovelysiren-account/versions/32505bbd1a60d77d')throw Error('Hosting release drift');
if(live.state!=='ACTIVE'||!equal(live.serviceConfig,prior.serviceConfig)||!equal(live.buildConfig,prior.buildConfig))throw Error('API release drift');
const nav=await get('https://account.lovelysirendigital.com/account/customer-nav.js',{cache:'no-store'});
if(hash(Buffer.from(await nav.arrayBuffer()))!=='00de7bf404bfe046dccd4c22d276e4d5a5b91ca1542599a378f51880de56dec0')throw Error('Live navigation baseline drift');
for(const [path,name] of [['controlled.js','controlled.baseline.js'],['settings.html','settings.html']]){
 const result=await get('https://account.lovelysirendigital.com/account/'+path,{cache:'no-store'});
 if(hash(Buffer.from(await result.arrayBuffer()))!==expected[name])throw Error('Live overlay drift: '+path);
}
console.log('PASS: eight checksums, public main, live Settings files, Hosting release, API build and all runtime settings.');
