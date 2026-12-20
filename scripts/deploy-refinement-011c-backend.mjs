// Approved source-only update of the company identity function.
import {createRequire} from 'node:module';
import {readFileSync,writeFileSync} from 'node:fs';
import {isDeepStrictEqual} from 'node:util';
import {createHash} from 'node:crypto';
const require=createRequire(new URL('../functions/package.json',import.meta.url));
const {GoogleAuth}=require('google-auth-library');
const dir=process.env.LSD_011C_PRIVATE_DIR;
if(!dir)throw Error('Private release directory required');
const baseline=JSON.parse(readFileSync(dir+'/baseline.json','utf8')),name=baseline.name;
if(baseline.serviceConfig.revision!=='lovelysirencompanyidentityapi-00004-fiw')throw Error('Unexpected baseline');
if(name!=='projects/lovelysirendigital-4efeb/locations/us-central1/functions/lovelysirenCompanyIdentityApi')throw Error('Unexpected function');
if(!['--apply','--rollback'].includes(process.argv[2]))throw Error('Explicit action required');
const auth=await new GoogleAuth({scopes:['https://www.googleapis.com/auth/cloud-platform']}).getClient();
const headers={Authorization:'Bearer '+(await auth.getAccessToken()).token,'x-goog-user-project':'lovelysirendigital-4efeb'};
async function api(path,method='GET',body){
 const r=await fetch('https://cloudfunctions.googleapis.com/v2/'+path,{method,headers:{...headers,...(body?{'Content-Type':'application/json'}:{})},
  ...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(60000)});
 if(!r.ok)throw Error(method+' HTTP '+r.status);return r.json();
}
async function wait(op){
 writeFileSync(dir+'/operation-name.txt',op.name,{mode:0o600});
 for(let i=0;!op.done&&i<300;i++){await new Promise(r=>setTimeout(r,2000));op=await api(op.name);}
 if(!op.done||op.error)throw Error('Operation incomplete or failed');
}
const patch=source=>api(name+'?updateMask=buildConfig.source','PATCH',{name,buildConfig:{source}});
const current=await api(name);
if(process.argv[2]==='--rollback'){
 if(current.state!=='ACTIVE'||current.serviceConfig.revision!=='lovelysirencompanyidentityapi-00005-woq'||
  !isDeepStrictEqual(current.serviceConfig.environmentVariables,baseline.serviceConfig.environmentVariables))throw Error('Rollback revision changed');
 await wait(await patch(baseline.buildConfig.source));
 console.log('Rollback complete');process.exit(0);
}
if(current.state!=='ACTIVE'||current.serviceConfig.revision!==baseline.serviceConfig.revision||
 !isDeepStrictEqual(current.serviceConfig.environmentVariables,baseline.serviceConfig.environmentVariables)||
 !isDeepStrictEqual(current.buildConfig.source,baseline.buildConfig.source))throw Error('Baseline changed');
const upload=await api('projects/lovelysirendigital-4efeb/locations/us-central1/functions:generateUploadUrl','POST',{environment:'GEN_2'});
if(!upload.uploadUrl?.startsWith('https://')||!upload.storageSource)throw Error('Invalid upload response');
const archive=readFileSync(dir+'/staged-source.zip');
if(createHash('sha256').update(archive).digest('hex')!=='95cf12d180cb36bc6e601610c9b8e3a7218851e1d84ad0e1504fa51fe2020c71')throw Error('Source archive changed');
const put=await fetch(upload.uploadUrl,{method:'PUT',headers:{'Content-Type':'application/zip'},body:archive,signal:AbortSignal.timeout(60000)});
if(!put.ok)throw Error('Upload HTTP '+put.status);
await wait(await patch({storageSource:upload.storageSource}));
const after=await api(name);
if(after.state!=='ACTIVE'||!isDeepStrictEqual(after.serviceConfig.environmentVariables,baseline.serviceConfig.environmentVariables)||
 after.serviceConfig.serviceAccountEmail!==baseline.serviceConfig.serviceAccountEmail||after.buildConfig.entryPoint!==baseline.buildConfig.entryPoint||
 after.serviceConfig.ingressSettings!==baseline.serviceConfig.ingressSettings)throw Error('Post-deployment configuration mismatch');
console.log(JSON.stringify({revision:after.serviceConfig.revision,rollback:baseline.serviceConfig.revision,environmentUnchanged:true}));
