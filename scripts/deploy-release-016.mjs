// Scoped source-only deployment using the existing company Firebase CLI login.
// The private directory must be outside Git. Never print tokens or runtime env.
import {createRequire} from 'node:module';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {resolve,relative,isAbsolute,join} from 'node:path';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual as equal} from 'node:util';
const require=createRequire(new URL('../functions/package.json',import.meta.url));
const cli=require(process.env.APPDATA+'/npm/node_modules/firebase-tools/lib/auth');
const {initializeApp}=require('firebase-admin/app'),{getFirestore}=require('firebase-admin/firestore');
const mode=process.argv[2],dir=resolve(process.env.LSD_016_PRIVATE_DIR||'.'),rel=relative(resolve('.'),dir);
if(!process.env.LSD_016_PRIVATE_DIR||(!rel||(!rel.startsWith('..')&&!isAbsolute(rel)))||!['--capture','--deploy','--rollback'].includes(mode))throw Error('Protected external directory and explicit mode required');
mkdirSync(dir,{recursive:true,mode:0o700});
const file=n=>join(dir,n),read=n=>readFileSync(file(n)),save=(n,v)=>writeFileSync(file(n),Buffer.isBuffer(v)?v:JSON.stringify(v,null,2),{mode:0o600});
const hash=b=>createHash('sha256').update(b).digest('hex');
const account=cli.selectAccount('lovelysirendigital@gmail.com');if(!account)throw Error('Company CLI account unavailable');
const token=await cli.getAccessToken(account.tokens.refresh_token,[]);
const headers={Authorization:'Bearer '+token.access_token,'x-goog-user-project':'lovelysirendigital-4efeb'};
const project='lovelysirendigital-4efeb',name='projects/'+project+'/locations/us-central1/functions/lovelysirenCompanyIdentityApi';
const base='https://cloudfunctions.googleapis.com/v2/';
async function api(path,method='GET',body){
 const r=await fetch(base+path,{method,headers:{...headers,...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(60000)});
 if(!r.ok)throw Error(method+' HTTP '+r.status);return r.json();
}
async function download(){
 const {downloadUrl}=await api(name+':generateDownloadUrl','POST',{});
 const r=await fetch(downloadUrl,{signal:AbortSignal.timeout(60000)});if(!r.ok)throw Error('Download failed');return Buffer.from(await r.arrayBuffer());
}
const live=await api(name);
if(live.state!=='ACTIVE'||live.serviceConfig.serviceAccountEmail!=='lsd-company-api@'+project+'.iam.gserviceaccount.com')throw Error('Unexpected runtime');
if(mode==='--capture'){
 if(live.serviceConfig.revision!=='lovelysirencompanyidentityapi-00017-jem')throw Error('Baseline revision changed');
 const bytes=await download();
 if(hash(bytes)!=='9b4648a49f8de8780c7340ce491e0d49dc57203033731d9ebf75277f8a3e36f9')throw Error('Baseline source hash mismatch');
 save('baseline.zip',bytes);save('baseline.json',live);
 console.log(JSON.stringify({captured:live.serviceConfig.revision,sha256:hash(bytes)}));
}else{
 const baseline=JSON.parse(read('baseline.json')),rollback=mode==='--rollback';
 const expected=rollback?JSON.parse(read('deployed.json')):baseline;
 if(live.serviceConfig.revision!==expected.serviceConfig.revision||
  !equal(live.serviceConfig.environmentVariables,baseline.serviceConfig.environmentVariables)||
  live.serviceConfig.ingressSettings!==baseline.serviceConfig.ingressSettings||
  live.buildConfig.entryPoint!==baseline.buildConfig.entryPoint)throw Error('Runtime drift');
 const original=read('baseline.zip'),candidate=read('candidate.zip');
 if(hash(original)!=='9b4648a49f8de8780c7340ce491e0d49dc57203033731d9ebf75277f8a3e36f9'||
  hash(candidate)!==read('candidate.sha256').toString().trim()||
  hash(await download())!==hash(rollback?candidate:original))throw Error('Source drift');
 const bytes=rollback?original:candidate;
 const u=await api('projects/'+project+'/locations/us-central1/functions:generateUploadUrl','POST',{environment:'GEN_2'});
 if(!u.storageSource||!u.uploadUrl?.startsWith('https://'))throw Error('Invalid upload URL');
 const upload=await fetch(u.uploadUrl,{method:'PUT',headers:{'Content-Type':'application/zip'},body:bytes,signal:AbortSignal.timeout(60000)});
 if(!upload.ok)throw Error('Upload failed');
 let op=await api(name+'?updateMask=buildConfig.source','PATCH',{name,buildConfig:{source:{storageSource:u.storageSource}}});
 save('operation.json',op);
 for(let i=0;!op.done&&i<240;i++){await new Promise(r=>setTimeout(r,2500));op=await api(op.name);}
 if(!op.done||op.error)throw Error('Deployment incomplete; inspect saved operation');
 const after=await api(name);save('deployed.json',after);
 if(after.state!=='ACTIVE'||!equal(after.serviceConfig.environmentVariables,baseline.serviceConfig.environmentVariables)||
  after.serviceConfig.serviceAccountEmail!==baseline.serviceConfig.serviceAccountEmail||
  after.serviceConfig.ingressSettings!==baseline.serviceConfig.ingressSettings||hash(await download())!==hash(bytes))
  throw Error('Post-deployment verification failed');
 console.log(JSON.stringify({revision:after.serviceConfig.revision,sourceVerified:true,gatesUnchanged:true,rollback}));
}
