import {createHash} from 'node:crypto';
import {AccountError} from './accounts.js';
const hash=s=>createHash('sha256').update(s).digest('hex');
const fail=(s,c)=>{throw new AccountError(s,c);};
const key=x=>typeof x==='string'&&!['constructor','prototype','__proto__'].includes(x)&&/^[a-z0-9][a-z0-9._-]{0,63}$/.test(x);
const fields=(x,allowed)=>{if(!x||typeof x!=='object'||Array.isArray(x)||Object.keys(x).some(k=>!allowed.includes(k)))fail(400,'invalid-input');};
export function createCompanyFeatures({firestore,context,authorizeService,enabled=()=>false,clock=Date.now}){
 const {authenticate,read}=context;
 const doc=(c,id)=>firestore.doc(c+'/'+id);
 const empty=()=>({available:0,lifetimeEarned:0,awards:{},transactions:{}});
 async function controlled(tx){const c=(await tx.get(doc('accountControls','features'))).data();if(!enabled()||c?.enabled!==true||c.mode!=='controlled-test')fail(503,'not-ready');return c;}
 function bounded(obj){if(Object.keys(obj).length>=500)fail(409,'capacity-review-required');}
 return {
  async profile(token){const a=await authenticate(token);return firestore.runTransaction(async tx=>{
   await controlled(tx);const {record}=await read(tx,a);
   const inv=(await tx.get(doc('companyAvatarInventory',record.lovelySirenId))).data()||{};
   return {lovelySirenId:record.lovelySirenId,selectedAvatarId:record.selectedAvatarId||null,ownedAvatarIds:Object.keys(inv.owned||{})};
  });},
  async selectAvatar(input,token){fields(input,['avatarId']);if(!key(input.avatarId))fail(400,'invalid-input');const a=await authenticate(token);
   return firestore.runTransaction(async tx=>{await controlled(tx);const {record,ref}=await read(tx,a);const inv=(await tx.get(doc('companyAvatarInventory',record.lovelySirenId))).data();
    if(!inv?.owned?.[input.avatarId])fail(403,'avatar-not-owned');tx.update(ref,{selectedAvatarId:input.avatarId});return {selectedAvatarId:input.avatarId};});
  },
  async claimStandard(input,token){fields(input,['avatarId']);if(!key(input.avatarId))fail(400,'invalid-input');const a=await authenticate(token);
   return firestore.runTransaction(async tx=>{const cfg=await controlled(tx),{record}=await read(tx,a);if(!cfg.standardAvatars?.includes(input.avatarId))fail(403,'avatar-unavailable');
    const ref=doc('companyAvatarInventory',record.lovelySirenId),inv=(await tx.get(ref)).data()||{owned:{}};inv.owned[input.avatarId]??={kind:'standard'};tx.set(ref,inv);return {owned:true};});
  },
  async redeemAvatar(input,token){fields(input,['avatarId','requestId']);if(!key(input.avatarId)||!key(input.requestId))fail(400,'invalid-input');const a=await authenticate(token);
   return firestore.runTransaction(async tx=>{const cfg=await controlled(tx),{record}=await read(tx,a),cost=cfg.premiumAvatars?.[input.avatarId];
    if(!Number.isSafeInteger(cost)||cost<=0)fail(403,'avatar-unavailable');
    const invRef=doc('companyAvatarInventory',record.lovelySirenId),rewardRef=doc('companyRewards',record.lovelySirenId);
    const transactionRef=doc('companyRewardTransactions',hash(record.lovelySirenId+':'+input.requestId));
    const [is,rs,ts]=await tx.getAll(invRef,rewardRef,transactionRef),inv=is.data()||{owned:{}},r=rs.data()||empty(),prior=ts.data()||r.transactions[input.requestId];
    if(prior){if(prior.kind!=='redeem'||prior.avatarId!==input.avatarId)fail(409,'request-conflict');return {available:r.available,owned:true};}
    if(inv.owned[input.avatarId])fail(409,'avatar-already-owned');
    if(!Number.isSafeInteger(r.available)||r.available<cost)fail(403,'insufficient-points');
    r.available-=cost;const entry={kind:'redeem',avatarId:input.avatarId,delta:-cost,at:clock(),lsid:record.lovelySirenId};
    tx.create(transactionRef,entry);
    inv.owned[input.avatarId]={kind:'premium',transactionId:input.requestId};tx.set(rewardRef,r);tx.set(invRef,inv);return {available:r.available,owned:true};
   });
  },
  // Only a trusted product backend can submit validated gameplay or award evidence.
  async ingest(input,authorization){
   if(!enabled())fail(503,'not-ready');const service=await authorizeService(authorization);
   fields(input,['lovelySirenId','eventId','gameId','kind','achievementId','stat','value']);
   if(!/^lsid_[0-9a-f-]{36}$/.test(input.lovelySirenId||'')||!key(input.eventId)||!key(input.gameId)||!['stat','achievement'].includes(input.kind))fail(400,'invalid-input');
   if(input.kind==='stat'&&(!key(input.stat)||!Number.isSafeInteger(input.value)||input.value<0||input.value>1000000)||input.kind==='achievement'&&!key(input.achievementId))fail(400,'invalid-input');
   return firestore.runTransaction(async tx=>{
    const cfg=await controlled(tx),identity=(await tx.get(doc('lovelySirenIdentities',input.lovelySirenId))).data();
    if(identity?.state!=='active'||identity.membership!=='full')fail(403,'account-unavailable');
    if(!cfg.products?.includes(service.product))fail(403,'product-not-authorized');
    const owner=(await tx.get(doc('companyProductOwners',hash(service.product+':'+input.lovelySirenId)))).data();
    if(!owner)fail(403,'product-not-linked');
    const inboxRef=doc('companyEventInbox',input.lovelySirenId),progressRef=doc('companyProgress',input.lovelySirenId),rewardRef=doc('companyRewards',input.lovelySirenId);
    const eventRef=doc('companyEventRecords',hash(input.lovelySirenId+':'+service.product+':'+input.eventId));
    const recordKey=input.kind==='stat'?service.product+'.'+input.gameId+'.'+input.stat:service.product+'.'+input.achievementId;
    const recordRef=doc(input.kind==='stat'?'companyStatisticRecords':'companyAchievementRecords',hash(input.lovelySirenId+':'+recordKey));
    const [is,ps,rs,es,recordSnap]=await tx.getAll(inboxRef,progressRef,rewardRef,eventRef,recordRef),inbox=is.data()||{},p=ps.data()||{stats:{},achievements:{}},r=rs.data()||empty();
    const eventKey=hash(service.product+':'+input.eventId),fingerprint=hash(JSON.stringify([input.gameId,input.kind,input.achievementId||null,input.stat||null,input.value??null]));
    const priorEvent=es.data()?.fingerprint||inbox[eventKey];
    if(priorEvent){if(priorEvent!==fingerprint)fail(409,'event-conflict');return {duplicate:true};}
    const existing=recordSnap.data();
    if(input.kind==='stat'){
     if(!cfg.stats?.[service.product]?.[input.gameId]?.includes(input.stat))fail(403,'stat-unapproved');
     const next=(existing?.value??p.stats[recordKey]??0)+input.value;if(!Number.isSafeInteger(next))fail(409,'stat-overflow');
     tx.set(recordRef,{lsid:input.lovelySirenId,key:recordKey,value:next});
    }else{
     const aid=service.product+'.'+input.achievementId,definition=cfg.achievements?.[aid];
     if(!definition||definition.gameId!==input.gameId||!Number.isSafeInteger(definition.points)||definition.points<0||definition.points>100000)fail(403,'achievement-unapproved');
     const tid='award.'+hash(aid),awardRef=doc('companyRewardTransactions',hash(input.lovelySirenId+':'+tid)),award=(await tx.get(awardRef)).data();
     if(!existing&&!p.achievements[aid]){
      tx.create(recordRef,{lsid:input.lovelySirenId,key:aid,completedAt:clock()});
      if(!award&&!r.transactions[tid]){r.available+=definition.points;r.lifetimeEarned+=definition.points;tx.create(awardRef,{lsid:input.lovelySirenId,kind:'award',achievementId:aid,delta:definition.points,at:clock()});}
     }
    }
    tx.create(eventRef,{lsid:input.lovelySirenId,fingerprint});tx.set(rewardRef,r);return {duplicate:false};
   });
  },
  async websiteVisit(token){
   const a=await authenticate(token);return firestore.runTransaction(async tx=>{
    const cfg=await controlled(tx),{record}=await read(tx,a),definition=cfg.achievements?.['company.website-visit'];
    if(!definition||!Number.isSafeInteger(definition.points)||definition.points<0||definition.points>100000)fail(403,'achievement-unapproved');
    const pr=doc('companyProgress',record.lovelySirenId),rr=doc('companyRewards',record.lovelySirenId);
    const [ps,rs]=await tx.getAll(pr,rr),p=ps.data()||{stats:{},achievements:{}},r=rs.data()||empty(),aid='company.website-visit',tid='award.'+hash(aid);
    const ar=doc('companyAchievementRecords',hash(record.lovelySirenId+':'+aid)),tr=doc('companyRewardTransactions',hash(record.lovelySirenId+':'+tid));
    const [achievement,transaction]=await tx.getAll(ar,tr);
    if(achievement.exists||p.achievements[aid]||transaction.exists||r.transactions[tid])return {duplicate:true};
    r.available+=definition.points;r.lifetimeEarned+=definition.points;
    tx.create(ar,{lsid:record.lovelySirenId,key:aid,completedAt:clock()});
    tx.create(tr,{lsid:record.lovelySirenId,kind:'award',achievementId:aid,delta:definition.points,at:clock()});
    tx.set(rr,r);return {duplicate:false};
   });
  }
 };
}
