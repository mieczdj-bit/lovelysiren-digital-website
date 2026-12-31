import {createRequire} from 'node:module';
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import {isDeepStrictEqual as equal} from 'node:util';
const dir=process.env.LSD_PROFILE_PRIVATE_DIR;
const mode=process.argv[2];
if(!dir||!['--apply','--rollback'].includes(mode))throw Error('Explicit mode and private directory required');
const prior='sites/lovelysiren-account/versions/d35bda100ad1f89f';
const site='sites/lovelysiren-account';
const hash=data=>createHash('sha256').update(data).digest('hex');
const targets={
 '/account/customer-dashboard.js':{file:'customer-dashboard.profile-candidate.js',sha:'f2509dc16b7eb471a66476a25c453766841b4d43b871f961fc3827ca526683e0'},
 '/account/customer-nav.js':{file:'customer-nav.profile-candidate.js',sha:'81da638aed4f2798fe1474801254b4372b7b85eaf2022ee0772b1c1bc50de674'},
};
const require=createRequire(import.meta.url);
const cli=require(join(process.env.APPDATA,'npm/node_modules/firebase-tools/lib/auth'));
const token=await cli.getAccessToken(cli.selectAccount('lovelysirendigital@gmail.com').tokens.refresh_token,[]);
const headers={Authorization:'Bearer '+token.access_token,'x-goog-user-project':'lovelysirendigital-4efeb'};
const base='https://firebasehosting.googleapis.com/v1beta1/';
const save=(name,value)=>writeFileSync(join(dir,name),JSON.stringify(value,null,2));
async function api(path,method='GET',body){
 const r=await fetch(base+path,{method,headers:{...headers,...(body?{'Content-Type':'application/json'}:{})},body:body&&JSON.stringify(body),signal:AbortSignal.timeout(60000)});
 if(!r.ok)throw Error(method+' '+path+' HTTP '+r.status);
 return r.json();
}
async function current(){return (await api(site+'/releases?pageSize=1')).releases[0].version.name;}
async function inventory(version){
 let page='',files=[];
 do{const r=await api(version+'/files?pageSize=1000'+(page?'&pageToken='+encodeURIComponent(page):''));files.push(...r.files||[]);page=r.nextPageToken||'';}while(page);
 return Object.fromEntries(files.map(f=>[f.path,f.hash]));
}
async function release(version,message){return api(site+'/releases?versionName='+encodeURIComponent(version),'POST',{message});}
const baseline=await api(prior),oldFiles=await inventory(prior);
save('hosting-prior-version.json',baseline);
save('hosting-prior-files.json',oldFiles);
if(mode==='--rollback'){
 const record=JSON.parse(readFileSync(join(dir,'hosting-profile-release.json')));
 if(await current()!==record.version)throw Error('Rollback version drift');
 const r=await release(prior,'Rollback approved Settings profile account static correction');
 if(await current()!==prior)throw Error('Rollback did not serve prior version');
 save('hosting-profile-rollback.json',r);console.log('Rollback restored '+prior);process.exit(0);
}
const uploads=new Map(),files={};
for(const [path,target] of Object.entries(targets)){
 const bytes=readFileSync(join(dir,target.file));
 if(hash(bytes)!==target.sha)throw Error('Candidate hash mismatch');
 const zipped=gzipSync(bytes),digest=hash(zipped);
 files[path]=digest;uploads.set(digest,zipped);
 if(!oldFiles[path])throw Error('Missing existing target');
}
if(await current()!==prior||baseline.status!=='FINALIZED')throw Error('Hosting baseline drift');
let op=await api(site+'/versions:clone','POST',{sourceVersion:prior,finalize:false});
for(let i=0;!op.done&&i<60;i++){await new Promise(r=>setTimeout(r,1000));op=await api(op.name);}
if(op.error||!op.done||!op.response?.name?.startsWith(site+'/versions/'))throw Error('Clone failed');
const version=op.response.name;
const clone=await api(version);
if(clone.status!=='CREATED'||!equal(clone.config,baseline.config)||!equal(await inventory(version),oldFiles))throw Error('Clone baseline mismatch');
const populate=await api(version+':populateFiles','POST',{files});
if(!populate.uploadUrl?.startsWith('https://upload-firebasehosting.googleapis.com/upload/'+version+'/files'))throw Error('Unexpected upload URL');
for(const digest of populate.uploadRequiredHashes||[]){
 const bytes=uploads.get(digest);if(!bytes)throw Error('Unexpected required hash');
 const r=await fetch(populate.uploadUrl+'/'+digest,{method:'POST',headers:{Authorization:headers.Authorization,'Content-Type':'application/octet-stream'},body:bytes,signal:AbortSignal.timeout(60000)});
 if(!r.ok)throw Error('File upload failed '+r.status);
}
const final=await api(version+'?updateMask=status','PATCH',{status:'FINALIZED'});
const expected={...oldFiles,...files};
if(final.status!=='FINALIZED'||!equal(final.config,baseline.config)||!equal(await inventory(version),expected)||await current()!==prior)throw Error('Final candidate verification failed');
save('hosting-profile-finalized.json',{version,prior,files,configPreserved:true,inventoryPreserved:true});
await release(version,'Approved Settings profile two-file account sign-in and Settings correction');
save('hosting-profile-release.json',{version,prior,files,at:new Date().toISOString()});
try{
 if(await current()!==version)throw Error('Unexpected serving version');
 for(const [path,target] of Object.entries(targets)){
  const r=await fetch('https://account.lovelysirendigital.com'+path+'?arch='+version.split('/').pop(),{cache:'no-store',signal:AbortSignal.timeout(30000)});
  if(!r.ok||hash(Buffer.from(await r.arrayBuffer()))!==target.sha)throw Error('Live hash mismatch '+path);
 }
 const live=await api(version);
 if(!equal(live.config,baseline.config)||!equal(await inventory(version),expected))throw Error('Live Hosting configuration mismatch');
 console.log(JSON.stringify({version,prior,liveHashes:'PASS',configuration:'preserved',inventory:'exactly two paths changed'}));
}catch(error){
 if(await current()===version){await release(prior,'Automatic rollback Settings profile failed verification');save('hosting-profile-rollback.json',{reason:'post-release verification failed',prior});}
 throw error;
}
