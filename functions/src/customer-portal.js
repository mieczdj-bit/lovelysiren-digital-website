import {unifiedAvatars} from './avatar-inventory.js';
import {confirmedCustomerBalance} from './customer-avatar-catalog.js';
import {assertEcosystemAccess,companyUsername} from './ecosystem-access.js';
import {createMailboxActions} from './mailbox-actions.js';
import {AVATARS} from './ecosystem-catalog.js';
import {AccountError} from './accounts.js';
import {createHash} from 'node:crypto';
const hash=s=>createHash('sha256').update(s).digest('hex');
import {productRegistry} from './admin-products.js';
import {createAdminDelivery} from './admin-delivery.js';
import {displayMetadata} from './portal-display.js';
const fail=(s,c)=>{throw new AccountError(s,c)};
const key=x=>typeof x==='string'&&/^[a-z0-9][a-z0-9._-]{0,63}$/.test(x);
// Local, gated read model. Product services remain the authority for purchases.
export function createCustomerPortal({firestore,context,enabled=()=>false,clock=Date.now}){
 const {authenticate,read}=context;
 const actions=createMailboxActions({db:firestore,context,clock,enabled});
 const delivery=createAdminDelivery({db:firestore,clock,verifyWriteAccount:async(tx,token)=>(await read(tx,await authenticate(token))).record.lovelySirenId,authorizeCustomer:async token=>{
  const a=await authenticate(token);
  return firestore.runTransaction(async tx=>{const {record}=await read(tx,a);assertEcosystemAccess(record,'mail');return record.lovelySirenId;});
 }});
 async function account(token){
  if(!enabled())fail(503,'not-ready');
  const a=await authenticate(token);
  return firestore.runTransaction(async tx=>{
   const {record:r}=await read(tx,a),id=r.lovelySirenId;
   assertEcosystemAccess(r,'profile');
   const [progress,rewards,inventory,index,features]=await tx.getAll(...[
    'companyProgress','companyRewards','companyAvatarInventory','companyProductIndex'
   ].map(c=>firestore.doc(c+'/'+id)),firestore.doc('accountControls/features'));
   const p=progress.data()||{},rw=rewards.data()||{},inv=inventory.data()||{},links=index.data()||{},cfg=features.data()||{};
   const unified=r.restrictions?.blockedScopes?.includes('avatars')?{catalog:[],ownedIds:[]}:await unifiedAvatars(tx,firestore,id,clock(),cfg,inv);
   const balance=r.restrictions?.blockedScopes?.includes('pearls')?null:await confirmedCustomerBalance(tx,firestore,id,rewards);
   const registry=productRegistry();
   // Registry IDs and product service IDs may differ; use an explicit mapping.
   const products=registry.filter(g=>links[g.serviceId||g.id]);
   const purchases=await tx.get(firestore.collection('verifiedPurchaseLinks').where('lovelySirenId','==',id).limit(501));
   if(purchases.size>500)fail(409,'capacity-review-required');
   const earned=await tx.get(firestore.collection('companyAchievementRecords').where('lsid','==',id).orderBy('completedAt','desc').limit(101));
   const allowedDefinitions=earned.docs.slice(0,5).map(d=>{const v=d.data();return {id:v.key,title:v.title||v.key,description:v.description||'',origin:v.origin||'company',artwork:v.artwork||null,completedAt:v.completedAt,points:v.points??null,definitionVersion:v.definitionVersion||1};});
   const stats=await tx.get(firestore.collection('companyStatisticRecords').where('lsid','==',id).limit(501));
   if(stats.size>500)fail(409,'capacity-review-required');
   const count=await tx.get(firestore.collection('companyAchievementRecords').where('lsid','==',id).count());
   return {lovelySirenId:id,membership:r.membership,companyUsername:companyUsername(r),displayName:r.displayName||companyUsername(r),selectedAvatarId:unified.ownedIds.includes(r.selectedAvatarId)?r.selectedAvatarId:null,
    products:r.restrictions?.blockedScopes?.includes('products')?[]:products,purchases:r.restrictions?.blockedScopes?.includes('purchases')?[]:purchases.docs.map(d=>{const v=d.data();return {product:v.product,sku:v.sku,state:v.state,revision:v.revision}}),
    achievements:r.restrictions?.blockedScopes?.includes('achievements')?[]:allowedDefinitions,achievementTotal:r.restrictions?.blockedScopes?.includes('achievements')?0:count.data().count,statistics:r.restrictions?.blockedScopes?.includes('statistics')?{}:Object.fromEntries(stats.docs.map(d=>[d.data().key,d.data().value])),balance:balance,lifetimeEarned:balance===null?null:Number.isSafeInteger(rw.lifetimeEarned)&&rw.lifetimeEarned>=0?rw.lifetimeEarned:rewards.exists?null:0,
    transactions:r.restrictions?.blockedScopes?.includes('pearls')?[]:Object.entries(rw.transactions||{}).map(([id,t])=>({id,...t})).sort((a,b)=>b.at-a.at),
    ownedAvatars:r.restrictions?.blockedScopes?.includes('avatars')?[]:unified.catalog,
    catalog:{avatars:r.restrictions?.blockedScopes?.includes('avatars')?[]:unified.catalog,standard:AVATARS.filter(v=>v.kind==='standard').map(v=>v.id),premium:{}}};
  });
 }
 return {account,
  async featurePage(token,kind,after){
   if(!enabled())fail(503,'not-ready');
   const collections={achievements:'companyAchievementRecords',statistics:'companyStatisticRecords',transactions:'companyRewardTransactions'};
   if(!collections[kind]||after&&!/^[a-f0-9]{64}$/.test(after))fail(400,'invalid-input');
   const a=await authenticate(token);
   return firestore.runTransaction(async tx=>{
    const {record}=await read(tx,a);assertEcosystemAccess(record,kind==='transactions'?'pearls':kind);let query=firestore.collection(collections[kind]).where('lsid','==',record.lovelySirenId).orderBy('__name__').limit(101);
    if(after)query=query.startAfter(after);
    const snap=await tx.get(query),docs=snap.docs.slice(0,100);
    const config=kind==='transactions'?{}:(await tx.get(firestore.doc('accountControls/features'))).data()||{};
    const products=productRegistry();
    return {items:docs.map(d=>{const {lsid,...value}=d.data();return {id:d.id,...value,...displayMetadata(kind,value,config,products)}}),next:snap.size>100?docs.at(-1).id:null};
   });
  },
  async mailAction(token,id,kind){return actions.action(token,id,kind);},
  async mailBulk(token,ids,kind){return actions.bulk(token,ids,kind);},
  async mailPageAction(token,kind,after){
   if(!enabled()||!['claim','delete','read'].includes(kind))fail(400,'invalid-input');
   const page=await delivery.retrieve({company:true,token,after:after||undefined});
   const result=await actions.bulk(token,page.messages.filter(m=>!m.removed).map(m=>m.id),kind);
   return {...result,next:page.hasMore?page.cursor:null};
  },
  async mailbox(token,after){if(!enabled()||!token)fail(403,'not-authorized');return delivery.retrieve({company:true,token,after:after||undefined});},
  async markRead(token,id){if(!enabled()||!token)fail(403,'not-authorized');return actions.action(token,id,'read');},
  async readChanges(token,after){if(!enabled())fail(503,'not-ready');return delivery.readChanges(token,after);},
  async releases(product,after){if(!enabled())fail(503,'not-ready');return delivery.releases(product,after);}
 };
}
