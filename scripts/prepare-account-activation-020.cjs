// Produces an unbound, local-only package for the proposed company project.
// It creates no Firebase resources and performs no cloud writes.
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const root=path.resolve(__dirname,'..');
const base=require('./prepare-account-activation-019.cjs');
function sha(file){return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');}
function build(){
 const folder=base.build();
 if(!folder.startsWith(path.join(root,'work')+path.sep))throw Error('Review artifact escaped ignored work directory');
 const config=JSON.parse(fs.readFileSync(path.join(root,'firebase.account-company.template.json'),'utf8'));
 const configPath=path.join(folder,'firebase.account-020.review.json');
 fs.writeFileSync(configPath,JSON.stringify(config,null,2)+'\n');
 const envPath=path.join(folder,'functions-account','.env.lovelysiren-project.example');
 fs.writeFileSync(envPath,[
  '# Copy to functions/.env.<actual-company-project-id> only after project ID confirmation.',
  'LOVELYSIREN_FIREBASE_PROJECT_ID=',
  'ACCOUNT_DATABASE_URL=',
  'ACCOUNT_DATABASE_INSTANCE_ID=',
  'ACCOUNT_API_SERVICE_ACCOUNT=',
  'ACCOUNT_AUTH_GUARD_SERVICE_ACCOUNT=',
  'ACCOUNT_TEST_API_ENABLED=false',
  'IDENTITY_RESOLVER_ENABLED=false',
  'IDENTITY_SERVICE_AUDIENCE=',
  'IDENTITY_SERVICE_CALLERS=[]',
  ''
 ].join('\n'));
 const sourceRoot=path.join(folder,'functions-account');
 const hashes={};
 function collect(dir,rel=''){for(const entry of fs.readdirSync(dir,{withFileTypes:true})){if(entry.name.startsWith('.env')||entry.name==='node_modules'||entry.name==='.git'||entry.name.endsWith('.log'))continue;const file=path.join(dir,entry.name),name=path.posix.join(rel,entry.name);if(entry.isDirectory())collect(file,name);else hashes[name]=sha(file);}}
 collect(sourceRoot);
 const manifest={
  pass:'LSD-ACCOUNT-020',status:'REVIEW ONLY — UNBOUND; no cloud resources, billing, Auth settings or services changed',
  branch:'lsd-account-company-activation-020',baseBranch:'lsd-account-final-security-019',baseCommit:'394046e37c3dc53cfe37f3d30f42512454d9fa5c',
  preferredProjectId:'lovelysiren-digital',projectIdConfirmed:false,projectCreated:false,
  config:'firebase.account-020.review.json',sourceTemplate:'firebase.account-company.template.json',targets:{database:'unbound company-account',hosting:'unbound account-only preview site'},
  authentication:{builtInEndUserSignupRestriction:'disabledUserSignup=true; affects all company-project client sign-up providers',disabledUserDeletion:true,invitationProvisioning:'Firebase Admin SDK server only',blockingFunctions:['lovelysirenBeforeUserCreated','lovelysirenBeforeUserSignedIn'],emailPasswordEnabled:false,googleCompanyEnrollmentEnabled:false,rtaGoogleAuth:'unchanged in separate RTA project'},
  runtime:{minimumInstances:0,maximumInstances:1,apiServiceAccount:'unbound; must be created in company project',guardServiceAccount:'unbound; must be created in company project',authPermissions:['firebaseauth.users.create','firebaseauth.users.get'],databaseAccess:'rules-limited Admin SDK identity overrides only; no RTDB IAM role or service-account key; validate actual runtime access before activation'},
  database:{instanceId:null,url:null,projectId:null,rules:'account-database-staging.review.rules.json',rtaDefaultTarget:false,liveIsolationProof:false},
  rtaIntegration:{identity:'separate project UIDs; no email matching',canonicalId:'server-created lsid_ mapping after authenticated cross-project link',rtaSourceModified:false,adapter:'required; not implemented in this website pass'},
  cost:{monthlyBudgetAlertUsd:10,alertOnly:true,hardSpendCap:false,billingChanged:false,functionsMinInstances:0,functionsMaxInstances:1,multiplayerActivated:false},
  gates:{publicRegistration:false,accountApi:false,identityResolver:false,googleEnrollment:false,billing:false,cloudWrites:false},
  files:{firebaseConfigSha256:sha(configPath),runtimeEnvTemplateSha256:sha(envPath),sourceSha256:hashes}
 };
 fs.writeFileSync(path.join(folder,'account-activation-020-manifest.review.json'),JSON.stringify(manifest,null,2)+'\n');
 console.log(JSON.stringify({artifact:folder,config:manifest.config,projectBound:false,activation:'off',cloudWrites:false}));
 return folder;
}
module.exports={build};
if(require.main===module)build();
