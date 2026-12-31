import {createRequire} from 'node:module';
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual as equal} from 'node:util';
const dir=process.env.LSD_PROFILE_PRIVATE_DIR,mode=process.argv[2];
if(!dir||!['--preflight','--apply','--rollback','--verify'].includes(mode))throw Error('Explicit mode/private directory required');
const file=n=>join(dir,n),json=n=>JSON.parse(readFileSync(file(n)));
const save=(n,v)=>writeFileSync(file(n),JSON.stringify(v,null,2));
const hash=b=>createHash('sha256').update(b).digest('hex');
const candidate=readFileSync(file('api-profile-candidate.zip')),oldSource=readFileSync(file('api-baseline.zip'));
if(hash(candidate)!=='37991a7bfa0a1ecd50beabaad5b6c35c2e881a8cc434116f1159b3acbb6c9132')throw Error('Candidate drift');
const baseline=json('api-baseline.json'),manifest=json('baseline-manifest.json');
if(hash(oldSource)!==manifest.apiSha256||baseline.serviceConfig.revision!=='lovelysirencompanyidentityapi-00026-lip')throw Error('Rollback drift');
const require=createRequire(import.meta.url),cli=require(join(process.env.APPDATA,'npm/node_modules/firebase-tools/lib/auth'));
const token=await cli.getAccessToken(cli.selectAccount('lovelysirendigital@gmail.com').tokens.refresh_token,[]);
const project='lovelysirendigital-4efeb',loc='projects/'+project+'/locations/us-central1',name=loc+'/functions/lovelysirenCompanyIdentityApi';
const headers={Authorization:'Bearer '+token.access_token,'x-goog-user-project':project};
async function request(url,method='GET',body){
 const r=await fetch(url,{method,headers:{...headers,...(body?{'Content-Type':'application/json'}:{})},body:body&&JSON.stringify(body),signal:AbortSignal.timeout(60000)});
 if(!r.ok)throw Error('HTTP '+r.status);return r.json();
}
const base='https://cloudfunctions.googleapis.com/v2/';
async function current(){return request(base+name);}
async function download(){const d=await request(base+name+':generateDownloadUrl','POST',{});const r=await fetch(d.downloadUrl);if(!r.ok)throw Error('Archive read failure');return Buffer.from(await r.arrayBuffer());}
function config(c){const {revision,...rest}=c;return rest;}
async function verify(expectedHash,revision){
 const live=await current();
 if(live.state!=='ACTIVE'||live.serviceConfig.revision!==revision||!equal(config(live.serviceConfig),config(baseline.serviceConfig)))throw Error('Runtime configuration drift');
 const run=await request('https://run.googleapis.com/v2/'+loc+'/services/lovelysirencompanyidentityapi');
 if(run.trafficStatuses?.length!==1||run.trafficStatuses[0].percent!==100||!run.trafficStatuses[0].revision.endsWith(revision))throw Error('Serving traffic mismatch');
 if(hash(await download())!==expectedHash)throw Error('Deployed archive mismatch');
 return {live,run};
}
async function deploy(bytes){
 const u=await request(base+loc+'/functions:generateUploadUrl','POST',{environment:'GEN_2'});
 const r=await fetch(u.uploadUrl,{method:'PUT',headers:{'Content-Type':'application/zip'},body:bytes});
 if(!r.ok)throw Error('Upload failed');
 let op=await request(base+name+'?updateMask=buildConfig.source','PATCH',{name,buildConfig:{source:{storageSource:u.storageSource}}});
 save('profile-api-operation.json',op);
 for(let i=0;!op.done&&i<240;i++){await new Promise(r=>setTimeout(r,2500));op=await request(base+op.name);}
 if(!op.done||op.error)throw Error('Deployment operation failed');
 return current();
}
if(mode==='--preflight'||mode==='--apply'){
 const before=await verify(hash(oldSource),baseline.serviceConfig.revision);
 if(!equal(before.live.buildConfig,baseline.buildConfig))throw Error('Build baseline drift');
 save('profile-api-prior-run.json',before.run);
 if(mode==='--preflight'){console.log('API source/runtime/traffic preflight PASS');process.exit(0);}
 const after=await deploy(candidate);save('profile-api-deployment.json',after);
 await verify(hash(candidate),after.serviceConfig.revision);
 console.log('API deployed and source/runtime/traffic verified '+after.serviceConfig.revision);
}else if(mode==='--verify'){
 const live=json('profile-api-deployment.json');await verify(hash(candidate),live.serviceConfig.revision);
 console.log('Running API source/runtime/traffic verification PASS');
}else{
 const live=json('profile-api-deployment.json');await verify(hash(candidate),live.serviceConfig.revision);
 const after=await deploy(oldSource);await verify(hash(oldSource),after.serviceConfig.revision);
 save('profile-api-rollback.json',after);console.log('Scoped API rollback verified '+after.serviceConfig.revision);
}
