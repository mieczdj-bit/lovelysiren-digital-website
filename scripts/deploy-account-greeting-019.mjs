// Deploy only the customer dashboard greeting bundle to the existing account site.
import {createRequire} from 'node:module';
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {resolve,relative,isAbsolute,join} from 'node:path';
import {gzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual as equal} from 'node:util';
const mode=process.argv[2],root=resolve('.'),dir=resolve(process.env.LSD_019_PRIVATE_DIR||''),rel=relative(root,dir);
if(!['--preflight','--apply','--rollback'].includes(mode)||!process.env.LSD_019_PRIVATE_DIR||!existsSync(dir)||
 (!rel.startsWith('..')&&!isAbsolute(rel)))throw Error('Protected external Release 019 directory and explicit action required');
const file=n=>join(dir,n),save=(n,v)=>writeFileSync(file(n),JSON.stringify(v,null,2),{mode:0o600}),json=n=>JSON.parse(readFileSync(file(n),'utf8'));
const hash=b=>createHash('sha256').update(b).digest('hex'),site='sites/lovelysiren-account';
const require=createRequire(new URL('../functions/package.json',import.meta.url)),{GoogleAuth}=require('google-auth-library');
const auth=await new GoogleAuth({scopes:['https://www.googleapis.com/auth/firebase.hosting','https://www.googleapis.com/auth/cloud-platform']}).getClient();
async function token(){const t=await auth.getAccessToken();if(!t.token)throw Error('Cloud ADC token unavailable');return t.token;}
async function api(path,method='GET',body){const r=await fetch('https://firebasehosting.googleapis.com/v1beta1/'+path,{method,headers:{Authorization:'Bearer '+await token(),'x-goog-user-project':'lovelysirendigital-4efeb',...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(60000)});if(!r.ok)throw Error(method+' Hosting API returned HTTP '+r.status);return r.json();}
async function live(){return(await api(site+'/releases?pageSize=1')).releases?.[0]?.version?.name;}
async function releaseVersion(version,message){return api(site+'/releases?versionName='+encodeURIComponent(version),'POST',{message});}
if(mode==='--preflight'){
 const version=await live();if(version!=='sites/lovelysiren-account/versions/3e9b84fe9fb29dbd')throw Error('Account Hosting baseline changed');
 const v=await api(version);if(v.status!=='FINALIZED')throw Error('Account Hosting baseline is not finalized');
 save('release019-plan.json',{baselineVersion:version,config:v.config,preparedAt:Date.now()});
 console.log(JSON.stringify({preflight:'PASS',baselineVersion:version,target:'/account/customer-dashboard.js',otherFiles:'unchanged'}));
}else if(mode==='--apply'){
 const plan=json('release019-plan.json');if(await live()!==plan.baselineVersion)throw Error('Hosting baseline changed after preflight');
 const baseline=await api(plan.baselineVersion);if(!equal(baseline.config,plan.config))throw Error('Hosting baseline configuration changed');
 const version=await api(site+'/versions:clone','POST',{sourceVersion:plan.baselineVersion,finalize:false});
 let op=version;for(let i=0;!op.done&&i<60;i++){await new Promise(r=>setTimeout(r,1000));op=await api(op.name);}
 const candidate=op.response?.name;if(op.error||!candidate?.startsWith(site+'/versions/'))throw Error('Hosting clone failed');
 const clone=await api(candidate);if(clone.status!=='CREATED'||!equal(clone.config,plan.config))throw Error('Hosting clone config mismatch');
 const bytes=gzipSync(readFileSync(resolve('../customer-completion-012-overlay/customer-dashboard.js'))),digest=hash(bytes);
 const fill=await api(candidate+':populateFiles','POST',{files:{'/account/customer-dashboard.js':digest}});
 if(!fill.uploadUrl?.startsWith('https://upload-firebasehosting.googleapis.com/upload/'+candidate+'/files'))throw Error('Unexpected Hosting upload endpoint');
 for(const requested of fill.uploadRequiredHashes||[]){if(requested!==digest)throw Error('Unexpected requested asset hash');
  const r=await fetch(fill.uploadUrl+'/'+digest,{method:'POST',headers:{Authorization:'Bearer '+await token(),'Content-Type':'application/octet-stream'},body:bytes,signal:AbortSignal.timeout(60000)});if(!r.ok)throw Error('Dashboard bundle upload failed');}
 const finalized=await api(candidate+'?updateMask=status','PATCH',{status:'FINALIZED'});
 if(finalized.status!=='FINALIZED'||!equal(finalized.config,plan.config)||await live()!==plan.baselineVersion)throw Error('Hosting release precondition failed');
 const released=await releaseVersion(candidate,'Release 019 customer-named account greeting');
 save('release019-result.json',{baselineVersion:plan.baselineVersion,hostingVersion:candidate,release:released.name,sha256:hash(readFileSync(resolve('../customer-completion-012-overlay/customer-dashboard.js'))),completedAt:Date.now()});
 console.log(JSON.stringify({deployed:true,hostingVersion:candidate,path:'/account/customer-dashboard.js',configUnchanged:true}));
}else{
 const result=json('release019-result.json');if(await live()!==result.hostingVersion)throw Error('Hosting rollback drift; refusing to overwrite');
 await releaseVersion(result.baselineVersion,'Rollback Release 019 account greeting');
 if(await live()!==result.baselineVersion)throw Error('Hosting rollback verification failed');
 console.log(JSON.stringify({rolledBack:true,hostingVersion:result.baselineVersion}));
}
