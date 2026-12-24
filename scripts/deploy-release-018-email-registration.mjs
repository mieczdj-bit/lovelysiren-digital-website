// Release 018: publish LSD email/password creation and preserve Google login.
// Private snapshots and rollback artifacts are always stored outside Git.
import {createRequire} from 'node:module';
import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs';
import {resolve,relative,isAbsolute,join} from 'node:path';
import {gzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual as equal} from 'node:util';

const mode=process.argv[2],root=resolve('.'),dir=resolve(process.env.LSD_018_PRIVATE_DIR||''),rel=relative(root,dir);
if(!['--preflight','--apply','--rollback'].includes(mode)||!process.env.LSD_018_PRIVATE_DIR||
 !existsSync(dir)||(!rel.startsWith('..')&&!isAbsolute(rel)))throw Error('Protected external Release 018 directory and explicit action required');
const file=n=>join(dir,n),read=n=>readFileSync(file(n)),json=n=>JSON.parse(read(n));
const save=(n,v)=>writeFileSync(file(n),typeof v==='string'?v:JSON.stringify(v,null,2),{mode:0o600});
const hash=b=>createHash('sha256').update(b).digest('hex');
const project='lovelysirendigital-4efeb',region='us-central1',site='sites/lovelysiren-account';
const functionName=`projects/${project}/locations/${region}/functions/lovelysirenCompanyIdentityApi`;
const functionBase='https://cloudfunctions.googleapis.com/v2/',hostingBase='https://firebasehosting.googleapis.com/v1beta1/';
const identityUrl=`https://identitytoolkit.googleapis.com/admin/v2/projects/${project}/config`;
const require=createRequire(new URL('../functions/package.json',import.meta.url));
const {GoogleAuth}=require('google-auth-library');
const auth=await new GoogleAuth({scopes:['https://www.googleapis.com/auth/cloud-platform','https://www.googleapis.com/auth/firebase.hosting']}).getClient();
async function token(){const t=await auth.getAccessToken();if(!t.token)throw Error('Cloud ADC token unavailable');return t.token;}
async function api(base,path,method='GET',body){
 const r=await fetch(base+path,{method,headers:{Authorization:`Bearer ${await token()}`,'x-goog-user-project':project,
  ...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(60000)});
 if(!r.ok)throw Error(`${method} ${path} returned HTTP ${r.status}`);return r.json();
}
async function getFunction(){return api(functionBase,functionName);}
async function getAuth(){const r=await fetch(identityUrl,{headers:{Authorization:`Bearer ${await token()}`,'x-goog-user-project':project},signal:AbortSignal.timeout(30000)});
 if(!r.ok)throw Error(`Identity Platform config read returned HTTP ${r.status}`);return r.json();}
async function liveVersion(){return(await api(hostingBase,site+'/releases?pageSize=1')).releases?.[0]?.version?.name;}
async function waitOperation(op){for(let i=0;!op.done&&i<240;i++){await new Promise(r=>setTimeout(r,2500));op=await api(functionBase,op.name);}
 if(!op.done||op.error)throw Error('Cloud Function operation did not complete');return op;}
async function uploadSource(bytes){const u=await api(functionBase,`projects/${project}/locations/${region}/functions:generateUploadUrl`,'POST',{environment:'GEN_2'});
 if(!u.uploadUrl?.startsWith('https://')||!u.storageSource)throw Error('Invalid Cloud Functions upload response');
 const r=await fetch(u.uploadUrl,{method:'PUT',headers:{'Content-Type':'application/zip'},body:bytes,signal:AbortSignal.timeout(60000)});
 if(!r.ok)throw Error(`Source upload returned HTTP ${r.status}`);return u.storageSource;}
async function deploySource(bytes){const storageSource=await uploadSource(bytes);
 await waitOperation(await api(functionBase,functionName+'?updateMask='+encodeURIComponent('buildConfig.source'),'PATCH',
  {name:functionName,buildConfig:{source:{storageSource}}}));return getFunction();}
async function filesFor(version){let result=[],page='';do{const r=await api(hostingBase,version+'/files?pageSize=1000'+(page?'&pageToken='+encodeURIComponent(page):''));
 result.push(...(r.files||[]));page=r.nextPageToken||'';}while(page);return result;}
async function deployHosting(expected){
 if(await liveVersion()!==expected)throw Error('Account Hosting baseline changed before release');
 const prior=await api(hostingBase,expected);if(prior.status!=='FINALIZED')throw Error('Account Hosting baseline is not finalized');
 const local=resolve('work/release-009c-customer/account');
 const targets=['create.html','sign-in.html','controlled.js'];const uploads=new Map(),files={};
 for(const name of targets){const content=gzipSync(readFileSync(join(local,name))),digest=hash(content);files['/account/'+name]=digest;uploads.set(digest,content);}
 let op=await api(hostingBase,site+'/versions:clone','POST',{sourceVersion:expected,finalize:false});
 for(let i=0;!op.done&&i<60;i++){await new Promise(r=>setTimeout(r,1000));op=await api(hostingBase,op.name);}
 const version=op.response?.name;if(op.error||!version?.startsWith(site+'/versions/'))throw Error('Account Hosting clone failed');
 const cloned=await api(hostingBase,version);if(cloned.status!=='CREATED'||!equal(cloned.config,prior.config))throw Error('Hosting clone configuration changed');
 const pop=await api(hostingBase,version+':populateFiles','POST',{files});
 if(!pop.uploadUrl?.startsWith('https://upload-firebasehosting.googleapis.com/upload/'+version+'/files'))throw Error('Unexpected Hosting upload URL');
 for(const digest of pop.uploadRequiredHashes||[]){const content=uploads.get(digest);if(!content)throw Error('Hosting requested an unprepared hash');
  const r=await fetch(pop.uploadUrl+'/'+digest,{method:'POST',headers:{Authorization:`Bearer ${await token()}`,'Content-Type':'application/octet-stream'},body:content,signal:AbortSignal.timeout(60000)});
  if(!r.ok)throw Error(`Hosting file upload returned HTTP ${r.status}`);}
 const finalized=await api(hostingBase,version+'?updateMask=status','PATCH',{status:'FINALIZED'});
 if(finalized.status!=='FINALIZED'||!equal(finalized.config,prior.config)||await liveVersion()!==expected)throw Error('Hosting candidate failed pre-release checks');
 const release=await api(hostingBase,site+'/releases?versionName='+encodeURIComponent(version),'POST',
  {message:'Release 018 LSD email and password account creation; Google remains available at sign-in'});
 return{version,release:release.name,previous:expected,files:Object.keys(files)};
}
async function rollbackHosting(record){if(await liveVersion()!==record.version)throw Error('Hosting rollback drift; current release changed');
 return api(hostingBase,site+'/releases?versionName='+encodeURIComponent(record.previous),'POST',{message:'Rollback Release 018 account creation flow'});}
function sameRuntime(a,b){return a.serviceConfig.serviceAccountEmail===b.serviceConfig.serviceAccountEmail&&
 a.serviceConfig.ingressSettings===b.serviceConfig.ingressSettings&&a.buildConfig.entryPoint===b.buildConfig.entryPoint&&
 equal(a.serviceConfig.environmentVariables,b.serviceConfig.environmentVariables);}

if(mode==='--preflight'){
 const current=await getFunction(),identity=await getAuth(),version=await liveVersion();
 const baseline=json('release018-baseline.json');
 if(current.state!=='ACTIVE'||current.serviceConfig.revision!==baseline.revision||
  current.serviceConfig.serviceAccountEmail!==baseline.serviceAccount||version!==baseline.hostingVersion)
  throw Error('Production function or Hosting baseline differs from the reviewed snapshot');
 if(identity.client?.permissions?.disabledUserSignup===true||identity.client?.permissions?.disabledUserDeletion!==true||
  !identity.blockingFunctions?.triggers?.beforeCreate?.functionUri?.includes('lovelysirencompanybeforecreate'))
  throw Error('Existing signup, deletion or before-create controls differ from Release 017');
 const env=current.serviceConfig.environmentVariables;
 if(env.COMPANY_PUBLIC_ENROLLMENT_ENABLED!=='true'||env.PURCHASE_LINKS_ENABLED==='true'||env.COMPANY_REVIEWER_ACCESS_ENABLED==='true')
  throw Error('Public enrollment baseline or independent feature gates are unexpected');
 if(baseline.revision!==current.serviceConfig.revision||baseline.hostingVersion!==version)throw Error('Protected snapshot does not match live production');
 const pages=await filesFor(version),wanted=['/account/create.html','/account/sign-in.html','/account/controlled.js'];
 for(const path of wanted)if(!pages.some(f=>f.path===path))throw Error(`Live Hosting file missing: ${path}`);
 const plan={reference:'LSD-RELEASE-018',baselineRevision:current.serviceConfig.revision,baselineFunction:current,
  baselineAuth:identity,baselineHostingVersion:version,plannedAt:Date.now(),backendChange:'source-only',
  hostingPaths:wanted,authSettings:'unchanged',publicEnrollmentGate:'unchanged',rtaPurchaseReviewerGates:'unchanged'};
 save('release018-plan.json',plan);
 console.log(JSON.stringify({preflight:'PASS',revision:plan.baselineRevision,hosting:version,beforeCreate:'present',
  FirebaseClientSignup:'already enabled; unchanged',accountDeletion:'disabled; unchanged',apiEnvironment:'unchanged',paths:wanted}));
}else if(mode==='--apply'){
 const plan=json('release018-plan.json'),current=await getFunction(),identity=await getAuth();
 if(current.serviceConfig.revision!==plan.baselineRevision||!equal(current,plan.baselineFunction)||
  !equal(identity,plan.baselineAuth)||await liveVersion()!==plan.baselineHostingVersion)throw Error('Live baseline changed after preflight');
 const source=read('release018-source.zip'),sourceHash=hash(source);
 if(sourceHash!==read('release018-source.sha256').toString().trim())throw Error('Protected source archive hash mismatch');
 let hosting=null;
 try{
  const deployed=await deploySource(source);
  if(deployed.state!=='ACTIVE'||deployed.serviceConfig.revision===plan.baselineRevision||!sameRuntime(deployed,plan.baselineFunction))
   throw Error('New API revision failed scoped runtime verification');
  hosting=await deployHosting(plan.baselineHostingVersion);save('release018-hosting.json',hosting);
  const authAfter=await getAuth();
  if(!equal(authAfter,plan.baselineAuth))throw Error('Identity Platform settings changed unexpectedly');
  save('release018-result.json',{reference:plan.reference,revision:deployed.serviceConfig.revision,hosting,
   sourceSha256:sourceHash,authSettingsUnchanged:true,publicEnrollmentGateUnchanged:true,completedAt:Date.now()});
  console.log(JSON.stringify({activated:true,revision:deployed.serviceConfig.revision,hostingVersion:hosting.version,
   login:'email/password first, Google below',creation:'LSD email/password form',authSettings:'unchanged',otherGates:'unchanged'}));
 }catch(error){
  try{
   const live=await getFunction();if(live.serviceConfig.revision!==plan.baselineRevision)
    await deploySource(read('release018-active-source-before.zip'));
   const after=await getFunction();if(!sameRuntime(after,plan.baselineFunction))throw Error('Function source rollback did not preserve runtime');
   if(hosting&&await liveVersion()===hosting.version)await rollbackHosting(hosting);
  }catch(rollbackError){save('release018-rollback-error.txt',String(rollbackError));}
  throw error;
 }
}else{
 const plan=json('release018-plan.json'),host=json('release018-hosting.json'),result=json('release018-result.json');
 const current=await getFunction();if(current.serviceConfig.revision!==result.revision)throw Error('Function rollback drift; refusing to overwrite');
 await deploySource(read('release018-active-source-before.zip'));
 const restored=await getFunction();if(restored.state!=='ACTIVE'||!sameRuntime(restored,plan.baselineFunction))throw Error('Function rollback failed verification');
 await rollbackHosting(host);
 const authAfter=await getAuth();if(!equal(authAfter,plan.baselineAuth))throw Error('Identity Platform state changed during rollback');
 console.log(JSON.stringify({rolledBack:true,revision:restored.serviceConfig.revision,hostingRestored:host.previous,
  authSettingsUnchanged:true,accountDataPreserved:true}));
}
