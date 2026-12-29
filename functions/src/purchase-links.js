import {assertEcosystemAccess} from './ecosystem-access.js';
import {createHash} from 'node:crypto';
import {AccountError} from './accounts.js';
import {serviceControlAllowed} from './service-control.js';
import {canonicalPurchaseSku} from './rta-purchase-catalog.js';
const hash=s=>createHash('sha256').update(s).digest('hex');
const fail=(status,code)=>{throw new AccountError(status,code);};
const idPattern=/^lsid_[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
// Only a trusted product backend may assert verified ownership. No receipt or
// store token is accepted or stored here. The product owns verification.
export function createPurchaseLinks({firestore,authorizeService,enabled=()=>false,clock=Date.now}){
 return async function apply(input,authorization){
  if(!enabled())fail(503,'not-ready');
  const service=await authorizeService(authorization);
  if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).some(k=>!['version','lovelySirenId','purchaseRef','sku','purchaseOptionId','revision','state'].includes(k))||input.version!==1||!idPattern.test(input.lovelySirenId||'')||typeof input.purchaseRef!=='string'||!/^[-A-Za-z0-9_]{16,160}$/.test(input.purchaseRef)||typeof input.sku!=='string'||!/^[-a-z0-9._]{1,80}$/.test(input.sku)||!Number.isSafeInteger(input.revision)||input.revision<1||!['active','revoked','refunded'].includes(input.state))fail(400,'invalid-input');
  const sku=canonicalPurchaseSku(service.product,input.sku,input.purchaseOptionId);
  if(!sku)fail(400,'invalid-input');
  const key=hash(service.product+':'+input.purchaseRef),ref=firestore.doc('verifiedPurchaseLinks/'+key);
  return firestore.runTransaction(async tx=>{
   const [control,identity,prior]=await tx.getAll(firestore.doc('accountControls/purchaseLinks'),firestore.doc('lovelySirenIdentities/'+input.lovelySirenId),ref);
   const config=control.data(),account=identity.data(),old=prior.data();
   if(!serviceControlAllowed(config,clock())||!Array.isArray(config.products?.[service.product])||!config.products[service.product].includes(sku))fail(503,'not-ready');
   assertEcosystemAccess(account,'purchases');if(!account||account.state!=='active'||account.lovelySirenId!==input.lovelySirenId)fail(403,'account-unavailable');
   if(old){
    if(old.lovelySirenId!==input.lovelySirenId||old.sku!==sku||old.product!==service.product)fail(409,'ownership-conflict');
    if(input.revision<old.revision||input.revision===old.revision&&input.state!==old.state)fail(409,'revision-conflict');
    if(input.revision===old.revision)return {version:1,status:old.state,revision:old.revision};
    tx.update(ref,{state:input.state,revision:input.revision,updatedAt:clock()});
   }else{
    // Revocations are retained as tombstones to prevent stale replay.
    tx.create(ref,{product:service.product,sku,lovelySirenId:input.lovelySirenId,state:input.state,revision:input.revision,updatedAt:clock()});
   }
   tx.create(firestore.doc('purchaseRevisionAudit/'+key+'_'+input.revision),{product:service.product,subject:service.subject||null,ledgerKey:key,sku,revision:input.revision,state:input.state,previousState:old?.state||null,at:clock()});
   return {version:1,status:input.state,revision:input.revision};
  });
 };
}
