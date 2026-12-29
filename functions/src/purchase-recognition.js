import {createHash} from 'node:crypto';
import {AccountError} from './accounts.js';
import {assertEcosystemAccess} from './ecosystem-access.js';
import {RTA_SKUS} from './rta-purchase-catalog.js';
import {serviceControlAllowed} from './service-control.js';

const hash = value => createHash('sha256').update(value).digest('hex');
const fail = (status, code) => { throw new AccountError(status, code); };

export function createPurchaseRecognition({firestore,authorizeService,enabled=()=>false,clock=Date.now}) {
 return async function recognize(input,authorization) {
  if (!enabled()) fail(503,'not-ready');
  const service = await authorizeService(authorization);
  if (service.product !== 'rta') fail(403,'not-authorized');
  if (!input || typeof input !== 'object' || Array.isArray(input) ||
      Object.keys(input).some(key=>!['version','productUid'].includes(key)) ||
      input.version !== 1 || typeof input.productUid !== 'string' ||
      !/^[-A-Za-z0-9_]{1,128}$/.test(input.productUid)) fail(400,'invalid-input');

  const productKey = hash(service.product+':'+input.productUid);
  return firestore.runTransaction(async tx => {
   const [forward,control] = await tx.getAll(
    firestore.doc('productIdentityLinks/'+productKey),
    firestore.doc('accountControls/purchaseLinks'));
   const config = control.data();
   if (!serviceControlAllowed(config,clock()) || !Array.isArray(config.products?.rta)) fail(503,'not-ready');
   const link = forward.data();
   if (!link) return {version:1,state:'unlinked',ownership:[]};
   const id = link.lsid;
   if (link.product !== 'rta' || !/^lsid_[0-9a-f-]{36}$/.test(id||'')) fail(403,'account-unavailable');
   const [reverse,identity] = await tx.getAll(
    firestore.doc('companyProductOwners/'+hash('rta:'+id)),
    firestore.doc('lovelySirenIdentities/'+id));
   const owner = reverse.data(), account = identity.data();
   if (owner?.productKey !== productKey || owner.lsid !== id ||
       account?.lovelySirenId !== id || account.state !== 'active') fail(403,'account-unavailable');
   assertEcosystemAccess(account,'purchases');

   const ownership = [];
   for (const sku of RTA_SKUS.filter(sku=>config.products.rta.includes(sku))) {
    const query = firestore.collection('verifiedPurchaseLinks').where('product','==','rta')
     .where('lovelySirenId','==',id).where('sku','==',sku).where('state','==','active').limit(1);
    if (!(await tx.get(query)).empty) ownership.push({sku,state:'active'});
   }
   return {version:1,state:'linked',ownership};
  });
 };
}
