import {assertEcosystemAccess} from './ecosystem-access.js';
import {createHash} from 'node:crypto';
import {AccountError} from './accounts.js';
import {avatarById} from './ecosystem-catalog.js';
export const digest=s=>createHash('sha256').update(s).digest('hex');
const fail=(s,c)=>{throw new AccountError(s,c)};
export function validateAttachments(items=[],extra=[]){
 if(!Array.isArray(items)||items.length>10)fail(400,'invalid-attachments');
 return items.map((v,i)=>{
  if(v?.kind==='pearls'&&Number.isSafeInteger(v.amount)&&v.amount>0&&v.amount<=100000)return {id:'reward-'+i,kind:'pearls',amount:v.amount};
  if(v?.kind==='avatar'&&avatarById(v.avatarId,extra))return {id:'reward-'+i,kind:'avatar',avatarId:v.avatarId};
  fail(400,'invalid-attachments');
 });
}
export function createMailboxActions({db,context,clock=Date.now,enabled=()=>false}){
 const doc=(c,id)=>db.doc(c+'/'+id);
 async function authorized(tx,a,id,product){
  const {record}=await context.read(tx,a);assertEcosystemAccess(record,'mail');const snap=await tx.get(doc('adminMail',id)),m=snap.data(),lsid=record.lovelySirenId,now=clock();
  if(!m||!['published','scheduled'].includes(m.status)||m.publishedAt>now||!Number.isFinite(m.data.expiresAt)||m.data.expiresAt<=now)fail(404,'not-found');
  const aud=m.data.audience;let ok=aud.kind==='all'||aud.kind==='account'&&aud.accountId===lsid;
  if(aud.kind==='products'){const idx=(await tx.get(doc('companyProductIndex',lsid))).data()||{};ok=aud.products.some(p=>(!product||p===product)&&(idx[p]||idx[p==='road-trip-arcade'?'rta':p]));}
  if(aud.kind==='created')ok=Number.isFinite(record.createdAt)&&record.createdAt>=aud.from&&record.createdAt<=aud.to;
  if(aud.kind==='entitlements'){const q=await tx.get(db.collection('verifiedPurchaseLinks').where('lovelySirenId','==',lsid).limit(501));if(q.size>500)fail(409,'capacity-review-required');ok=q.docs.some(d=>d.data().state==='active'&&aud.skus.includes(d.data().product+':'+d.data().sku));}
  if(!ok)fail(404,'not-found');return {lsid,m};
 }
 async function action(token,id,kind,product=null){
  if(!enabled())fail(503,'not-ready');
  if(!/^[-a-zA-Z0-9_]{1,128}$/.test(id||''))fail(400,'invalid-input');
  const a=await context.authenticate(token);
  return db.runTransaction(async tx=>{
   const {lsid,m}=await authorized(tx,a,id,product),stateRef=doc('adminMailRead',digest(lsid+':'+id)),state=(await tx.get(stateRef)).data()||{};
   if(state.deletedAt)fail(404,'not-found');
   const rewards=m.data.attachments||[],claimed=state.claimed||false;
   if(kind==='delete'){if(rewards.length&&!claimed)return {protected:true};tx.set(stateRef,{...state,account:lsid,id,updatedAt:clock(),deletedAt:clock(),readAt:state.readAt||clock()});return {deleted:true};}
   if(kind==='read'){tx.set(stateRef,{...state,account:lsid,id,updatedAt:clock(),readAt:state.readAt||clock()});return {read:true};}
   if(kind==='claim'&&!rewards.length){tx.set(stateRef,{...state,account:lsid,id,updatedAt:clock(),readAt:state.readAt||clock()});return {read:true};}
   if(kind!=='claim')fail(400,'invalid-input');
   const account=(await tx.get(doc('lovelySirenIdentities',lsid))).data();assertEcosystemAccess(account,'pearls','avatars');
   if(claimed)return {duplicate:true};
   const rr=doc('companyRewards',lsid),ir=doc('companyAvatarInventory',lsid),ledger=rewards.map((_,i)=>doc('companyRewardTransactions',digest(lsid+':mail:'+id+':'+i)));
   const catalog=(await tx.get(doc('accountControls','features'))).data()?.avatarCollections||[];
   const snaps=await tx.getAll(rr,ir,...ledger),r=snaps[0].data()||{available:0,lifetimeEarned:0},inv=snaps[1].data()||{owned:{}};
   if(!snaps[0].exists){
    const [legacy,prior]=await Promise.all([tx.get(doc('companyProgress',lsid)),
     tx.get(db.collection('companyRewardTransactions').where('lsid','==',lsid).limit(1))]);
    if(legacy.exists||!prior.empty)fail(409,'balance-review-required');
   }
   if(!Number.isSafeInteger(r.available)||r.available<0||!Number.isSafeInteger(r.lifetimeEarned)||r.lifetimeEarned<0||
    !Number.isSafeInteger(r.available+rewards.filter(v=>v.kind==='pearls').reduce((n,v)=>n+v.amount,0))||
    !Number.isSafeInteger(r.lifetimeEarned+rewards.filter(v=>v.kind==='pearls').reduce((n,v)=>n+v.amount,0)))fail(409,'balance-review-required');
   rewards.forEach((v,i)=>{
    if(snaps[i+2].exists)return;
    if(v.kind==='pearls'){r.available+=v.amount;r.lifetimeEarned+=v.amount;}
    else if(v.kind==='avatar'&&avatarById(v.avatarId,catalog)){inv.owned??={};inv.owned[v.avatarId]??={kind:'special',source:'mail'};}
    else fail(409,'invalid-reward');
    tx.create(ledger[i],{lsid,kind:v.kind==='pearls'?'mail-award':'avatar-grant',delta:v.kind==='pearls'?v.amount:0,...(v.avatarId?{avatarId:v.avatarId}:{}),messageId:id,at:clock()});
   });
   tx.set(rr,r);tx.set(ir,inv);tx.set(stateRef,{...state,account:lsid,id,claimed:true,updatedAt:clock(),claimedAt:clock(),readAt:state.readAt||clock()});
   return {duplicate:false};
  });
 }
 async function bulk(token,ids,kind,product=null){
  if(!Array.isArray(ids)||ids.length>100||new Set(ids).size!==ids.length)fail(400,'invalid-input');
  const results=[];for(const id of ids){try{results.push({id,...await action(token,id,kind,product)});}catch(e){results.push({id,error:e.code||'temporarily-unavailable'});}}
  return {results};
 }
 return {action,bulk};
}
