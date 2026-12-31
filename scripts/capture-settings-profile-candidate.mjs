import {createRequire} from 'node:module';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
const directory=process.env.LSD_PROFILE_PRIVATE_DIR;
if(!directory)throw Error('Private profile directory required');
mkdirSync(directory,{recursive:true});
const require=createRequire(import.meta.url),cli=require(join(process.env.APPDATA,'npm/node_modules/firebase-tools/lib/auth'));
const token=await cli.getAccessToken(cli.selectAccount('lovelysirendigital@gmail.com').tokens.refresh_token,[]);
const headers={Authorization:'Bearer '+token.access_token,'x-goog-user-project':'lovelysirendigital-4efeb'};
async function get(url,options={}){const r=await fetch(url,{...options,signal:AbortSignal.timeout(30000)});if(!r.ok)throw Error('Read HTTP '+r.status);return r;}
const name='https://cloudfunctions.googleapis.com/v2/projects/lovelysirendigital-4efeb/locations/us-central1/functions/lovelysirenCompanyIdentityApi';
const baseline=await(await get(name,{headers})).json();
if(baseline.serviceConfig.revision!=='lovelysirencompanyidentityapi-00026-lip')throw Error('API baseline drift');
const releases=await(await get('https://firebasehosting.googleapis.com/v1beta1/sites/lovelysiren-account/releases?pageSize=1',{headers})).json();
if(releases.releases[0].version.name!=='sites/lovelysiren-account/versions/d35bda100ad1f89f')throw Error('Hosting baseline drift');
const expected={'controlled.js':'ad30538dc6068e59b9b513e983127cb14aebe7fb4b30f54344216abb88432752','customer-nav.js':'8500bffb7ece7b44fcce611e65a11937606444e5feab84b0bc25222a73bbbbb0'};
const hash=b=>createHash('sha256').update(b).digest('hex');
for(const [path,digest] of Object.entries(expected)){
 const bytes=Buffer.from(await(await get('https://account.lovelysirendigital.com/account/'+path,{cache:'no-store'})).arrayBuffer());
 if(hash(bytes)!==digest)throw Error('Static baseline drift');
 writeFileSync(join(directory,path+'.baseline'),bytes);
}
const link=await(await get(name+':generateDownloadUrl',{method:'POST',headers:{...headers,'Content-Type':'application/json'},body:'{}'})).json();
const archive=Buffer.from(await(await get(link.downloadUrl)).arrayBuffer());
writeFileSync(join(directory,'api-baseline.zip'),archive);
writeFileSync(join(directory,'api-baseline.json'),JSON.stringify(baseline,null,2));
writeFileSync(join(directory,'baseline-manifest.json'),JSON.stringify({apiRevision:baseline.serviceConfig.revision,hostingVersion:releases.releases[0].version.name,files:expected,apiSha256:hash(archive)},null,2));
console.log('Read-only profile release baseline captured and pinned');
