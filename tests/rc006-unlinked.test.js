import test from 'node:test';
import assert from 'node:assert/strict';
import {createProductLinking} from '../functions/src/product-linking.js';
import {createRtaLaunchRecorder} from '../functions/src/rta-avatar-access.js';

test('unlinked RTA identities cannot complete a link or record a launch',async()=>{
 let writes=0;
 const firestore={doc:path=>({path}),runTransaction:async fn=>fn({
  getAll:async(...refs)=>refs.map(()=>({data:()=>undefined})),
  create:()=>writes++,update:()=>writes++,set:()=>writes++
 })};
 const authorizeService=async()=>({product:'rta'});
 const links=createProductLinking({firestore,context:{},authorizeService,enabled:()=>true});
 await assert.rejects(links.complete({challenge:'a'.repeat(43),productUid:'synthetic'},'test'),
  {code:'invalid-challenge'});
 const launch=createRtaLaunchRecorder({firestore,authorizeService,enabled:()=>true});
 await assert.rejects(launch({lovelySirenId:'lsid_12345678-1234-1234-1234-123456789abc',
  productUid:'synthetic',platform:'android'},'test'),{code:'product-not-linked'});
 assert.equal(writes,0);
});
