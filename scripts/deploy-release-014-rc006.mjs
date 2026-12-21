// Scoped company function deployment. No IAM, OAuth, Firestore or RTA writes.
import {createRequire} from 'node:module';
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {resolve,relative,join} from 'node:path';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual as equal} from 'node:util';
import {validateRuntimeActivation} from '../functions/src/release-configuration.js';
const require=createRequire(new URL('../functions/package.json',import.meta.url));
const {GoogleAuth}=require('google-auth-library');
const mode=process.argv[2],dir=resolve(process.env.LSD_014_PRIVATE_DIR||'.');
const root=resolve(new URL('..',import.meta.url).pathname.replace(/^\/(?:([A-Za-z]):)/,'$1:'));
if(!['--preflight','--apply','--repair','--rollback'].includes(mode)||!process.env.LSD_014_PRIVATE_DIR||
 !existsSync(dir)||!relative(root,dir).startsWith('..'))throw Error('Protected external directory and explicit action required');
const file=n=>join(dir,n),read=n=>readFileSync(file(n)),json=n=>JSON.parse(read(n)),
 save=(n,v)=>writeFileSync(file(n),typeof v==='string'?v:JSON.stringify(v,null,2),{mode:0o600});
const hash=b=>createHash('sha256').update(b).digest('hex');
const project='lovelysirendigital-4efeb',name='projects/'+project+'/locations/us-central1/functions/lovelysirenCompanyIdentityApi';
const base='https://cloudfunctions.googleapis.com/v2/',revision='lovelysirencompanyidentityapi-00013-yod';
const audience='https://us-central1-lovelysirendigital-4efeb.cloudfunctions.net/lovelysirenCompanyIdentityApi';
const caller={product:'rta',email:'rta-production-runtime@road-trip-arcade.iam.gserviceaccount.com',subject:'115455960583015276235'};
const auth=await new GoogleAuth({scopes:['https://www.googleapis.com/auth/cloud-platform']}).getClient();
async function api(url,method='GET',body){
 const token=(await auth.getAccessToken()).token;
 const r=await fetch(url,{method,headers:{Authorization:'Bearer '+token,'x-goog-user-project':project,
  ...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(60000)});
 if(!r.ok)throw Error(method+' HTTP '+r.status);
 return r.json();
}
function proposed(env){
 const e=structuredClone(env),c=JSON.parse(e.COMPANY_RELEASE_CONFIG);
 if(c.serviceAudience!==null||!Array.isArray(c.serviceCallers)||c.serviceCallers.length||
  e.IDENTITY_SERVICE_AUDIENCE||e.IDENTITY_SERVICE_CALLERS!=='[]')throw Error('Caller baseline changed');
 c.serviceAudience=audience;c.serviceCallers=[caller];
 e.COMPANY_RELEASE_CONFIG=JSON.stringify(c);e.IDENTITY_SERVICE_AUDIENCE=audience;e.IDENTITY_SERVICE_CALLERS=JSON.stringify([caller]);
 const errors=validateRuntimeActivation(e,Date.now(),{allowExpiredTemporary:true});
 if(errors.length)throw Error('Runtime validation: '+errors.join('; '));
 return e;
}
function sameSettings(a,b){
 return a.serviceConfig.serviceAccountEmail===b.serviceConfig.serviceAccountEmail&&
 a.serviceConfig.ingressSettings===b.serviceConfig.ingressSettings&&
 a.buildConfig.entryPoint===b.buildConfig.entryPoint;
}
async function wait(op){
 save('rc006-operation.txt',op.name);
 for(let i=0;!op.done&&i<240;i++){await new Promise(r=>setTimeout(r,2500));op=await api(base+op.name);}
 if(!op.done||op.error)throw Error('Operation incomplete or failed; inspect private operation');
}
async function upload(bytes){
 const u=await api(base+'projects/'+project+'/locations/us-central1/functions:generateUploadUrl','POST',{environment:'GEN_2'});
 if(!u.uploadUrl?.startsWith('https://')||!u.storageSource)throw Error('Invalid upload response');
 const r=await fetch(u.uploadUrl,{method:'PUT',headers:{'Content-Type':'application/zip'},body:bytes,signal:AbortSignal.timeout(60000)});
 if(!r.ok)throw Error('Source upload HTTP '+r.status);
 return u.storageSource;
}
const current=await api(base+name);
if(current.state!=='ACTIVE')throw Error('Function not active');
if(mode==='--preflight'||mode==='--apply'){
 if(current.serviceConfig.revision!==revision||!sameSettings(current,json('current-function.json'))||
  !equal(current.serviceConfig.environmentVariables,json('current-function.json').serviceConfig.environmentVariables))
  throw Error('Production baseline changed');
 if(hash(read('current-source.zip'))!=='217cddbb3beb0afc7a7774546bff871d105a2a82c096d1b4e532c4d07a5bcc64')throw Error('Baseline source mismatch');
 const permissions=['cloudfunctions.functions.get','cloudfunctions.functions.update','cloudfunctions.functions.sourceCodeSet'];
 const granted=await api(base+name+':testIamPermissions','POST',{permissions});
 if(permissions.some(p=>!granted.permissions?.includes(p)))throw Error('Missing function permissions: '+permissions.filter(p=>!granted.permissions?.includes(p)).join(','));
 const run=await api('https://run.googleapis.com/v2/projects/road-trip-arcade/locations/us-central1/services/rta-production-api');
 const account=await api('https://iam.googleapis.com/v1/projects/road-trip-arcade/serviceAccounts/'+caller.email);
 if(run.template?.serviceAccount!==caller.email||account.uniqueId!==caller.subject||account.disabled)throw Error('RTA identity mismatch');
 const env=proposed(current.serviceConfig.environmentVariables);
 const candidate=read('rc006-source.zip');
 if(hash(candidate)!==read('rc006-source-sha.txt').toString().trim())throw Error('Candidate source mismatch');
 if(mode==='--preflight'){
  save('rc006-pre-activation.json',current);
  save('rc006-preflight.json',{revision,sourceHash:hash(candidate),at:new Date().toISOString()});
  console.log(JSON.stringify({preflight:'pass',revision,identityVerified:true,permissions,sourceHash:hash(candidate)}));
 }else{
  const pre=json('rc006-preflight.json');
  if(pre.revision!==revision||pre.sourceHash!==hash(candidate)||
   !equal(json('rc006-pre-activation.json').serviceConfig.environmentVariables,current.serviceConfig.environmentVariables))
   throw Error('Preflight mismatch');
  const source=await upload(candidate);
  await wait(await api(base+name+'?updateMask=buildConfig.source,serviceConfig.environmentVariables','PATCH',
   {name,buildConfig:{source:{storageSource:source}},serviceConfig:{environmentVariables:env}}));
  const after=await api(base+name);
  save('rc006-deployed-revision.txt',after.serviceConfig.revision);
  if(after.state!=='ACTIVE'||!sameSettings(after,current)||!equal(after.serviceConfig.environmentVariables,env))
   throw Error('Post-deployment mismatch; inspect private state');
  console.log(JSON.stringify({deployedRevision:after.serviceConfig.revision,environmentVerified:true,sourceHash:hash(candidate)}));
 }
}else if(mode==='--repair'){
 const baseline=json('rc006-pre-activation.json');
 const deployed=read('rc006-deployed-revision.txt').toString().trim();
 if(current.serviceConfig.revision!==deployed||!sameSettings(current,baseline)||
  !equal(current.serviceConfig.environmentVariables,proposed(baseline.serviceConfig.environmentVariables)))
  throw Error('Repair baseline changed');
 const bytes=read('rc006-source.zip');
 if(hash(bytes)!==read('rc006-source-sha.txt').toString().trim())throw Error('Candidate source mismatch');
 const source=await upload(bytes);
 await wait(await api(base+name+'?updateMask=buildConfig.source','PATCH',
  {name,buildConfig:{source:{storageSource:source}}}));
 const after=await api(base+name);
 save('rc006-deployed-revision.txt',after.serviceConfig.revision);
 if(after.state!=='ACTIVE'||!sameSettings(after,baseline)||
  !equal(after.serviceConfig.environmentVariables,current.serviceConfig.environmentVariables))throw Error('Repair verification failed');
 console.log(JSON.stringify({repairedRevision:after.serviceConfig.revision,environmentVerified:true,sourceHash:hash(bytes)}));
}else{
 const baseline=json('rc006-pre-activation.json');
 const deployed=read('rc006-deployed-revision.txt').toString().trim();
 if(current.serviceConfig.revision!==deployed||!sameSettings(current,baseline)||
  !equal(current.serviceConfig.environmentVariables,proposed(baseline.serviceConfig.environmentVariables)))
  throw Error('Rollback baseline changed');
 const bytes=read('current-source.zip');
 if(hash(bytes)!=='217cddbb3beb0afc7a7774546bff871d105a2a82c096d1b4e532c4d07a5bcc64')throw Error('Rollback source mismatch');
 const source=await upload(bytes);
 await wait(await api(base+name+'?updateMask=buildConfig.source,serviceConfig.environmentVariables','PATCH',
  {name,buildConfig:{source:{storageSource:source}},serviceConfig:{environmentVariables:baseline.serviceConfig.environmentVariables}}));
 const after=await api(base+name);
 if(after.state!=='ACTIVE'||!sameSettings(after,baseline)||!equal(after.serviceConfig.environmentVariables,baseline.serviceConfig.environmentVariables))
  throw Error('Rollback verification failed');
 console.log(JSON.stringify({rolledBackRevision:after.serviceConfig.revision,environmentVerified:true}));
}
