import test from 'node:test';import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createRtaLaunchRecorder,verifiedRtaLaunch,rtaLaunchKey} from '../functions/src/rta-avatar-access.js';
import {createCompanyFeatures} from '../functions/src/company-features.js';
const lsid='lsid_12345678-1234-1234-1234-123456789abc',uid='rta-user',now=1800000000000;
const hash=s=>createHash('sha256').update(s).digest('hex'),key=rtaLaunchKey(lsid),productKey=hash('rta:'+uid);
function fixture(){
 const data=new Map([
  ['accountControls/productLinks',{enabled:true,mode:'controlled-test',products:['rta']}],
  ['accountControls/features',{enabled:true,mode:'controlled-test',standardAvatars:['road-1']}],
  ['lovelySirenIdentities/'+lsid,{state:'active',lovelySirenId:lsid,membership:'basic'}],
  ['companyProductOwners/'+key,{lsid,productKey}],['productIdentityLinks/'+productKey,{lsid,product:'rta'}],
  ['companyAvatarInventory/'+lsid,{owned:{'road-1':{kind:'game'}}}],
 ]);
 const doc=path=>({path}),snap=r=>({exists:data.has(r.path),data:()=>data.get(r.path),ref:r});
 const db={doc,runTransaction:async fn=>{const writes=[];const result=await fn({get:async r=>snap(r),getAll:async(...rs)=>rs.map(snap),
  create:(r,v)=>writes.push([r,v]),set:(r,v)=>writes.push([r,v]),update:(r,v)=>writes.push([r,{...data.get(r.path),...v}])});
  for(const [r,v] of writes)data.set(r.path,v);return result;}};
 const context={authenticate:async()=>({}),read:async()=>({record:data.get('lovelySirenIdentities/'+lsid),ref:doc('lovelySirenIdentities/'+lsid)})};
 return {data,db,context};
}
test('RTA launch requires a trusted caller, valid linked identity and installed platform',async()=>{
 const f=fixture(),input={lovelySirenId:lsid,productUid:uid,platform:'android'};
 const recorder=createRtaLaunchRecorder({firestore:f.db,authorizeService:async token=>({product:token}),enabled:()=>true,clock:()=>now});
 await assert.rejects(()=>recorder(input,'other'));
 await assert.rejects(()=>recorder({...input,platform:'web'},'rta'));
 await assert.rejects(()=>recorder({...input,productUid:'other'},'rta'));
 assert.deepEqual(await recorder(input,'rta'),{recorded:true});
 assert.deepEqual(await recorder(input,'rta'),{recorded:true});
 assert.equal(f.data.get('companyProductLaunches/'+key).firstOpenedAt,now);
 assert.equal(await f.db.runTransaction(tx=>verifiedRtaLaunch(tx,f.db,lsid,now)),true);
 f.data.set('companyProductOwners/'+key,{lsid,productKey:hash('different')});
 assert.equal(await f.db.runTransaction(tx=>verifiedRtaLaunch(tx,f.db,lsid,now)),false);
});
test('a link or preexisting inventory cannot unlock RTA badges without launch evidence',async()=>{
 const f=fixture(),features=createCompanyFeatures({firestore:f.db,context:f.context,enabled:()=>true,clock:()=>now});
 await assert.rejects(()=>features.selectAvatar({avatarId:'road-1'},'token'),e=>e.code==='avatar-unavailable');
 await assert.rejects(()=>features.claimStandard({avatarId:'road-1'},'token'),e=>e.code==='avatar-unavailable');
 f.data.set('companyProductLaunches/'+key,{lsid,product:'rta',productKey,event:'installed-app-opened',platform:'windows',firstOpenedAt:now});
 assert.equal((await features.selectAvatar({avatarId:'road-1'},'token')).selectedAvatarId,'road-1');
});
