import {createRequire} from 'node:module';
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
const require=createRequire(import.meta.url);
const cli=require(process.env.APPDATA+'/npm/node_modules/firebase-tools/lib/auth');
const dir=process.env.LSD_014_PRIVATE_DIR;
if(!dir||!['--apply','--rollback'].includes(process.argv[2]))throw Error('Private directory and explicit action required');
const baseline=JSON.parse(readFileSync(dir+'/baseline.json','utf8'));
const name='projects/lovelysirendigital-4efeb/locations/us-central1/functions/lovelysirenCompanyIdentityApi';
if(baseline.name!==name||baseline.serviceConfig.revision!=='lovelysirencompanyidentityapi-00012-sup')throw Error('Unexpected baseline');
const account=cli.selectAccount('lovelysirendigital@gmail.com');
const token=await cli.getAccessToken(account.tokens.refresh_token,[]);
const headers={Authorization:'Bearer '+token.access_token,'x-goog-user-project':'lovelysirendigital-4efeb'};
async function api(path,method='GET',body){
 const r=await fetch('https://cloudfunctions.googleapis.com/v2/'+path,{method,headers:{...headers,...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(60000)});
 if(!r.ok)throw Error(method+' HTTP '+r.status);return r.json();
}
async function wait(op){
 writeFileSync(dir+'/operation.txt',op.name);
 for(let i=0;!op.done&&i<240;i++){await new Promise(r=>setTimeout(r,2500));op=await api(op.name);}
 if(!op.done||op.error)throw Error('Operation incomplete or failed; inspect private operation');
}
const current=await api(name);
const rollback=process.argv[2]==='--rollback';
const expected=rollback?readFileSync(dir+'/deployed-revision.txt','utf8').trim():baseline.serviceConfig.revision;
if(current.state!=='ACTIVE'||current.serviceConfig.revision!==expected||
 !isDeepStrictEqual(current.serviceConfig.environmentVariables,baseline.serviceConfig.environmentVariables)||
 current.serviceConfig.serviceAccountEmail!==baseline.serviceConfig.serviceAccountEmail||
 current.buildConfig.entryPoint!==baseline.buildConfig.entryPoint||
 current.serviceConfig.ingressSettings!==baseline.serviceConfig.ingressSettings)throw Error('Live baseline changed');
const bytes=readFileSync(dir+(rollback?'/baseline-source.zip':'/candidate-source.zip'));
const hash=createHash('sha256').update(bytes).digest('hex');
const expectedHash=readFileSync(dir+(rollback?'/baseline-sha.txt':'/candidate-sha.txt'),'utf8').trim();
if(hash!==expectedHash)throw Error('Archive hash mismatch');
const upload=await api('projects/lovelysirendigital-4efeb/locations/us-central1/functions:generateUploadUrl','POST',{environment:'GEN_2'});
if(!upload.uploadUrl?.startsWith('https://')||!upload.storageSource)throw Error('Invalid upload');
const put=await fetch(upload.uploadUrl,{method:'PUT',headers:{'Content-Type':'application/zip'},body:bytes,signal:AbortSignal.timeout(60000)});
if(!put.ok)throw Error('Upload HTTP '+put.status);
await wait(await api(name+'?updateMask=buildConfig.source','PATCH',{name,buildConfig:{source:{storageSource:upload.storageSource}}}));
const after=await api(name);
if(after.state!=='ACTIVE'||!isDeepStrictEqual(after.serviceConfig.environmentVariables,baseline.serviceConfig.environmentVariables)||
 after.serviceConfig.serviceAccountEmail!==baseline.serviceConfig.serviceAccountEmail||
 after.serviceConfig.ingressSettings!==baseline.serviceConfig.ingressSettings)throw Error('Post-deploy settings mismatch');
if(!rollback)writeFileSync(dir+'/deployed-revision.txt',after.serviceConfig.revision);
console.log(JSON.stringify({revision:after.serviceConfig.revision,previous:expected,environmentUnchanged:true,archiveSha256:hash}));
