import {unifiedAvatars} from './avatar-inventory.js';
import {confirmedCustomerBalance} from './customer-avatar-catalog.js';
import {createAchievementSharing} from './achievement-sharing.js';
import {assertEcosystemAccess,companyUsername} from './ecosystem-access.js';
import {AccountError} from './accounts.js';
import {createHash} from 'node:crypto';
import {createMailboxActions} from './mailbox-actions.js';
import {createAdminDelivery} from './admin-delivery.js';
import {PRODUCTS} from './admin-products.js';
import {serviceControlAllowed} from './service-control.js';
const hash=s=>createHash('sha256').update(s).digest('hex');
const fail=(s,c)=>{throw new AccountError(s,c)};
export function createGameEcosystem({firestore,authorizeService,enabled=()=>false,clock=Date.now}){
 const db=firestore;
 async function handle(input,authorization){
  if(!enabled())fail(503,'not-ready');
  const service=await authorizeService(authorization);
  if(!input||Object.keys(input).some(k=>!['lovelySirenId','operation','messageId','ids','kind','after','achievementKey'].includes(k))||!/^lsid_[0-9a-f-]{36}$/.test(input.lovelySirenId||''))fail(400,'invalid-input');
  const id=input.lovelySirenId,product=PRODUCTS.find(p=>p.active&&p.serviceId===service.product)?.id;
  if(!product)fail(403,'product-not-authorized');
  async function verify(tx){
   const [i,o,c]=await tx.getAll(db.doc('lovelySirenIdentities/'+id),db.doc('companyProductOwners/'+hash(service.product+':'+id)),db.doc('accountControls/features'));
   if(i.data()?.state!=='active'||!['basic','full'].includes(i.data()?.membership)||!o.exists||!serviceControlAllowed(c.data(),clock())||!Array.isArray(c.data()?.products)||!c.data().products.includes(service.product))fail(403,'account-unavailable');
   const scopes=input.operation==='share'?['sharing','achievements']:input.operation==='profile'?['profile','avatars','pearls','achievements']:input.operation==='mail'?['mail']:input.kind==='claim'?['mail','pearls','avatars']:['mail'];
   assertEcosystemAccess(i.data(),...scopes);return {record:i.data()};
  }
  await db.runTransaction(verify);
  const context={authenticate:async()=>id,read:async(tx,a)=>{if(a!==id)fail(403,'not-authorized');return verify(tx)}};
  const actions=createMailboxActions({db,context,clock,enabled});
  const delivery=createAdminDelivery({db,clock,authorizeCustomer:async()=>id});
  if(input.operation==='profile')return db.runTransaction(async tx=>{
   const {record}=await verify(tx);
   const [rs,iv]=await tx.getAll(db.doc('companyRewards/'+id),db.doc('companyAvatarInventory/'+id));
   const inventory=await unifiedAvatars(tx,db,id,clock(),undefined,iv.data()||{});
   const balance=await confirmedCustomerBalance(tx,db,id,rs);
   const earned=await tx.get(db.collection('companyAchievementRecords').where('lsid','==',id).orderBy('completedAt','desc').limit(5));
   return {version:1,lovelySirenId:id,companyUsername:companyUsername(record),displayName:record.displayName||companyUsername(record),selectedAvatarId:inventory.ownedIds.includes(record.selectedAvatarId)?record.selectedAvatarId:null,ownedAvatarIds:inventory.ownedIds,balance,
    achievements:earned.docs.map(d=>{const {lsid,...v}=d.data();return v})};
  });
  if(input.operation==='share'){
   if(typeof input.achievementKey!=='string'||!input.achievementKey.startsWith(service.product+'.'))fail(403,'not-authorized');
   const sharing=createAchievementSharing({db,context:{read:async(tx,a)=>verify(tx)},enabled,clock});
   return sharing.createAuthorized(id,input.achievementKey);
  }
  if(input.operation==='bulk-page'){
   if(!['claim','delete','read'].includes(input.kind))fail(400,'invalid-input');
   const page=await delivery.retrieve({product,token:id,after:input.after||undefined});
   const result=await actions.bulk(id,page.messages.filter(m=>!m.removed).map(m=>m.id),input.kind,product);
   return {...result,next:page.hasMore?page.cursor:null};
  }
  if(input.operation==='mail')return delivery.retrieve({product,token:id,after:input.after||undefined});
  if(input.operation==='action')return actions.action(id,input.messageId,input.kind,product);
  if(input.operation==='bulk')return actions.bulk(id,input.ids,input.kind,product);
  fail(400,'invalid-operation');
 }
 return handle;
}
