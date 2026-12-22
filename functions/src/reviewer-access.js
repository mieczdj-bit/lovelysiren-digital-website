import {identityHash,uidIdentityKey,passwordAnchor} from './company-principal.js';
import {AccountError} from './accounts.js';
import {RTA_SKUS} from './rta-purchase-catalog.js';

const fail=(s,c)=>{throw new AccountError(s,c);};
const id=/^lsid_[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const key=/^[a-z0-9][a-z0-9._-]{0,79}$/;
export const reviewerGrantKey=lsid=>identityHash('rta:'+lsid);
export function validReviewerScope(s){
 const list=v=>Array.isArray(v)&&v.length>0&&v.length<=500&&new Set(v).size===v.length&&v.every(x=>typeof x==='string'&&key.test(x));
 const pairs={'base-content':RTA_SKUS[0],'theme-holiday':RTA_SKUS[1]};
 return !!s&&list(s.features)&&list(s.skus)&&
  s.features.every(f=>Object.hasOwn(pairs,f)&&s.skus.includes(pairs[f]))&&
  s.skus.every(sku=>s.features.some(f=>pairs[f]===sku));
}

// Trusted RTA backend only. This response never creates or modifies a purchase.
export function createReviewerAccess({firestore,auth,projectId,authorizeService,enabled=()=>false,clock=Date.now}){
 return async(input,authorization)=>{
  if(!enabled())fail(503,'not-ready');
  const service=await authorizeService(authorization);
  if(service.product!=='rta')fail(403,'not-authorized');
  if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).some(k=>!['version','lovelySirenId','productUid'].includes(k))||
   input.version!==1||!id.test(input.lovelySirenId||'')||typeof input.productUid!=='string'||!/^[-A-Za-z0-9_]{1,128}$/.test(input.productUid))fail(400,'invalid-input');
  const lsid=input.lovelySirenId,doc=(c,k)=>firestore.doc(c+'/'+k),productKey=identityHash('rta:'+input.productUid);
  const [identity,owner,link,grant]=await firestore.getAll(doc('lovelySirenIdentities',lsid),
   doc('companyProductOwners',reviewerGrantKey(lsid)),doc('productIdentityLinks',productKey),doc('reviewerAccessGrants',reviewerGrantKey(lsid)));
  const r=identity.data(),o=owner.data(),l=link.data(),g=grant.data();
  if(!r||r.state!=='active'||r.lovelySirenId!==lsid||o?.productKey!==productKey||o.lsid!==lsid||l?.lsid!==lsid||l.product!=='rta')fail(403,'not-authorized');
  if(!g||g.enabled!==true||g.purpose!=='play-reviewer'||g.product!=='rta'||g.lsid!==lsid||g.uid!==r.firebaseUid||r.membership!=='full'||r.subjectKey!==passwordAnchor(projectId,g.uid)||
   !Number.isSafeInteger(g.expiresAt)||g.expiresAt<=clock()||!validReviewerScope(g))return {version:1,reviewer:false};
  const [permit,admin,durable]=await firestore.getAll(doc('companyUidTestPermits',uidIdentityKey(projectId,g.uid)),
   doc('adminPermissions',g.uid),doc('companyControlledAccounts',uidIdentityKey(projectId,g.uid)));
  const p=permit.data();
  const d=durable.data(),authorized=durable.exists?d?.enabled===true&&d.purpose==='play-reviewer'&&d.lsid===lsid&&d.subjectKey===r.subjectKey:
   p?.enabled===true&&p.purpose==='play-reviewer'&&Number.isSafeInteger(p.expiresAt)&&p.expiresAt>clock();
  if(admin.exists||!authorized)return {version:1,reviewer:false};
  let user;try{user=await auth.getUser(g.uid);}catch{fail(503,'temporarily-unavailable');}
  if(user.disabled||!user.emailVerified||user.providerData?.length!==1||user.providerData[0].providerId!=='password'||
   user.multiFactor?.enrolledFactors?.length)return {version:1,reviewer:false};
  return {version:1,reviewer:true,features:g.features,skus:g.skus,expiresAt:durable.exists?g.expiresAt:Math.min(g.expiresAt,p.expiresAt)};
 };
}
