import {unifiedAvatars,assertAvatarGrant} from './avatar-inventory.js';
import {confirmedCustomerBalance} from './customer-avatar-catalog.js';
import {assertEcosystemAccess,companyUsername} from './ecosystem-access.js';
import {productById} from './admin-products.js';
import {WEBSITE_ACHIEVEMENTS,avatarById,achievementSnapshot} from './ecosystem-catalog.js';
import {createHash} from 'node:crypto';
import {serviceControlAllowed} from './service-control.js';
import {verifiedRtaLaunch} from './rta-avatar-access.js';
import {AccountError} from './accounts.js';
const hash=s=>createHash('sha256').update(s).digest('hex');
const fail=(s,c)=>{throw new AccountError(s,c);};
const key=x=>typeof x==='string'&&!['constructor','prototype','__proto__'].includes(x)&&/^[a-z0-9][a-z0-9._-]{0,63}$/.test(x);
const fields=(x,allowed)=>{if(!x||typeof x!=='object'||Array.isArray(x)||Object.keys(x).some(k=>!allowed.includes(k)))fail(400,'invalid-input');};
export function createCompanyFeatures({firestore,context,authorizeService,enabled=()=>false,websiteEnabled=()=>false,clock=Date.now}){
 const {authenticate,read}=context;
 const doc=(c,id)=>firestore.doc(c+'/'+id);
 const empty=()=>({available:0,lifetimeEarned:0,awards:{},transactions:{}});
 async function controlled(tx){const c=(await tx.get(doc('accountControls','features'))).data();if(!enabled()||!serviceControlAllowed(c,clock()))fail(503,'not-ready');return c;}
 async function disposablePermit(tx,a,record){
  const p=(await tx.get(doc('companyUidTestPermits',a.uidKey))).data();
  return p?.enabled===true&&p.websiteAchievementTest===true&&p.purpose==='disposable-test'&&p.approvalReference==='LSD-RELEASE-012B'&&
   p.lsid===record.lovelySirenId&&Number.isSafeInteger(p.expiresAt)&&p.expiresAt>clock();
 }
 function bounded(obj){if(Object.keys(obj).length>=500)fail(409,'capacity-review-required');}
 return {
  async disposableWebsiteEligible(token){
   const a=await authenticate(token);
   return firestore.runTransaction(async tx=>{const {record}=await read(tx,a);return disposablePermit(tx,a,record);});
  },
  async profile(token){const a=await authenticate(token);return firestore.runTransaction(async tx=>{
   await controlled(tx);const {record}=await read(tx,a);
   assertEcosystemAccess(record,'avatars','profile');
   const inventory=await unifiedAvatars(tx,firestore,record.lovelySirenId,clock());
   const rewards=await tx.get(doc('companyRewards',record.lovelySirenId));
   return {lovelySirenId:record.lovelySirenId,companyUsername:companyUsername(record),displayName:record.displayName||companyUsername(record),selectedAvatarId:inventory.ownedIds.includes(record.selectedAvatarId)?record.selectedAvatarId:null,ownedAvatarIds:inventory.ownedIds,balance:record.restrictions?.blockedScopes?.includes('pearls')?null:await confirmedCustomerBalance(tx,firestore,record.lovelySirenId,rewards)};
  });},
  async selectAvatar(input,token){fields(input,['avatarId']);if(!key(input.avatarId))fail(400,'invalid-input');const a=await authenticate(token);
   return firestore.runTransaction(async tx=>{await controlled(tx);const {record,ref}=await read(tx,a);assertEcosystemAccess(record,'avatars');const inv=(await tx.get(doc('companyAvatarInventory',record.lovelySirenId))).data();
    const cfg=(await tx.get(doc('accountControls','features'))).data()||{};
    const av=await assertAvatarGrant(tx,firestore,record.lovelySirenId,input.avatarId,cfg.avatarCollections||[],clock());
    const inventory=await unifiedAvatars(tx,firestore,record.lovelySirenId,clock(),cfg,inv||{});
    if(!inventory.ownedIds.includes(input.avatarId))fail(403,'avatar-not-owned');
    const ir=doc('companyAvatarInventory',record.lovelySirenId);
    tx.set(ir,{...(inv||{}),owned:{...(inv?.owned||{}),[input.avatarId]:inv?.owned?.[input.avatarId]||{kind:av.kind}}});
    tx.update(ref,{selectedAvatarId:input.avatarId});return {selectedAvatarId:input.avatarId};});
  },
  async claimStandard(input,token){fields(input,['avatarId']);if(!key(input.avatarId))fail(400,'invalid-input');const a=await authenticate(token);
   return firestore.runTransaction(async tx=>{const cfg=await controlled(tx),{record}=await read(tx,a);assertEcosystemAccess(record,'avatars');const avatar=await assertAvatarGrant(tx,firestore,record.lovelySirenId,input.avatarId,cfg.avatarCollections||[],clock());
    if(avatar.kind==='special')fail(403,'avatar-unavailable');
    const ref=doc('companyAvatarInventory',record.lovelySirenId),inv=(await tx.get(ref)).data()||{owned:{}};inv.owned??={};inv.owned[input.avatarId]??={kind:avatar.kind};tx.set(ref,inv);return {owned:true};});
  },
  async redeemAvatar(){fail(403,'redemption-disabled');},
  // Only a trusted product backend can submit validated gameplay or award evidence.
  async ingest(input,authorization){
   if(!enabled())fail(503,'not-ready');const service=await authorizeService(authorization);
   fields(input,['lovelySirenId','eventId','gameId','kind','achievementId','stat','value','detail']);
   if(!/^lsid_[0-9a-f-]{36}$/.test(input.lovelySirenId||'')||!key(input.eventId)||!key(input.gameId)||!['stat','achievement'].includes(input.kind))fail(400,'invalid-input');
   if(input.kind==='stat'&&(!key(input.stat)||!Number.isSafeInteger(input.value)||input.value<0||input.value>1000000)||input.kind==='achievement'&&!key(input.achievementId))fail(400,'invalid-input');
   return firestore.runTransaction(async tx=>{
    const cfg=await controlled(tx),identity=(await tx.get(doc('lovelySirenIdentities',input.lovelySirenId))).data();
    if(identity?.state!=='active'||!['basic','full'].includes(identity.membership))fail(403,'account-unavailable');
    assertEcosystemAccess(identity,input.kind==='stat'?'statistics':'achievements',...(input.kind==='achievement'?['pearls']:[]));
    if(!cfg.products?.includes(service.product))fail(403,'product-not-authorized');
    const owner=(await tx.get(doc('companyProductOwners',hash(service.product+':'+input.lovelySirenId)))).data();
    if(owner?.lsid!==input.lovelySirenId)fail(403,'product-not-linked');
    const inboxRef=doc('companyEventInbox',input.lovelySirenId),progressRef=doc('companyProgress',input.lovelySirenId),rewardRef=doc('companyRewards',input.lovelySirenId);
    const eventRef=doc('companyEventRecords',hash(input.lovelySirenId+':'+service.product+':'+input.eventId));
    const recordKey=input.kind==='stat'?service.product+'.'+input.gameId+'.'+input.stat:service.product+'.'+input.achievementId;
    const recordRef=doc(input.kind==='stat'?'companyStatisticRecords':'companyAchievementRecords',hash(input.lovelySirenId+':'+recordKey));
    const [is,ps,rs,es,recordSnap]=await tx.getAll(inboxRef,progressRef,rewardRef,eventRef,recordRef),inbox=is.data()||{},p=ps.data()||{stats:{},achievements:{}},r=rs.data()||empty();
    const eventKey=hash(service.product+':'+input.eventId),fingerprint=hash(JSON.stringify([input.gameId,input.kind,input.achievementId||null,input.stat||null,input.value??null,...(input.detail===undefined?[]:[input.detail])]));
    const priorEvent=es.data()?.fingerprint||inbox[eventKey];
    if(priorEvent){if(priorEvent!==fingerprint)fail(409,'event-conflict');return {duplicate:true};}
    const existing=recordSnap.data();
    if(input.kind==='stat'){
     if(!cfg.stats?.[service.product]?.[input.gameId]?.includes(input.stat))fail(403,'stat-unapproved');
     const old=existing?.value??p.stats[recordKey]??0;
     // RTA's plateMaximum is the most plates in one game, never an additive count.
     if(service.product==='rta'&&input.gameId==='license-plate-hunt'&&input.stat==='plate-maximum'&&input.value>50)fail(400,'invalid-input');
     let next=service.product==='rta'&&input.gameId==='license-plate-hunt'&&input.stat==='plate-maximum'?Math.max(old,input.value):old+input.value;
     let distinct;
     if(service.product==='rta'&&input.gameId==='road-bingo'&&input.stat==='bingo-patterns'){
      const allowed=['single-line','four-corners','postage-stamp','six-pack','letter-x','small-picture-frame','picture-frame','blackout'];
      if(!allowed.includes(input.detail)||input.value!==1)fail(400,'qualifying-value-required');
      if(old&&!Array.isArray(existing?.distinct))fail(409,'stat-review-required');
      distinct=[...new Set([...(existing?.distinct||[]),input.detail])].sort();next=distinct.length;
     }else if(input.detail!==undefined)fail(400,'invalid-input');
     if(!Number.isSafeInteger(next))fail(409,'stat-overflow');
     tx.set(recordRef,{lsid:input.lovelySirenId,key:recordKey,value:next,...(distinct?{distinct}:{})});
    }else{
     const aid=service.product+'.'+input.achievementId,definition=cfg.achievements?.[aid];
     if(!definition||definition.retired||definition.gameId!==input.gameId||!Number.isSafeInteger(definition.points)||definition.points<0||definition.points>100000)fail(403,'achievement-unapproved');
     const tid='award.'+hash(aid),awardRef=doc('companyRewardTransactions',hash(input.lovelySirenId+':'+tid)),award=(await tx.get(awardRef)).data();
     if(!existing&&!p.achievements?.[aid]){
      if(!award&&!r.transactions?.[tid]){
       const balance=await confirmedCustomerBalance(tx,firestore,input.lovelySirenId,rs);
       if(balance===null||!Number.isSafeInteger(r.lifetimeEarned)||r.lifetimeEarned<0||!Number.isSafeInteger(balance+definition.points)||!Number.isSafeInteger(r.lifetimeEarned+definition.points))fail(409,'balance-review-required');
       r.available+=definition.points;r.lifetimeEarned+=definition.points;tx.create(awardRef,{lsid:input.lovelySirenId,kind:'award',achievementId:aid,delta:definition.points,at:clock()});tx.set(rewardRef,r);}
      tx.create(recordRef,{lsid:input.lovelySirenId,...achievementSnapshot(aid,definition,clock())});
     }
    }
    tx.create(eventRef,{lsid:input.lovelySirenId,fingerprint});return {duplicate:false,...(input.kind==='achievement'&&!existing&&!p.achievements?.[recordKey]?{notification:{title:cfg.achievements[recordKey].title||recordKey,points:cfg.achievements[recordKey].points,artwork:cfg.achievements[recordKey].artwork||null}}:{})};
   });
  },
  async websiteVisit(token,event='sign-in',product=null,{disposableOnly=false}={}){
   if(!['sign-in','game-page','achievements-page'].includes(event))fail(400,'invalid-input');
   if(event==='game-page'&&(!key(product)||!productById(product)))fail(400,'invalid-product');
   const a=await authenticate(token);return firestore.runTransaction(async tx=>{
    // Customer website awards have their own approval and never open game ingestion.
    if(!websiteEnabled()&&!disposableOnly)await controlled(tx);
    const {record}=await read(tx,a),id=record.lovelySirenId;
    let resource;
    if(disposableOnly){
     if(!await disposablePermit(tx,a,record))fail(403,'not-authorized');
     if(event==='sign-in'&&(!Number.isFinite(a.authTime)||a.authTime>clock()/1000||clock()/1000-a.authTime>300))
      fail(401,'recent-login-required');
     if(event==='achievements-page'){
      const page=await tx.get(firestore.collection('companyAchievementRecords').where('lsid','==',id).limit(100));
      resource={items:page.docs.map(d=>{const v=d.data();return {key:v.key,title:v.title,description:v.description,
       artwork:v.artwork,completedAt:v.completedAt,points:v.points,origin:v.origin};})};
     }
     if(event==='game-page'){
      const game=productById(product);if(!game?.active)fail(403,'invalid-product');
      resource={product:{id:game.id,name:game.name}};
     }
    }
    assertEcosystemAccess(record,'achievements','pearls');
    const [aid,base]=Object.entries(WEBSITE_ACHIEVEMENTS).find(([,v])=>v.event===event);
    const cfg=(await tx.get(doc('accountControls','features'))).data()||{};const d=cfg.achievements?.[aid]||base;if(!Number.isSafeInteger(d.points)||d.points<0||d.points>100000)fail(403,'achievement-unapproved');if(d.retired)fail(403,'achievement-retired');
    const ar=doc('companyAchievementRecords',hash(id+':'+aid)),tr=doc('companyRewardTransactions',hash(id+':award.'+hash(aid))),rr=doc('companyRewards',id);
    const [as,ts,rs]=await tx.getAll(ar,tr,rr),r=rs.data()||empty();
    if(as.exists||ts.exists)return {duplicate:true,...(resource?{resource}:{})};
    if(!rs.exists){
     const [legacy,ledger]=await Promise.all([tx.get(doc('companyProgress',id)),
      tx.get(firestore.collection('companyRewardTransactions').where('lsid','==',id).limit(1))]);
     if(legacy.exists||!ledger.empty)fail(409,'balance-review-required');
    }
    if(!Number.isSafeInteger(r.available)||r.available<0||!Number.isSafeInteger(r.lifetimeEarned)||r.lifetimeEarned<0||
      !Number.isSafeInteger(r.available+d.points)||!Number.isSafeInteger(r.lifetimeEarned+d.points))fail(409,'balance-review-required');
    r.available+=d.points;r.lifetimeEarned+=d.points;
    tx.create(ar,{lsid:id,...achievementSnapshot(aid,d,clock())});
    tx.create(tr,{lsid:id,kind:'award',achievementId:aid,delta:d.points,at:clock()});
    tx.set(rr,r);return {duplicate:false,notification:{title:d.title,points:d.points,artwork:d.artwork},...(resource?{resource}:{})};
   });
  }
 };
}
