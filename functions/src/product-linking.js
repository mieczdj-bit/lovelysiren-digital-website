import {assertEcosystemAccess} from './ecosystem-access.js';
import {createHash,randomBytes} from 'node:crypto';
import {expirationFields,validExpiration} from './retention.js';
import {AccountError} from './accounts.js';
import {serviceControlAllowed} from './service-control.js';
const hash=s=>createHash('sha256').update(s).digest('hex');
const fail=(s,c)=>{throw new AccountError(s,c);};
export function createProductLinking({firestore,context,authorizeService,enabled=()=>false,clock=Date.now}){
 const {authenticate,read,recent}=context;
 return {
  async challenge(input,token){
   if(!enabled())fail(503,'not-ready');
   if(!input||Object.keys(input).some(k=>k!=='product')||!/^[-a-z0-9]{1,40}$/.test(input.product||''))fail(400,'invalid-input');
   const a=await authenticate(token);recent(a);const secret=randomBytes(32).toString('base64url');
   return firestore.runTransaction(async tx=>{
    const {record}=await read(tx,a);assertEcosystemAccess(record,'products');const control=(await tx.get(firestore.doc('accountControls/productLinks'))).data();
    if(!enabled()||!serviceControlAllowed(control,clock())||!Array.isArray(control.products)||!control.products.includes(input.product))fail(503,'not-ready');
    tx.create(firestore.doc('productLinkChallenges/'+hash(secret)),{lsid:record.lovelySirenId,uid:a.uid,product:input.product,...expirationFields(clock()+300000)});
    return {challenge:secret,expiresAt:clock()+300000};
   });
  },
  async complete(input,authorization){
   if(!enabled())fail(503,'not-ready');
   const service=await authorizeService(authorization);
   if(!input||Object.keys(input).some(k=>!['challenge','productUid'].includes(k))||!/^[-A-Za-z0-9_]{43}$/.test(input.challenge||'')||typeof input.productUid!=='string'||!/^[-A-Za-z0-9_]{1,128}$/.test(input.productUid))fail(400,'invalid-input');
   const challengeRef=firestore.doc('productLinkChallenges/'+hash(input.challenge)),productKey=hash(service.product+':'+input.productUid);
   return firestore.runTransaction(async tx=>{
    const [ch,control,forward]=await tx.getAll(challengeRef,firestore.doc('accountControls/productLinks'),firestore.doc('productIdentityLinks/'+productKey));
    const c=ch.data(),cfg=control.data(),f=forward.data();
    if(!c||c.product!==service.product||!validExpiration(c.expiresAt,clock())||!serviceControlAllowed(cfg,clock())||!Array.isArray(cfg.products)||!cfg.products.includes(service.product))fail(403,'invalid-challenge');
    const identity=(await tx.get(firestore.doc('lovelySirenIdentities/'+c.lsid))).data();
    const ownerRef=firestore.doc('companyProductOwners/'+hash(service.product+':'+c.lsid)),owner=(await tx.get(ownerRef)).data();
    const indexRef=firestore.doc('companyProductIndex/'+c.lsid),index=(await tx.get(indexRef)).data()||{};
    if(!index[service.product]&&Object.keys(index).length>=50)fail(409,'capacity-review-required');
    assertEcosystemAccess(identity,'products');if(identity.firebaseUid!==c.uid)fail(403,'account-unavailable');
    if(f&&(f.lsid!==c.lsid||f.product!==service.product)||owner&&owner.productKey!==productKey||c.used&&c.productKey!==productKey)fail(409,'ownership-conflict');
    if(!f)tx.create(firestore.doc('productIdentityLinks/'+productKey),{lsid:c.lsid,product:service.product});
    if(!owner)tx.create(ownerRef,{productKey,lsid:c.lsid});
    if(!index[service.product]){index[service.product]=productKey;tx.set(indexRef,index);}
    if(!c.used)tx.update(challengeRef,{used:true,productKey});
    return {lovelySirenId:c.lsid,linked:true};
   });
  }
 };
}
