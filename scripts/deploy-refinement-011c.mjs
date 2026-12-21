// Hosting-only deployment. The backend has its own separately approved release.
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {gzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
const require=createRequire(new URL('../functions/package.json',import.meta.url));
const {GoogleAuth}=require('google-auth-library');
const followup=process.argv.includes('--followup');
const site='sites/lovelysiren-account',baseline=site+'/versions/'+(followup?'6d07fc17d33f48d4':'2821aa48ff40a88f');
const auth=await new GoogleAuth({scopes:['https://www.googleapis.com/auth/firebase.hosting','https://www.googleapis.com/auth/cloud-platform']}).getClient();
const headers={Authorization:'Bearer '+(await auth.getAccessToken()).token,'x-goog-user-project':'lovelysirendigital-4efeb'};
async function api(path,method='GET',body){
 const r=await fetch('https://firebasehosting.googleapis.com/v1beta1/'+path,{method,headers:{...headers,...(body?{'Content-Type':'application/json'}:{})},
  ...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(60000)});
 if(!r.ok)throw Error(method+' HTTP '+r.status);return r.json();
}
const live=async()=>(await api(site+'/releases?pageSize=1')).releases?.[0]?.version?.name;
if(await live()!==baseline)throw Error('Hosting baseline changed');
const settings=await fetch('https://account.lovelysirendigital.com/account/settings.html',{cache:'no-store'});
if(!settings.ok||(await settings.text())!==readFileSync(resolve('staging/customer-refinement-011c',followup?'settings-release.html':'settings-baseline.html'),'utf8'))throw Error('Settings baseline changed');
if(!process.argv.includes('--apply')){console.log('PASS: Hosting baseline verified.');process.exit(0);}
const original=await api(baseline),files={},bytesByHash=new Map();
for(const name of ['settings.html','customer-dashboard.js','customer-nav.js','session-bridge.js','experience.css']){
 const bytes=gzipSync(readFileSync(resolve('work/customer-refinement-011c-overlay/account',name)));
 const hash=createHash('sha256').update(bytes).digest('hex');files['/account/'+name]=hash;bytesByHash.set(hash,bytes);
}
let op=await api(site+'/versions:clone','POST',{sourceVersion:baseline,finalize:false});
for(let i=0;!op.done&&i<60;i++){await new Promise(r=>setTimeout(r,1000));op=await api(op.name);}
const version=op.response?.name;
if(op.error||!version?.startsWith(site+'/versions/')||!/^[a-z0-9]+$/.test(version.split('/').at(-1)))throw Error('Clone failed');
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
const release=await api(site+'/releases?versionName='+encodeURIComponent(version),'POST',{message:'Release 011C customer account refinement'});
console.log(JSON.stringify({version,release:release.name,rollback:baseline}));
