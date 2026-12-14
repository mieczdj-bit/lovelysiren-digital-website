// Build a local, ignored review package for the reconciled Pass 018 source.
// It never binds cloud resource IDs, changes Firebase, or enables account gates.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..');
function copyTree(from,to){
 for(const entry of fs.readdirSync(from,{withFileTypes:true})){
  if(entry.name==='.git'||entry.name==='node_modules'||entry.name.startsWith('.env')||entry.name.endsWith('.log'))continue;
  const source=path.join(from,entry.name),target=path.join(to,entry.name);
  if(entry.isDirectory()){fs.mkdirSync(target,{recursive:true});copyTree(source,target);}else fs.copyFileSync(source,target);
 }
}
function hashFile(file){return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');}
function build(){
 const folder=require('./prepare-staging-007.cjs').build();
 const functionsSource=path.join(root,'functions'),functionsTarget=path.join(folder,'functions-account');
 if(!folder.startsWith(path.join(root,'work')+path.sep))throw Error('Review package escaped ignored work directory');
 fs.rmSync(functionsTarget,{recursive:true,force:true});fs.mkdirSync(functionsTarget,{recursive:true});copyTree(functionsSource,functionsTarget);
 const rulesSource=path.join(root,'firebase/account-database-staging.review.rules.json');
 const rulesTarget=path.join(folder,'account-database-staging.review.rules.json');fs.copyFileSync(rulesSource,rulesTarget);
 const registry=JSON.parse(fs.readFileSync(path.join(root,'legal/policy-versions.json'),'utf8'));
 for(const doc of [registry.websiteTerms,registry.websitePrivacy])if(doc.status!=='published'||doc.publicationApproved!==true||!doc.contentSha256)throw Error('Current published Website policies are required');
 const config={functions:[{source:'functions-account',codebase:'lovelysiren-account-activation-018',ignore:['node_modules','.git','.env*','*.log']}],database:[{target:'account-staging',rules:'account-database-staging.review.rules.json'}],hosting:[{target:'account-staging',public:'public',ignore:['firebase.account-018.json','.*','**/.*','**/node_modules/**','**/*.map'],headers:[{source:'**',headers:[{key:'X-Robots-Tag',value:'noindex, nofollow'},{key:'X-Content-Type-Options',value:'nosniff'}]}]}]};
 const rollback={database:[{target:'account-staging',rules:'account-database-staging.deny-all.rollback.json'}]};
 const deny={rules:{'.read':false,'.write':false}};
 const controls={status:'REVIEW ONLY — NOT ACTIVE',serviceEnabled:false,registrationEnabled:false,googleEnrollmentEnabled:false,googleLinkingEnabled:false,identityResolutionEnabled:false,contactDeliveryEnabled:false,marketingSendingEnabled:false,deletionEnabled:false,apiEnvironmentGate:'ACCOUNT_TEST_API_ENABLED=false',targets:{hosting:'unbound account-staging',database:'unbound account-staging'},accountDatabaseRequired:true,rtaDefaultDatabaseTarget:false,policies:{terms:{documentId:registry.websiteTerms.documentId,sha256:registry.websiteTerms.contentSha256},websitePrivacy:{documentId:registry.websitePrivacy.documentId,sha256:registry.websitePrivacy.contentSha256}}};
 const writes={
  'firebase.account-018.json':config,
  'firebase.account-018.rollback.json':rollback,
  'account-database-staging.deny-all.rollback.json':deny,
  'account-activation-018-controls.review.json':controls,
  'functions-account/.env.road-trip-arcade.example':'# Replace with the exact approved isolated RTDB URL before any separately authorized staging deploy.\nACCOUNT_DATABASE_URL=\nACCOUNT_TEST_API_ENABLED=false\nIDENTITY_RESOLVER_ENABLED=false\nIDENTITY_SERVICE_AUDIENCE=\nIDENTITY_SERVICE_CALLERS=[]'
 };
 for(const [name,value]of Object.entries(writes))fs.writeFileSync(path.join(folder,name),typeof value==='string'?value+'\n':JSON.stringify(value,null,2)+'\n');
 const deploymentEnv=path.join(functionsTarget,'.env.road-trip-arcade');
 if(fs.existsSync(deploymentEnv))throw Error('Private deployment environment must not be copied into the review artifact');
 const files={};
 function collect(dir,prefix=''){for(const name of fs.readdirSync(dir)){const full=path.join(dir,name),relative=path.join(prefix,name).replaceAll('\\','/');if(fs.statSync(full).isDirectory())collect(full,relative);else if(!name.startsWith('.env'))files[relative]={bytes:fs.statSync(full).size,sha256:hashFile(full)};}}
 collect(functionsTarget);
 const pkg=JSON.parse(fs.readFileSync(path.join(functionsTarget,'package.json'),'utf8'));
 if(pkg.engines?.node!=='22')throw Error('Function candidate must pin Node 22');
 const index=fs.readFileSync(path.join(functionsTarget,'src/index.js'),'utf8');
 if(!index.includes("ACCOUNT_TEST_API_ENABLED!=='true'")||!index.includes("serviceAccount:'lovelysiren-accounts-staging@road-trip-arcade.iam.gserviceaccount.com'")||!index.includes('databaseAuthVariableOverride:{uid:accountDatabaseServiceUid}'))throw Error('Current runtime boundary or disabled gate is missing');
 const exports=[...index.matchAll(/export const (\w+)\s*=/g)].map(x=>x[1]);
 for(const match of index.matchAll(/export \{([^}]+)\} from ['"]\.\/auth-blocking\.js['"]/g))exports.push(...match[1].split(',').map(name=>name.trim()).filter(Boolean));
 const manifest={status:'LOCAL REVIEW ONLY — NOT DEPLOYABLE UNTIL SEPARATE APPROVAL AND RESOURCE BINDING',baseProduction:'85ccbd6473ecca8ecfbf710c951faed08e5f4d12',source:'current Pass 018/019 branch functions/ plus public static allowlist',targets:controls.targets,functions:{codebase:'lovelysiren-account-activation-018',exports:exports.sort(),node:pkg.engines.node,accountApiGate:'false',proposedRuntimeServiceAccount:'lovelysiren-accounts-staging@road-trip-arcade.iam.gserviceaccount.com',serviceAccountExists:false,requiredDedicatedAccountDatabase:true},hosting:{noindex:true,siteId:null,channel:'lovelysiren-account-test',expires:'7 days'},database:{instanceId:null,isolated:true,rtaDefaultDatabaseTarget:false,rollback:'deny-all rules lock; no data wipe'},policies:controls.policies,activationControls:controls,sourceFiles:files,reviewFiles:Object.fromEntries(Object.keys(writes).filter(k=>!k.endsWith('.env.road-trip-arcade.example')).map(name=>[name,{sha256:hashFile(path.join(folder,name))}]))};
 fs.writeFileSync(path.join(folder,'account-activation-018-manifest.json'),JSON.stringify(manifest,null,2)+'\n');
 console.log(JSON.stringify({artifact:folder,functions:manifest.functions.exports,hostingTarget:'unbound account-staging',databaseTarget:'unbound account-staging',activation:'off',cloudChanges:false}));return folder;
}
module.exports={build};if(require.main===module)build();
