// Publish only the 18 reviewed achievement images to the customer Hosting site.
import {createRequire} from 'node:module';
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {resolve,relative,isAbsolute,join} from 'node:path';
import {gzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual as equal} from 'node:util';
const require=createRequire(new URL('../functions/package.json',import.meta.url));
const {GoogleAuth}=require('google-auth-library');
const mode=process.argv[2],dir=resolve(process.env.LSD_015_PRIVATE_DIR||'.'),rel=relative(resolve('.'),dir);
if(!['--preflight','--apply','--rollback'].includes(mode)||!process.env.LSD_015_PRIVATE_DIR||
 !existsSync(dir)||(!rel.startsWith('..')&&!isAbsolute(rel)))throw Error('Protected external directory and action required');
const save=(n,v)=>writeFileSync(join(dir,n),JSON.stringify(v,null,2),{mode:0o600});
const read=n=>JSON.parse(readFileSync(join(dir,n),'utf8'));
const site='sites/lovelysiren-account',auth=await new GoogleAuth({scopes:[
 'https://www.googleapis.com/auth/firebase.hosting','https://www.googleapis.com/auth/cloud-platform']}).getClient();
async function api(path,method='GET',body){
 const r=await fetch('https://firebasehosting.googleapis.com/v1beta1/'+path,{method,headers:{
  Authorization:'Bearer '+(await auth.getAccessToken()).token,'x-goog-user-project':'lovelysirendigital-4efeb',
  ...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(60000)});
 if(!r.ok)throw Error(method+' HTTP '+r.status);return r.json();
}
const live=async()=>(await api(site+'/releases?pageSize=1')).releases?.[0]?.version?.name;
const files={},bytesByHash=new Map();
for(let i=1;i<=18;i++){
 const n='rta-ach-'+String(i).padStart(3,'0')+'.webp',raw=readFileSync(resolve('staging/customer-portal/art',n));
 if(raw.subarray(0,4).toString()!=='RIFF'||raw.subarray(8,12).toString()!=='WEBP')throw Error('Invalid artwork');
 const bytes=gzipSync(raw),hash=createHash('sha256').update(bytes).digest('hex');
 files['/art/'+n]=hash;bytesByHash.set(hash,bytes);
}
if(mode==='--preflight'){
 const version=await live(),original=await api(version);
 if(!version?.startsWith(site+'/versions/')||original.status!=='FINALIZED')throw Error('Unexpected hosting version');
 let token='',existing=[];
 do{
  const page=await api(version+'/files?pageSize=1000'+(token?'&pageToken='+encodeURIComponent(token):''));
  existing.push(...(page.files||[]).filter(f=>Object.hasOwn(files,f.path)));token=page.nextPageToken||'';
 }while(token);
 if(existing.length)throw Error('Artwork paths already exist; review before overwrite');
 save('release015-hosting-baseline.json',{version,files});
 console.log(JSON.stringify({preflight:'pass',baseline:version,artwork:18}));
}else if(mode==='--apply'){
 const plan=read('release015-hosting-baseline.json');
 if(await live()!==plan.version||!equal(files,plan.files))throw Error('Hosting baseline changed');
 const original=await api(plan.version);
 let op=await api(site+'/versions:clone','POST',{sourceVersion:plan.version,finalize:false});
 for(let i=0;!op.done&&i<60;i++){await new Promise(r=>setTimeout(r,1000));op=await api(op.name);}
 const version=op.response?.name;
 if(op.error||!version?.startsWith(site+'/versions/'))throw Error('Clone failed');
 const clone=await api(version);
 if(clone.status!=='CREATED'||!equal(clone.config,original.config))throw Error('Clone configuration mismatch');
 const p=await api(version+':populateFiles','POST',{files});
 if(!p.uploadUrl?.startsWith('https://upload-firebasehosting.googleapis.com/upload/'+version+'/files'))throw Error('Unexpected upload URL');
 for(const h of p.uploadRequiredHashes||[]){
  const bytes=bytesByHash.get(h);if(!bytes)throw Error('Unexpected hash');
  const r=await fetch(p.uploadUrl+'/'+h,{method:'POST',headers:{Authorization:'Bearer '+(await auth.getAccessToken()).token,
   'Content-Type':'application/octet-stream'},body:bytes,signal:AbortSignal.timeout(60000)});
  if(!r.ok)throw Error('Upload HTTP '+r.status);
 }
 const final=await api(version+'?updateMask=status','PATCH',{status:'FINALIZED'});
 if(final.status!=='FINALIZED'||!equal(final.config,original.config)||await live()!==plan.version)
  throw Error('Release precondition failed');
 const release=await api(site+'/releases?versionName='+encodeURIComponent(version),'POST',{message:'Release 015 RTA achievement artwork'});
 save('release015-hosting-release.json',{version,release:release.name,previous:plan.version});
 console.log(JSON.stringify({version,release:release.name,previous:plan.version}));
}else{
 const release=read('release015-hosting-release.json');
 if(await live()!==release.version)throw Error('Hosting rollback drift');
 const result=await api(site+'/releases?versionName='+encodeURIComponent(release.previous),'POST',{message:'Rollback Release 015 artwork'});
 console.log(JSON.stringify({restored:release.previous,release:result.name}));
}
