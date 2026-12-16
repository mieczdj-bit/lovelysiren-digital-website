import {AccountError} from './accounts.js';
import {productRegistry} from './admin-products.js';
import {createAdminDelivery} from './admin-delivery.js';
const fail=(s,c)=>{throw new AccountError(s,c)};
const key=x=>typeof x==='string'&&/^[a-z0-9][a-z0-9._-]{0,63}$/.test(x);
// Local, gated read model. Product services remain the authority for purchases.
export function createCustomerPortal({firestore,context,enabled=()=>false,clock=Date.now}){
 const {authenticate,read}=context;
 const delivery=createAdminDelivery({db:firestore,clock,verifyWriteAccount:async(tx,token)=>(await read(tx,await authenticate(token))).record.lovelySirenId,authorizeCustomer:async token=>{
  const a=await authenticate(token);
  return firestore.runTransaction(async tx=>(await read(tx,a)).record.lovelySirenId);
 }});
 async function account(token){
  if(!enabled())fail(503,'not-ready');
  const a=await authenticate(token);
  return firestore.runTransaction(async tx=>{
   const {record:r}=await read(tx,a),id=r.lovelySirenId;
   const [progress,rewards,inventory,index,features]=await tx.getAll(...[
    'companyProgress','companyRewards','companyAvatarInventory','companyProductIndex'
   ].map(c=>firestore.doc(c+'/'+id)),firestore.doc('accountControls/features'));
   const p=progress.data()||{},rw=rewards.data()||{},inv=inventory.data()||{},links=index.data()||{},cfg=features.data()||{};
   const registry=productRegistry();
   // Registry IDs and product service IDs may differ; use an explicit mapping.
   const products=registry.filter(g=>links[g.serviceId||g.id]);
   const purchases=await tx.get(firestore.collection('verifiedPurchaseLinks').where('lovelySirenId','==',id).limit(501));
   if(purchases.size>500)fail(409,'capacity-review-required');
   const allowedDefinitions=Object.entries(cfg.achievements||{}).filter(([k,d])=>key(k)&&d&&typeof d==='object').map(([id,d])=>{
    const completion=p.achievements?.[id];
    if(d.hidden&&!completion)return null;
    return {id,title:typeof d.title==='string'?d.title:id,completedAt:completion?.completedAt||null,points:completion?d.points:null,progress:completion?1:0};
   }).filter(Boolean);
   return {lovelySirenId:id,membership:r.membership,displayName:r.displayName||null,selectedAvatarId:r.selectedAvatarId||null,
    products,purchases:purchases.docs.map(d=>{const v=d.data();return {product:v.product,sku:v.sku,state:v.state,revision:v.revision}}),
    achievements:allowedDefinitions,statistics:p.stats||{},balance:rw.available||0,lifetimeEarned:rw.lifetimeEarned||0,
    transactions:Object.entries(rw.transactions||{}).map(([id,t])=>({id,...t})).sort((a,b)=>b.at-a.at),
    ownedAvatars:Object.entries(inv.owned||{}).map(([id,v])=>({id,...v})),
    catalog:{standard:cfg.standardAvatars||[],premium:cfg.premiumAvatars||{}}};
  });
 }
 return {account,
  async mailbox(token,after){if(!enabled())fail(503,'not-ready');return delivery.retrieve({product:'road-trip-arcade',token,after});},
  async markRead(token,id){if(!enabled())fail(503,'not-ready');return delivery.markRead(token,'road-trip-arcade',id);},
  async readChanges(token,after){if(!enabled())fail(503,'not-ready');return delivery.readChanges(token,after);},
  async releases(product,after){if(!enabled())fail(503,'not-ready');return delivery.releases(product,after);}
 };
}
