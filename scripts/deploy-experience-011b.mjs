// Hosting-only release. No backend, IAM, OAuth or account changes.
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {gzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
const require=createRequire(new URL('../functions/package.json',import.meta.url));
const {GoogleAuth}=require('google-auth-library');
const site='sites/lovelysiren-account',baseline=site+'/versions/c9113bf60e283779';
const auth=await new GoogleAuth({scopes:['https://www.googleapis.com/auth/firebase.hosting','https://www.googleapis.com/auth/cloud-platform']}).getClient();
const headers={Authorization:'Bearer '+(await auth.getAccessToken()).token,'x-goog-user-project':'lovelysirendigital-4efeb'};
async function api(path,method='GET',body){
 const r=await fetch('https://firebasehosting.googleapis.com/v1beta1/'+path,{method,headers:{...headers,...(body?{'Content-Type':'application/json'}:{})},
  ...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(60000)});
 if(!r.ok)throw Error(method+' '+path.split('?')[0]+' HTTP '+r.status);return r.json();
}
const live=async()=>(await api(site+'/releases?pageSize=1')).releases?.[0]?.version?.name;
if(await live()!==baseline)throw Error('Live baseline changed');
const html=['index.html','sign-in.html','create.html','settings.html','forgot-password.html','verify-email.html','ecosystem.html'];
for(const name of html){
 const r=await fetch('https://account.lovelysirendigital.com/account/'+name,{cache:'no-store',signal:AbortSignal.timeout(30000)});
 if(!r.ok||(await r.text())!==readFileSync(resolve('staging/customer-experience-011b/baseline',name),'utf8'))throw Error('Live HTML changed: '+name);
}
if(!process.argv.includes('--apply')){console.log('PASS: live hosting and HTML baseline verified.');process.exit(0);}
const original=await api(baseline),files={},bytesByHash=new Map();
for(const name of [...html,'customer-dashboard.js','customer-nav.js','session-bridge.html','session-bridge.js','experience.css']){
 const bytes=gzipSync(readFileSync(resolve('work/customer-experience-011b-overlay/account',name)));
 const hash=createHash('sha256').update(bytes).digest('hex');files['/account/'+name]=hash;bytesByHash.set(hash,bytes);
}
let op=await api(site+'/versions:clone','POST',{sourceVersion:baseline,finalize:false});
for(let i=0;!op.done&&i<60;i++){await new Promise(r=>setTimeout(r,1000));op=await api(op.name);}
const version=op.response?.name;
if(op.error||!/^sites\/lovelysiren-account\/versions\/[a-z0-9]+$/.test(version||''))throw Error('Clone failed');
const clone=await api(version);
if(clone.status!=='CREATED'||!isDeepStrictEqual(clone.config,original.config))throw Error('Unexpected clone configuration');
const p=await api(version+':populateFiles','POST',{files});
if(!p.uploadUrl?.startsWith('https://upload-firebasehosting.googleapis.com/upload/'+version+'/files'))throw Error('Unexpected upload URL');
for(const hash of p.uploadRequiredHashes||[]){
 const bytes=bytesByHash.get(hash);if(!bytes)throw Error('Unexpected hash');
 const r=await fetch(p.uploadUrl+'/'+hash,{method:'POST',headers:{...headers,'Content-Type':'application/octet-stream'},body:bytes,signal:AbortSignal.timeout(60000)});
 if(!r.ok)throw Error('Upload HTTP '+r.status);
}
const final=await api(version+'?updateMask=status','PATCH',{status:'FINALIZED'});
if(final.status!=='FINALIZED'||!isDeepStrictEqual(final.config,original.config)||await live()!==baseline)throw Error('Release precondition failed');
const release=await api(site+'/releases?versionName='+encodeURIComponent(version),'POST',{message:'Release 011B customer experience'});
console.log(JSON.stringify({version,release:release.name,rollbackVersion:baseline,files:Object.keys(files)}));
