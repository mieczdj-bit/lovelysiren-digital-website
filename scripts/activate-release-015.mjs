// Scoped company activation. Protected snapshots and source archives stay outside Git.
import {createRequire} from 'node:module';
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {resolve,relative,join,isAbsolute} from 'node:path';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual as equal} from 'node:util';
import {validateRuntimeActivation} from '../functions/src/release-configuration.js';
const require=createRequire(new URL('../functions/package.json',import.meta.url));
const {GoogleAuth}=require('google-auth-library');
const {initializeApp,applicationDefault}=require('firebase-admin/app');
const {getFirestore}=require('firebase-admin/firestore');
const mode=process.argv[2],dir=resolve(process.env.LSD_015_PRIVATE_DIR||'.'),root=resolve('.');
const rel=relative(root,dir);
if(!['--preflight','--apply','--rollback'].includes(mode)||!process.env.LSD_015_PRIVATE_DIR||
 !existsSync(dir)||(!rel.startsWith('..')&&!isAbsolute(rel)))throw Error('Protected external directory and explicit action required');
const file=n=>join(dir,n),read=n=>readFileSync(file(n)),json=n=>JSON.parse(read(n));
const save=(n,v)=>writeFileSync(file(n),typeof v==='string'?v:JSON.stringify(v,null,2),{mode:0o600});
const hash=b=>createHash('sha256').update(b).digest('hex');
const project='lovelysirendigital-4efeb',name='projects/'+project+'/locations/us-central1/functions/lovelysirenCompanyIdentityApi';
const base='https://cloudfunctions.googleapis.com/v2/',revision='lovelysirencompanyidentityapi-00015-cex';
const auth=await new GoogleAuth({scopes:['https://www.googleapis.com/auth/cloud-platform']}).getClient();
const db=getFirestore(initializeApp({projectId:project,credential:applicationDefault()}));
async function api(url,method='GET',body){
 const r=await fetch(url,{method,headers:{Authorization:'Bearer '+(await auth.getAccessToken()).token,
  'x-goog-user-project':project,...(body?{'Content-Type':'application/json'}:{})},
  ...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(60000)});
 if(!r.ok)throw Error(method+' HTTP '+r.status);return r.json();
}
async function wait(op){
 save('release015-operation.txt',op.name);
 for(let i=0;!op.done&&i<240;i++){await new Promise(r=>setTimeout(r,2500));op=await api(base+op.name);}
 if(!op.done||op.error)throw Error('Operation incomplete or failed; inspect private operation');
}
async function upload(bytes){
 const u=await api(base+'projects/'+project+'/locations/us-central1/functions:generateUploadUrl','POST',{environment:'GEN_2'});
 if(!u.uploadUrl?.startsWith('https://')||!u.storageSource)throw Error('Invalid upload response');
 const r=await fetch(u.uploadUrl,{method:'PUT',headers:{'Content-Type':'application/zip'},body:bytes,signal:AbortSignal.timeout(60000)});
 if(!r.ok)throw Error('Upload HTTP '+r.status);return u.storageSource;
}
const baseline=json('baseline-function.json'),original=baseline.serviceConfig.environmentVariables;
const catalog=JSON.parse(readFileSync(new URL('../functions/src/rta-achievements-v1.json',import.meta.url),'utf8'));
if(Object.keys(catalog).length!==18||Object.values(catalog).reduce((s,x)=>s+x.points,0)!==1500)
 throw Error('Catalog mismatch');
const refs=['features','productLinks'].map(k=>db.doc('accountControls/'+k));
function proposed(plan){
 const env=structuredClone(original),c=JSON.parse(env.COMPANY_RELEASE_CONFIG);
 c.activationAuthorization={reference:'LSD-RELEASE-015',expiresAt:plan.expiresAt,
  gates:['COMPANY_FEATURES_ENABLED','COMPANY_LINKS_ENABLED']};
 env.COMPANY_RELEASE_CONFIG=JSON.stringify(c);
 env.COMPANY_FEATURES_ENABLED='true';env.COMPANY_LINKS_ENABLED='true';env.COMPANY_RTA_LAUNCH_ENABLED='false';
 const errors=validateRuntimeActivation(env,Date.now(),{allowExpiredTemporary:mode==='--rollback'});
 if(errors.length)throw Error('Invalid proposed runtime: '+errors.join('; '));
 return env;
}
function controls(plan){
 const common={enabled:true,mode:'production-approved',productionApproval:{approved:true,reference:'LSD-RELEASE-015',expiresAt:plan.expiresAt},products:['rta']};
 return [{...common,achievements:catalog,stats:{},avatarCollections:[]},{...common}];
}
const sameRuntime=(a,b)=>a.serviceConfig.serviceAccountEmail===b.serviceConfig.serviceAccountEmail&&
 a.serviceConfig.ingressSettings===b.serviceConfig.ingressSettings&&a.buildConfig.entryPoint===b.buildConfig.entryPoint;
const live=await api(base+name);
if(live.state!=='ACTIVE'||!sameRuntime(live,baseline))throw Error('Function runtime changed');
if(hash(read('baseline-source.zip'))!=='2cb7a970aa6694f038dddd4a71fe77b28139f307d44a41e96a49dbc133eb8971')
 throw Error('Rollback source mismatch');
if(mode==='--preflight'){
 if(live.serviceConfig.revision!==revision||!equal(live.serviceConfig.environmentVariables,original))throw Error('Baseline changed');
 const permissions=['cloudfunctions.functions.get','cloudfunctions.functions.update','cloudfunctions.functions.sourceCodeSet'];
 const granted=await api(base+name+':testIamPermissions','POST',{permissions});
 if(permissions.some(p=>!granted.permissions?.includes(p)))throw Error('Function permissions missing');
 const snaps=await db.getAll(...refs);
 if(snaps.some(s=>s.exists))throw Error('Controls already exist; review required');
 const sourceHash=hash(read('release015-source.zip'));
 if(sourceHash!==read('release015-source-sha.txt').toString().trim())throw Error('Source hash mismatch');
 const plan={revision,sourceHash,approvedAt:Date.now(),expiresAt:Date.now()+30*86400000};
 proposed(plan);save('release015-plan.json',plan);
 console.log(JSON.stringify({preflight:'pass',revision,sourceHash,controlsAbsent:true,expiresAt:plan.expiresAt}));
}else{
 const plan=json('release015-plan.json'),env=proposed(plan),values=controls(plan);
 if(mode==='--apply'){
  if(live.serviceConfig.revision!==revision||!equal(live.serviceConfig.environmentVariables,original)||
   plan.expiresAt<=Date.now()||hash(read('release015-source.zip'))!==plan.sourceHash)throw Error('Preflight changed');
  await db.runTransaction(async tx=>{
   const snaps=await tx.getAll(...refs);if(snaps.some(s=>s.exists))throw Error('Controls changed');
   refs.forEach((r,i)=>tx.create(r,values[i]));
  });
  try{
   const source=await upload(read('release015-source.zip'));
   await wait(await api(base+name+'?updateMask=buildConfig.source,serviceConfig.environmentVariables','PATCH',
    {name,buildConfig:{source:{storageSource:source}},serviceConfig:{environmentVariables:env}}));
   const after=await api(base+name);
   save('release015-deployed-revision.txt',after.serviceConfig.revision);
   if(after.state!=='ACTIVE'||!sameRuntime(after,baseline)||!equal(after.serviceConfig.environmentVariables,env))
    throw Error('Post-deployment mismatch');
   console.log(JSON.stringify({deployedRevision:after.serviceConfig.revision,controlsCreated:true,environmentVerified:true}));
  }catch(e){
   await db.runTransaction(async tx=>{
    const snaps=await tx.getAll(...refs);
    snaps.forEach((s,i)=>{if(s.exists&&equal(s.data(),values[i]))tx.update(refs[i],{enabled:false});});
   });
   throw e;
  }
 }else{
  const deployed=read('release015-deployed-revision.txt').toString().trim();
  if(live.serviceConfig.revision!==deployed||!equal(live.serviceConfig.environmentVariables,env))throw Error('Rollback drift');
  await db.runTransaction(async tx=>{
   const snaps=await tx.getAll(...refs);
   if(snaps.some((s,i)=>!s.exists||!equal(s.data(),values[i])))throw Error('Control drift');
   refs.forEach(r=>tx.update(r,{enabled:false}));
  });
  const source=await upload(read('baseline-source.zip'));
  await wait(await api(base+name+'?updateMask=buildConfig.source,serviceConfig.environmentVariables','PATCH',
   {name,buildConfig:{source:{storageSource:source}},serviceConfig:{environmentVariables:original}}));
  const after=await api(base+name);
  if(after.state!=='ACTIVE'||!sameRuntime(after,baseline)||!equal(after.serviceConfig.environmentVariables,original))
   throw Error('Rollback verification failed');
  console.log(JSON.stringify({rolledBackRevision:after.serviceConfig.revision,controlsDisabled:true}));
 }
}
