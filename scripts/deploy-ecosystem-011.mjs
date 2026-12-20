// Hosting-only deployment. Requires a reviewed overlay and an unchanged live baseline.
import {createRequire} from 'node:module';
import {readFileSync,readdirSync,writeFileSync} from 'node:fs';
import {resolve,relative} from 'node:path';
import {gzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
const require=createRequire(new URL('../functions/package.json',import.meta.url));
const {GoogleAuth}=require('google-auth-library');
const site='sites/lovelysiren-account',baseline=site+'/versions/e168685e4961caf2';
if(!process.argv.includes('--apply'))throw Error('Explicit --apply required');
const auth=await new GoogleAuth({scopes:['https://www.googleapis.com/auth/firebase.hosting','https://www.googleapis.com/auth/cloud-platform']}).getClient();
const token=(await auth.getAccessToken()).token;
const headers={Authorization:'Bearer '+token,'x-goog-user-project':'lovelysirendigital-4efeb'};
async function api(path,method='GET',body){
 const r=await fetch('https://firebasehosting.googleapis.com/v1beta1/'+path,{method,headers:{...headers,...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(60000)});
 if(!r.ok)throw Error(method+' '+path.split('?')[0]+' HTTP '+r.status+' '+(await r.text()).slice(0,300));return r.json();
}
async function live(){return (await api(site+'/releases?pageSize=1')).releases?.[0]?.version?.name;}
if(await live()!==baseline)throw Error('Live baseline changed; review before deployment');
const original=await api(baseline);
if(original.status!=='FINALIZED'||original.config?.rewrites?.[0]?.run?.serviceId!=='lovelysirencompanyidentityapi')throw Error('Unexpected hosting configuration');
const liveIndex=await fetch('https://lovelysiren-account.web.app/account/index.html',{cache:'no-store'}).then(r=>{if(!r.ok)throw Error('Cannot read live index');return r.text()});
const marker='<a href="settings.html">Account Settings</a>';
if(liveIndex.split(marker).length!==2||!liveIndex.includes('href="ecosystem.html"'))throw Error('Unexpected live account page');
const overlay=resolve('work/ecosystem-011-overlay');
writeFileSync(resolve(overlay,'account/index.html'),liveIndex);
function walk(dir){return readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(resolve(dir,e.name)):[resolve(dir,e.name)]);}
const files={},compressed=new Map();
for(const path of walk(overlay)){
 const name='/'+relative(overlay,path).replaceAll('\\','/');
 if(!/^\/account\/(?:index\.html|ecosystem\.(?:html|css|js)|ecosystem-art\/(?:(?:cartoon-(?:[1-9]|1[0-6])|road-(?:[1-9]|10))\.webp|(?:welcome-aboard|window-shopper|the-achiever)\.svg))$/.test(name))throw Error('Unexpected overlay file '+name);
 const bytes=gzipSync(readFileSync(path)),hash=createHash('sha256').update(bytes).digest('hex');files[name]=hash;compressed.set(hash,bytes);
}
if(Object.keys(files).length!==33)throw Error('Incomplete overlay: '+Object.keys(files).length);
let op=await api(site+'/versions:clone','POST',{sourceVersion:baseline,finalize:false});
for(let i=0;!op.done&&i<60;i++){await new Promise(r=>setTimeout(r,1000));op=await api(op.name);}
if(op.error||!op.response?.name)throw Error('Clone did not complete');
const version=op.response.name;
if(!/^sites\/lovelysiren-account\/versions\/[a-z0-9]+$/.test(version))throw Error('Unexpected version');
const clone=await api(version);
if(clone.status!=='CREATED'||!isDeepStrictEqual(clone.config,original.config))throw Error('Clone configuration changed');
const populated=await api(version+':populateFiles','POST',{files});
if(!populated.uploadUrl?.startsWith('https://upload-firebasehosting.googleapis.com/upload/'+version+'/files'))throw Error('Unexpected upload endpoint');
for(const hash of populated.uploadRequiredHashes||[]){
 const bytes=compressed.get(hash);if(!bytes)throw Error('Unexpected upload hash');
 const r=await fetch(populated.uploadUrl+'/'+hash,{method:'POST',headers:{...headers,'Content-Type':'application/octet-stream'},body:bytes,signal:AbortSignal.timeout(60000)});
 if(!r.ok)throw Error('Upload HTTP '+r.status);
}
const finalized=await api(version+'?updateMask=status','PATCH',{status:'FINALIZED'});
if(finalized.status!=='FINALIZED'||!isDeepStrictEqual(finalized.config,original.config))throw Error('Final configuration mismatch');
if(await live()!==baseline)throw Error('Live baseline changed during preparation');
const release=await api(site+'/releases?versionName='+encodeURIComponent(version),'POST',{message:'Release 011 customer ecosystem interface'});
console.log(JSON.stringify({version,release:release.name,rollbackVersion:baseline,files:Object.keys(files).length}));
