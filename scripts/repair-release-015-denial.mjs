import {createRequire} from 'node:module';
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {resolve,relative,isAbsolute,join} from 'node:path';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual as equal} from 'node:util';
const require=createRequire(new URL('../functions/package.json',import.meta.url));
const {GoogleAuth}=require('google-auth-library');
const dir=resolve(process.env.LSD_015_PRIVATE_DIR||'.'),rel=relative(resolve('.'),dir),mode=process.argv[2];
if(!process.env.LSD_015_PRIVATE_DIR||!existsSync(dir)||(!rel.startsWith('..')&&!isAbsolute(rel))||!['--apply','--rollback'].includes(mode))throw Error('Protected directory and explicit action required');
const read=n=>readFileSync(join(dir,n)),save=(n,v)=>writeFileSync(join(dir,n),typeof v==='string'?v:JSON.stringify(v,null,2),{mode:0o600});
const hash=b=>createHash('sha256').update(b).digest('hex');
const project='lovelysirendigital-4efeb',name='projects/'+project+'/locations/us-central1/functions/lovelysirenCompanyIdentityApi',base='https://cloudfunctions.googleapis.com/v2/';
const auth=await new GoogleAuth({scopes:['https://www.googleapis.com/auth/cloud-platform']}).getClient();
async function api(url,method='GET',body){
 const r=await fetch(url,{method,headers:{Authorization:'Bearer '+(await auth.getAccessToken()).token,'x-goog-user-project':project,...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(60000)});
 if(!r.ok)throw Error(method+' HTTP '+r.status);return r.json();
}
const live=await api(base+name),initial='lovelysirencompanyidentityapi-00016-sox';
if(live.state!=='ACTIVE')throw Error('Function not active');
const original=read('release015-source.zip'),candidate=read('release015-repair-source.zip');
if(hash(original)!=='1ad949c9b7c7497e26f3da1f0b0112472aacd3d3b031ed843de4537c960bfbb2'||
 hash(candidate)!==read('release015-repair-sha.txt').toString().trim())throw Error('Source mismatch');
async function deploy(bytes){
 const u=await api(base+'projects/'+project+'/locations/us-central1/functions:generateUploadUrl','POST',{environment:'GEN_2'});
 if(!u.storageSource||!u.uploadUrl?.startsWith('https://'))throw Error('Invalid upload');
 const r=await fetch(u.uploadUrl,{method:'PUT',headers:{'Content-Type':'application/zip'},body:bytes,signal:AbortSignal.timeout(60000)});
 if(!r.ok)throw Error('Upload HTTP '+r.status);
 let op=await api(base+name+'?updateMask=buildConfig.source','PATCH',{name,buildConfig:{source:{storageSource:u.storageSource}}});
 for(let i=0;!op.done&&i<240;i++){await new Promise(r=>setTimeout(r,2500));op=await api(base+op.name);}
 if(!op.done||op.error)throw Error('Deployment incomplete');
 return api(base+name);
}
async function verifySource(expected){
 const {downloadUrl}=await api(base+name+':generateDownloadUrl','POST',{});
 const r=await fetch(downloadUrl);if(!r.ok||hash(Buffer.from(await r.arrayBuffer()))!==expected)throw Error('Live source mismatch');
}
if(mode==='--apply'){
 if(live.serviceConfig.revision!==initial)throw Error('Revision changed');
 await verifySource(hash(original));
 save('release015-before-repair.json',live);
 const after=await deploy(candidate);
 if(after.state!=='ACTIVE'||!equal(after.serviceConfig.environmentVariables,live.serviceConfig.environmentVariables)||
  after.serviceConfig.serviceAccountEmail!==live.serviceConfig.serviceAccountEmail)throw Error('Runtime drift');
 await verifySource(hash(candidate));
 save('release015-initial-revision.txt',initial);
 save('release015-deployed-revision.txt',after.serviceConfig.revision);
 console.log(JSON.stringify({revision:after.serviceConfig.revision,sourceVerified:true,environmentUnchanged:true}));
}else{
 const current=read('release015-deployed-revision.txt').toString().trim();
 const before=JSON.parse(read('release015-before-repair.json'));
 if(live.serviceConfig.revision!==current||!equal(live.serviceConfig.environmentVariables,before.serviceConfig.environmentVariables))throw Error('Rollback drift');
 await verifySource(hash(candidate));
 const after=await deploy(original);
 if(!equal(after.serviceConfig.environmentVariables,before.serviceConfig.environmentVariables))throw Error('Environment drift');
 await verifySource(hash(original));
 save('release015-deployed-revision.txt',after.serviceConfig.revision);
 console.log(JSON.stringify({restoredRevision:after.serviceConfig.revision}));
}
