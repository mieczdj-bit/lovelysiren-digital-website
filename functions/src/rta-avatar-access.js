import {createHash} from 'node:crypto';
import {AccountError} from './accounts.js';
import {serviceControlAllowed} from './service-control.js';
const hash=s=>createHash('sha256').update(s).digest('hex');
const fail=(s,c)=>{throw new AccountError(s,c);};
const platforms=new Set(['android','ios','windows','macos','linux']);
export const rtaLaunchKey=lsid=>hash('rta:'+lsid);
export async function verifiedRtaLaunch(tx,db,lsid,now=Date.now()){
 const key=rtaLaunchKey(lsid),[launch,owner]=await tx.getAll(db.doc('companyProductLaunches/'+key),db.doc('companyProductOwners/'+key));
 const l=launch.data(),o=owner.data();
 return l?.event==='installed-app-opened'&&l.product==='rta'&&l.lsid===lsid&&platforms.has(l.platform)&&
  Number.isSafeInteger(l.firstOpenedAt)&&l.firstOpenedAt>0&&l.firstOpenedAt<=now&&
  typeof l.productKey==='string'&&/^[a-f0-9]{64}$/.test(l.productKey)&&o?.lsid===lsid&&o.productKey===l.productKey;
}

// Only the trusted RTA backend may attest a verified installed-app launch.
export function createRtaLaunchRecorder({firestore,authorizeService,enabled=()=>false,clock=Date.now}){
 return async(input,authorization)=>{
  if(!enabled())fail(503,'not-ready');
  const service=await authorizeService(authorization);
  if(service.product!=='rta'||!input||Object.keys(input).some(k=>!['lovelySirenId','productUid','platform'].includes(k))||
   !/^lsid_[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(input.lovelySirenId||'')||
   typeof input.productUid!=='string'||!/^[-A-Za-z0-9_]{1,128}$/.test(input.productUid)||!platforms.has(input.platform))fail(403,'not-authorized');
  const lsid=input.lovelySirenId,key=rtaLaunchKey(lsid),productKey=hash('rta:'+input.productUid);
  return firestore.runTransaction(async tx=>{
   const launchRef=firestore.doc('companyProductLaunches/'+key);
   const [control,identity,owner,link,prior]=await tx.getAll(firestore.doc('accountControls/productLinks'),
    firestore.doc('lovelySirenIdentities/'+lsid),firestore.doc('companyProductOwners/'+key),
    firestore.doc('productIdentityLinks/'+productKey),launchRef);
   const cfg=control.data(),r=identity.data(),o=owner.data(),l=link.data(),p=prior.data();
   if(!enabled()||!serviceControlAllowed(cfg,clock())||!Array.isArray(cfg.products)||!cfg.products.includes('rta')||r?.state!=='active'||
    o?.lsid!==lsid||o.productKey!==productKey||l?.lsid!==lsid||l.product!=='rta')fail(403,'product-not-linked');
   if(p){if(p.productKey!==productKey||p.event!=='installed-app-opened')fail(409,'launch-conflict');return {recorded:true};}
   tx.create(launchRef,{lsid,product:'rta',productKey,event:'installed-app-opened',platform:input.platform,firstOpenedAt:clock()});
   return {recorded:true};
  });
 };
}
