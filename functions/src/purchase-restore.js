import {assertEcosystemAccess} from './ecosystem-access.js';
import {createHash} from 'node:crypto';
import {AccountError} from './accounts.js';
import {serviceControlAllowed} from './service-control.js';
import {RTA_SKUS} from './rta-purchase-catalog.js';
const hash=s=>createHash('sha256').update(s).digest('hex');
const fail=(s,c)=>{throw new AccountError(s,c);};
export function createPurchaseRestore({firestore,authorizeService,enabled=()=>false,clock=Date.now}){
 return async (input,authorization)=>{
  if(!enabled())fail(503,'not-ready');
  const service=await authorizeService(authorization);
  if(!input||Object.keys(input).some(k=>!['version','lovelySirenId','purchaseRef','verifiedRestore'].includes(k))||input.version!==1||!/^lsid_[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(input.lovelySirenId||'')||!/^[-A-Za-z0-9_]{16,160}$/.test(input.purchaseRef||''))fail(400,'invalid-input');
  return firestore.runTransaction(async tx=>{
   const [control,identity,link]=await tx.getAll(firestore.doc('accountControls/purchaseLinks'),firestore.doc('lovelySirenIdentities/'+input.lovelySirenId),firestore.doc('verifiedPurchaseLinks/'+hash(service.product+':'+input.purchaseRef)));
   const c=control.data(),r=identity.data(),p=link.data();
   if(!serviceControlAllowed(c,clock())||!Array.isArray(c.products?.[service.product]))fail(503,'not-ready');
   assertEcosystemAccess(r,'purchases');if(!r||r.state!=='active'||r.lovelySirenId!==input.lovelySirenId)fail(403,'account-unavailable');
   if(!p||p.product!==service.product||!c.products[service.product].includes(p.sku)||
    service.product==='rta'&&!RTA_SKUS.includes(p.sku))fail(404,'purchase-not-found');
   if(p.lovelySirenId!==input.lovelySirenId){
    // The trusted product backend must freshly verify the store purchase and
    // ownership for this target. An ID or matching Google email is insufficient.
    if(input.verifiedRestore!==true||p.state!=='active'||!Array.isArray(c.products[service.product])||!c.products[service.product].includes(p.sku)||!Number.isSafeInteger(p.revision)||p.revision>=Number.MAX_SAFE_INTEGER)fail(404,'purchase-not-found');
    const old=(await tx.get(firestore.doc('lovelySirenIdentities/'+p.lovelySirenId))).data();
    if(old?.state!=='deleted')fail(409,'ownership-conflict');
    const revision=p.revision+1;
    tx.create(firestore.doc('purchaseRestorationAudit/'+hash(service.product+':'+input.purchaseRef+':'+input.lovelySirenId)),{product:service.product,previousId:p.lovelySirenId,lovelySirenId:input.lovelySirenId,revision});
    tx.update(link.ref,{lovelySirenId:input.lovelySirenId,revision});
    return {version:1,sku:p.sku,state:p.state,revision};
   }
   return {version:1,sku:p.sku,state:p.state,revision:p.revision};
  });
 };
}
