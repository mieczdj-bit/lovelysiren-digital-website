import test from 'node:test';
import assert from 'node:assert/strict';
import {createReviewerAccess,reviewerGrantKey,validReviewerScope} from '../functions/src/reviewer-access.js';
import {identityHash,uidIdentityKey,passwordAnchor} from '../functions/src/company-principal.js';
import {protectedDuringAcceptance} from '../functions/src/enrollment-control.js';

function fixture(){
 const projectId='lovelysirendigital-4efeb',uid='reviewer-uid',lsid='lsid_12345678-1234-1234-1234-123456789abc',productUid='rta-user';
 const key=reviewerGrantKey(lsid),productKey=identityHash('rta:'+productUid),now=1000000;
 const docs=new Map([
  ['lovelySirenIdentities/'+lsid,{state:'active',lovelySirenId:lsid,firebaseUid:uid,membership:'full',subjectKey:passwordAnchor(projectId,uid)}],
  ['companyProductOwners/'+key,{lsid,productKey}],['productIdentityLinks/'+productKey,{lsid,product:'rta'}],
  ['reviewerAccessGrants/'+key,{enabled:true,purpose:'play-reviewer',product:'rta',lsid,uid,expiresAt:now+5000,features:['base-content'],skus:['rta.base-content']}],
  ['companyUidTestPermits/'+uidIdentityKey(projectId,uid),{enabled:true,purpose:'play-reviewer',expiresAt:now+4000}]
 ]);
 const user={emailVerified:true,providerData:[{providerId:'password'}]};
 const firestore={doc:path=>({path}),getAll:async(...rs)=>rs.map(r=>({exists:docs.has(r.path),data:()=>docs.get(r.path)}))};
 let enabled=true,product='rta';
 const access=createReviewerAccess({firestore,auth:{getUser:async()=>user},projectId,clock:()=>now,
  enabled:()=>enabled,authorizeService:async()=>({product})});
 return {docs,user,access,input:{version:1,lovelySirenId:lsid,productUid},key,disable:()=>{enabled=false;},other:()=>{product='other';}};
}
test('trusted RTA receives scoped reviewer access without purchase writes',async()=>{
 const f=fixture(),before=structuredClone([...f.docs]);
 assert.deepEqual(await f.access(f.input,'trusted'),{version:1,reviewer:true,features:['base-content'],skus:['rta.base-content'],expiresAt:1004000});
 assert.deepEqual([...f.docs],before);
});
test('disabled, wrong service, wrong product link and malformed requests fail closed',async()=>{
 const a=fixture();a.disable();await assert.rejects(()=>a.access(a.input),e=>e.code==='not-ready');
 const b=fixture();b.other();await assert.rejects(()=>b.access(b.input),e=>e.code==='not-authorized');
 const c=fixture();await assert.rejects(()=>c.access({...c.input,productUid:'other'}),e=>e.code==='not-authorized');
 await assert.rejects(()=>c.access({...c.input,reviewer:true}),e=>e.code==='invalid-input');
});
test('expired, revoked, admin, unverified and Google-linked reviewers receive no access',async()=>{
 for(const change of [f=>{f.docs.get('reviewerAccessGrants/'+f.key).expiresAt=0;},
  f=>{f.docs.get('reviewerAccessGrants/'+f.key).enabled=false;},
  f=>{f.docs.set('adminPermissions/reviewer-uid',{enabled:true});},
  f=>{f.user.emailVerified=false;},f=>{f.user.providerData.push({providerId:'google.com'});},
  f=>{f.user.multiFactor={enrolledFactors:[{}]};}]){
  const f=fixture();change(f);assert.equal((await f.access(f.input)).reviewer,false);
 }
});
test('scope is explicit and reviewer accounts are protected during acceptance',()=>{
 assert.equal(validReviewerScope({features:['*'],skus:['pack']}),false);
 assert.equal(validReviewerScope({features:['map'],skus:[]}),false);
 assert.equal(validReviewerScope({features:['base-content'],skus:['rta.theme-holiday']}),false);
 assert.equal(validReviewerScope({features:['base-content'],skus:['rta.base-content','rta.theme-holiday']}),false);
 assert.equal(validReviewerScope({features:['base-content','theme-holiday'],skus:['rta.base-content','rta.theme-holiday']}),true);
 assert.equal(protectedDuringAcceptance('controlled-test',{purpose:'play-reviewer'}),true);
});
