// Opens public Google account enrollment through the existing before-create guard.
// Every snapshot and archive remains in a protected directory outside Git.
import {createRequire} from 'node:module';
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {resolve,relative,isAbsolute,join} from 'node:path';
import {gzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual as equal} from 'node:util';
import {validateRuntimeActivation,releaseGateEnabled} from '../functions/src/release-configuration.js';
import {publishedPolicies} from '../functions/src/accounts.js';

const mode=process.argv[2],dir=resolve(process.env.LSD_017_PRIVATE_DIR||'.'),root=resolve('.'),rel=relative(root,dir);
if(!['--preflight','--apply','--rollback'].includes(mode)||!process.env.LSD_017_PRIVATE_DIR||
 !existsSync(dir)||(!rel.startsWith('..')&&!isAbsolute(rel)))
 throw Error('Protected external directory and explicit action required');
const file=n=>join(dir,n),read=n=>readFileSync(file(n)),json=n=>JSON.parse(read(n));
const save=(n,v)=>writeFileSync(file(n),typeof v==='string'?v:JSON.stringify(v,null,2),{mode:0o600});
const hash=b=>createHash('sha256').update(b).digest('hex');
const project='lovelysirendigital-4efeb',region='us-central1';
const functionName=`projects/${project}/locations/${region}/functions/lovelysirenCompanyIdentityApi`;
const functionBase='https://cloudfunctions.googleapis.com/v2/';
const identityUrl=`https://identitytoolkit.googleapis.com/admin/v2/projects/${project}/config`;
const hostingSite='sites/lovelysiren-account',hostingBase='https://firebasehosting.googleapis.com/v1beta1/';
const require=createRequire(new URL('../functions/package.json',import.meta.url));
const {GoogleAuth}=require('google-auth-library');
const {initializeApp,applicationDefault}=require('firebase-admin/app');
const {getFirestore}=require('firebase-admin/firestore');
const auth=new GoogleAuth({scopes:['https://www.googleapis.com/auth/cloud-platform','https://www.googleapis.com/auth/firebase.hosting']});
const client=await auth.getClient(),db=getFirestore(initializeApp({projectId:project,credential:applicationDefault()}));
async function token(){return (await client.getAccessToken()).token;}
async function api(base,path,method='GET',body){
 const r=await fetch(base+path,{method,headers:{Authorization:`Bearer ${await token()}`,'x-goog-user-project':project,
  ...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(60000)});
 if(!r.ok)throw Error(`${method} ${path} returned ${r.status}`);return r.json();
}
async function getFunction(){return api(functionBase,functionName);}
async function getAuthConfig(){
 const r=await fetch(identityUrl,{headers:{Authorization:`Bearer ${await token()}`,'x-goog-user-project':project},signal:AbortSignal.timeout(30000)});
 if(!r.ok)throw Error(`Identity Platform config read returned ${r.status}`);return r.json();
}
async function patchAuthSignup(disabled){
 const url=identityUrl+'?updateMask=client.permissions.disabledUserSignup';
 const r=await fetch(url,{method:'PATCH',headers:{Authorization:`Bearer ${await token()}`,'x-goog-user-project':project,'Content-Type':'application/json'},
  body:JSON.stringify({client:{permissions:{disabledUserSignup:disabled}}}),signal:AbortSignal.timeout(30000)});
 if(!r.ok)throw Error(`Identity Platform signup setting returned ${r.status}`);return r.json();
}
async function waitOperation(op){
 for(let i=0;!op.done&&i<240;i++){await new Promise(r=>setTimeout(r,2500));op=await api(functionBase,op.name);}
 if(!op.done||op.error)throw Error('Function operation did not complete successfully');return op;
}
async function uploadSource(bytes){
 const u=await api(functionBase,`projects/${project}/locations/${region}/functions:generateUploadUrl`,'POST',{environment:'GEN_2'});
 if(!u.uploadUrl?.startsWith('https://')||!u.storageSource)throw Error('Invalid Cloud Functions upload response');
 const r=await fetch(u.uploadUrl,{method:'PUT',headers:{'Content-Type':'application/zip'},body:bytes,signal:AbortSignal.timeout(60000)});
 if(!r.ok)throw Error(`Function source upload returned ${r.status}`);return u.storageSource;
}
async function patchFunction(source,environment){
 const storageSource=await uploadSource(source);
 const mask='buildConfig.source,serviceConfig.environmentVariables';
 await waitOperation(await api(functionBase,functionName+'?updateMask='+encodeURIComponent(mask),'PATCH',
  {name:functionName,buildConfig:{source:{storageSource}},serviceConfig:{environmentVariables:environment}}));
 return getFunction();
}
async function currentHostingVersion(){return (await api(hostingBase,hostingSite+'/releases?pageSize=1')).releases?.[0]?.version?.name;}
async function listAll(version){
 const result=[];let page='';do{const q=await api(hostingBase,version+'/files?pageSize=1000'+(page?'&pageToken='+encodeURIComponent(page):''));
  result.push(...(q.files||[]));page=q.nextPageToken||'';}while(page);return result;
}
async function deployOnlyPage(expectedVersion){
 if(await currentHostingVersion()!==expectedVersion)throw Error('Account Hosting release changed');
 const prior=await api(hostingBase,expectedVersion);
 if(prior.status!=='FINALIZED')throw Error('Current account Hosting version is not finalized');
 const content=readFileSync(new URL('../staging/customer-017/public-create.html',import.meta.url));
 const compressed=gzipSync(content),digest=hash(compressed),files={'/account/create.html':digest};
 let op=await api(hostingBase,hostingSite+'/versions:clone','POST',{sourceVersion:expectedVersion,finalize:false});
 for(let i=0;!op.done&&i<60;i++){await new Promise(r=>setTimeout(r,1000));op=await api(hostingBase,op.name);}
 const version=op.response?.name;
 if(op.error||!version?.startsWith(hostingSite+'/versions/'))throw Error('Account Hosting clone failed');
 const cloned=await api(hostingBase,version);
 if(cloned.status!=='CREATED'||!equal(cloned.config,prior.config))throw Error('Hosting clone configuration mismatch');
 const populate=await api(hostingBase,version+':populateFiles','POST',{files});
 if(!populate.uploadUrl?.startsWith('https://upload-firebasehosting.googleapis.com/upload/'+version+'/files'))
  throw Error('Unexpected Firebase Hosting upload endpoint');
 for(const h of populate.uploadRequiredHashes||[]){
  if(h!==digest)throw Error('Hosting requested an unexpected content hash');
  const r=await fetch(populate.uploadUrl+'/'+h,{method:'POST',headers:{Authorization:`Bearer ${await token()}`,'Content-Type':'application/octet-stream'},
   body:compressed,signal:AbortSignal.timeout(60000)});
  if(!r.ok)throw Error(`Hosting upload returned ${r.status}`);
 }
 const finalized=await api(hostingBase,version+'?updateMask=status','PATCH',{status:'FINALIZED'});
 if(finalized.status!=='FINALIZED'||!equal(finalized.config,prior.config)||await currentHostingVersion()!==expectedVersion)
  throw Error('Hosting candidate failed pre-release checks');
 const release=await api(hostingBase,hostingSite+'/releases?versionName='+encodeURIComponent(version),'POST',
  {message:'Release 017 public Google account creation; invitation-only password signup removed'});
 return{version,release:release.name,previous:expectedVersion,sha256:hash(content)};
}
async function rollbackHosting(record){
 if(await currentHostingVersion()!==record.version)throw Error('Hosting rollback drift; current release changed');
 return api(hostingBase,hostingSite+'/releases?versionName='+encodeURIComponent(record.previous),'POST',
  {message:'Rollback Release 017 public account creation'});
}
function proposedEnvironment(before,now){
 const env=structuredClone(before.serviceConfig.environmentVariables),c=JSON.parse(env.COMPANY_RELEASE_CONFIG||'');
 if(c.projectId!==project||env.COMPANY_PUBLIC_ENROLLMENT_ENABLED!=='false')throw Error('Expected closed public enrollment baseline');
 c.publicEnrollmentAuthorization={mode:'public-enrollment',reference:'LSD-RELEASE-017',approvedAt:now,
  gates:['BASIC_IDENTITY_ENABLED','COMPANY_PUBLIC_ENROLLMENT_ENABLED'],
  termsVersion:c.policies?.termsVersion,privacyVersion:c.policies?.privacyVersion};
 env.COMPANY_RELEASE_CONFIG=JSON.stringify(c);env.COMPANY_PUBLIC_ENROLLMENT_ENABLED='true';
 const failures=validateRuntimeActivation(env,now);
 if(failures.length||!releaseGateEnabled(env,'COMPANY_PUBLIC_ENROLLMENT_ENABLED',now))
  throw Error('Public enrollment runtime validation failed: '+failures.join('; '));
 return env;
}
async function applyControl(before,after){
 const ref=db.doc('accountControls/basicIdentity');
 await db.runTransaction(async tx=>{const snap=await tx.get(ref);if(!snap.exists||!equal(snap.data(),before))throw Error('Basic identity control drift');
  tx.update(ref,{mode:after.mode,enrollmentApproved:after.enrollmentApproved,agePrivacyApproved:after.agePrivacyApproved,
   approvalReference:after.approvalReference,approvedAt:after.approvedAt});
  tx.create(db.collection('accountEnrollmentAudit').doc(),{action:'public-google-enrollment-activated',reference:after.approvalReference,
   at:after.approvedAt,providers:['google.com'],minimumAge:18,policyVersions:{terms:after.policy.termsVersion,privacy:after.policy.privacyVersion}});
 });
}
async function restoreControl(before,proposed){
 const ref=db.doc('accountControls/basicIdentity');
 await db.runTransaction(async tx=>{const snap=await tx.get(ref);if(!snap.exists||!equal(snap.data(),proposed))throw Error('Basic identity control changed; refusing to overwrite');
  tx.set(ref,before);
  tx.create(db.collection('accountEnrollmentAudit').doc(),{action:'public-google-enrollment-rolled-back',reference:'LSD-RELEASE-017',at:Date.now()});
 });
}
const sameRuntime=(a,b)=>a.serviceConfig.serviceAccountEmail===b.serviceConfig.serviceAccountEmail&&
 a.serviceConfig.ingressSettings===b.serviceConfig.ingressSettings&&a.buildConfig.entryPoint===b.buildConfig.entryPoint;

if(mode==='--preflight'){
 const beforeFunction=await getFunction(),beforeAuth=await getAuthConfig(),expectedFunction=json('current-before-public.json');
 if(!equal(beforeFunction,expectedFunction)||beforeFunction.state!=='ACTIVE'||
  beforeFunction.serviceConfig.serviceAccountEmail!=='lsd-company-api@lovelysirendigital-4efeb.iam.gserviceaccount.com')
  throw Error('Current company function differs from the freshly recorded protected baseline');
 const originalEnv=beforeFunction.serviceConfig.environmentVariables;
 const beforeControl=await db.doc('accountControls/basicIdentity').get();
 if(!beforeControl.exists)throw Error('Basic identity control is missing');
 const control=beforeControl.data();
 if(control.enabled!==true||control.mode!=='controlled-test'||control.enrollmentApproved===true||control.agePrivacyApproved===true)
  throw Error('Basic identity control is not the expected controlled-test baseline');
 publishedPolicies(control.policy,Date.now());
 const runtimeConfig=JSON.parse(originalEnv.COMPANY_RELEASE_CONFIG||'');
 if(control.policy.termsVersion!==runtimeConfig.policies?.termsVersion||control.policy.privacyVersion!==runtimeConfig.policies?.privacyVersion)
  throw Error('Published policy versions do not match the active runtime');
 if(beforeAuth.client?.permissions?.disabledUserSignup!==true||beforeAuth.client?.permissions?.disabledUserDeletion!==true||
  !beforeAuth.blockingFunctions?.triggers?.beforeCreate?.functionUri?.includes('lovelysirencompanybeforecreate'))
  throw Error('Identity Platform signup, deletion or before-create guard baseline is unexpected');
 const env=proposedEnvironment(beforeFunction,Date.now());
 const afterControl={...control,mode:'production-approved',enrollmentApproved:true,agePrivacyApproved:true,
  approvalReference:'LSD-RELEASE-017',approvedAt:Date.now()};
 const version=await currentHostingVersion();
 if(!version?.startsWith(hostingSite+'/versions/'))throw Error('Account Hosting release unavailable');
 const remote=(await listAll(version)).find(f=>f.path==='/account/create.html');
 if(!remote)throw Error('The live account create page is missing from the current Hosting version');
 const original=read('original-create.html'),page=readFileSync(new URL('../staging/customer-017/public-create.html',import.meta.url));
 if(hash(gzipSync(original))!==remote.hash||!original.toString().includes('Private invitation')||
  page.includes(Buffer.from('Private invitation'))||!page.includes(Buffer.from('Continue with Google')))
  throw Error('Live page no longer matches the protected baseline snapshot');
 const source=read('public-enrollment-source.zip');
 if(hash(source)!==read('public-enrollment-source.sha256').toString().trim())throw Error('Runtime source archive hash mismatch');
 const plan={reference:'LSD-RELEASE-017',baselineRevision:beforeFunction.serviceConfig.revision,
  baselineFunction:beforeFunction,baselineAuth:beforeAuth,baselineControl:control,proposedControl:afterControl,
  proposedEnvironment:env,baselineHostingVersion:version,baselineHostingFileHash:remote.hash,
  publicPageSha256:hash(page),sourceSha256:hash(source),preparedAt:Date.now()};
 save('public-enrollment-plan.json',plan);
 console.log(JSON.stringify({preflight:'PASS',revision:plan.baselineRevision,signupCurrentlyDisabled:true,
  beforeCreateGuard:'present',deletionControl:'preserved',publicPageOnly:true,accountControl:'controlled-test',
  proposedMode:'production-approved',rtaAndPurchaseGates:'unchanged',publicSignupProvider:'Google'}));
}else if(mode==='--apply'){
 const plan=json('public-enrollment-plan.json'),currentFunction=await getFunction(),currentAuth=await getAuthConfig();
 const currentControl=await db.doc('accountControls/basicIdentity').get();
 if(currentFunction.serviceConfig.revision!==plan.baselineRevision||!equal(currentFunction,plan.baselineFunction)||
  !equal(currentAuth,plan.baselineAuth)||!currentControl.exists||!equal(currentControl.data(),plan.baselineControl)||
  await currentHostingVersion()!==plan.baselineHostingVersion)throw Error('Live baseline changed after preflight');
 const host=await deployOnlyPage(plan.baselineHostingVersion);save('public-enrollment-hosting-release.json',host);
 try{
  await applyControl(plan.baselineControl,plan.proposedControl);
  const deployed=await patchFunction(read('public-enrollment-source.zip'),plan.proposedEnvironment);
  if(deployed.state!=='ACTIVE'||!sameRuntime(deployed,plan.baselineFunction)||
   !equal(deployed.serviceConfig.environmentVariables,plan.proposedEnvironment))throw Error('Public enrollment API revision failed verification');
  save('public-enrollment-revision.txt',deployed.serviceConfig.revision);
  await patchAuthSignup(false);
  const authResult=await getAuthConfig();
  if(authResult.client?.permissions?.disabledUserSignup===true||authResult.client?.permissions?.disabledUserDeletion!==true||
   authResult.blockingFunctions?.triggers?.beforeCreate?.functionUri!==plan.baselineAuth.blockingFunctions.triggers.beforeCreate.functionUri)
   throw Error('Identity Platform signup setting or blocking hook failed verification');
  save('public-enrollment-result.json',{reference:plan.reference,revision:deployed.serviceConfig.revision,
   hosting:host,signupDisabled:false,beforeCreatePreserved:true,accountDeletionDisabled:true,completedAt:Date.now()});
  console.log(JSON.stringify({activated:true,revision:deployed.serviceConfig.revision,hostingVersion:host.version,
   publicGoogleSignup:true,passwordSelfRegistration:false,privatePasswordInvitations:'backend-only',unrelatedGates:'unchanged'}));
 }catch(error){
  try{
   const active=await getAuthConfig();if(active.client?.permissions?.disabledUserSignup!==true)await patchAuthSignup(true);
   const live=await getFunction();if(live.serviceConfig.revision!==plan.baselineRevision)
    await patchFunction(read('current-before-public.zip'),plan.baselineFunction.serviceConfig.environmentVariables);
   const c=await db.doc('accountControls/basicIdentity').get();
   if(c.exists&&equal(c.data(),plan.proposedControl))await restoreControl(plan.baselineControl,plan.proposedControl);
   if(await currentHostingVersion()===host.version)await rollbackHosting(host);
  }catch(rollbackError){save('public-enrollment-rollback-error.txt',String(rollbackError));}
  throw error;
 }
}else{
 const plan=json('public-enrollment-plan.json'),host=json('public-enrollment-hosting-release.json');
 const active=await getAuthConfig();if(active.client?.permissions?.disabledUserSignup!==true)await patchAuthSignup(true);
 const live=await getFunction(),deployed=read('public-enrollment-revision.txt').toString().trim();
 if(live.serviceConfig.revision!==deployed)throw Error('Function rollback drift; signup has been closed');
 await patchFunction(read('current-before-public.zip'),plan.baselineFunction.serviceConfig.environmentVariables);
 await restoreControl(plan.baselineControl,plan.proposedControl);
 await rollbackHosting(host);
 const finalAuth=await getAuthConfig(),finalFn=await getFunction();
 if(finalAuth.client?.permissions?.disabledUserSignup!==true||finalFn.serviceConfig.environmentVariables.COMPANY_PUBLIC_ENROLLMENT_ENABLED!=='false')
  throw Error('Rollback verification failed');
 console.log(JSON.stringify({rolledBack:true,revision:finalFn.serviceConfig.revision,signupDisabled:true,
  auditHistoryPreserved:true,accountDataPreserved:true}));
}
