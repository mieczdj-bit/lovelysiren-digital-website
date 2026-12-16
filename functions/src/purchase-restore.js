import {assertEcosystemAccess} from './ecosystem-access.js';
import {createHash} from 'node:crypto';
import {AccountError} from './accounts.js';
const hash=s=>createHash('sha256').update(s).digest('hex');
const fail=(s,c)=>{throw new AccountError(s,c);};
export function createPurchaseRestore({firestore,authorizeService,enabled=()=>false}){
 return async (input,authorization)=>{
  if(!enabled())fail(503,'not-ready');
  const service=await authorizeService(authorization);
  if(!input||Object.keys(input).some(k=>!['version','lovelySirenId','purchaseRef'].includes(k))||input.version!==1||!/^lsid_[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(input.lovelySirenId||'')||!/^[-A-Za-z0-9_]{16,160}$/.test(input.purchaseRef||''))fail(400,'invalid-input');
  return firestore.runTransaction(async tx=>{
   const [control,identity,link]=await tx.getAll(firestore.doc('accountControls/purchaseLinks'),firestore.doc('lovelySirenIdentities/'+input.lovelySirenId),firestore.doc('verifiedPurchaseLinks/'+hash(service.product+':'+input.purchaseRef)));
   const c=control.data(),r=identity.data(),p=link.data();
   if(c?.enabled!==true||c.mode!=='controlled-test'||!Array.isArray(c.products?.[service.product]))fail(503,'not-ready');
   assertEcosystemAccess(r,'purchases');if(!r||r.state!=='active'||r.lovelySirenId!==input.lovelySirenId)fail(403,'account-unavailable');
   if(!p||p.product!==service.product||p.lovelySirenId!==input.lovelySirenId)fail(404,'purchase-not-found');
   return {version:1,sku:p.sku,state:p.state,revision:p.revision};
  });
 };
}
