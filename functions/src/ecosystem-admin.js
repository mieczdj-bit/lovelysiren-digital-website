import {randomUUID} from 'node:crypto';
import {AdminError} from './admin-portal.js';
import {WEBSITE_ACHIEVEMENTS,AVATARS,approvedArtwork} from './ecosystem-catalog.js';
const fail=(s,c)=>{throw new AdminError(s,c)};
export function createEcosystemAdmin({db,authorize,clock=Date.now}){
 const key=s=>typeof s==='string'&&!['constructor','prototype','__proto__'].includes(s)&&/^[a-z0-9][a-z0-9.-]{0,63}$/.test(s);
 async function list(token){await authorize(token,false,'catalog');const cfg=(await db.doc('accountControls/features').get()).data()||{};return {achievements:{...WEBSITE_ACHIEVEMENTS,...cfg.achievements},avatars:[...AVATARS,...(cfg.avatarCollections||[])]};}
 async function update(token,input){
  const uid=await authorize(token,true,'catalog');
  if(!input||!key(input.id)||!['retire','update','create','avatar-collection','artwork'].includes(input.action)||input.confirmed!==true)fail(400,'invalid-input');
  const ref=db.doc('accountControls/features');
  return db.runTransaction(async tx=>{
   const snap=await tx.get(ref),cfg=snap.data()||{},prior=cfg.achievements?.[input.id]||WEBSITE_ACHIEVEMENTS[input.id];
   if(input.action==='artwork'){
    const name=input.artwork;if(typeof name!=='string'||! /^[a-z0-9][a-z0-9-]{0,60}\.(svg|webp)$/.test(name))fail(400,'invalid-artwork');
    tx.set(ref,{approvedArtwork:[...new Set([...(cfg.approvedArtwork||[]),name])]},{merge:true});
    tx.create(db.doc('adminAudit/'+randomUUID()),{uid,action:input.action,resource:'artwork',id:input.id,at:clock()});return {updated:true};
   }
   if(input.action==='avatar-collection'){
    const a=input.avatars;if(!Array.isArray(a)||!a.length||a.length>50||a.some(v=>!key(v.id)||!key(v.collection)||!['standard','game','special'].includes(v.kind)||!approvedArtwork(v.artwork,cfg.approvedArtwork||[])||v.kind==='game'&&!key(v.product)))fail(400,'invalid-catalog');
    const all=[...AVATARS,...(cfg.avatarCollections||[])];if(a.some(v=>all.some(x=>x.id===v.id))||new Set(a.map(v=>v.id)).size!==a.length)fail(409,'duplicate-id');
    tx.set(ref,{avatarCollections:[...(cfg.avatarCollections||[]),...a.map(v=>({id:v.id,collection:v.collection,kind:v.kind,artwork:v.artwork,...(v.product?{product:v.product}:{})}))]},{merge:true});
    tx.create(db.doc('adminAudit/'+randomUUID()),{uid,action:input.action,resource:'avatars',id:input.id,at:clock()});return {updated:true};
   }
   const next={...prior};
   if(input.action==='create'){
    const d=input.definition;if(prior)fail(409,'duplicate-id');
    if(!d||typeof d.title!=='string'||!d.title.trim()||d.title.length>100||typeof d.description!=='string'||d.description.length>500||!key(d.origin)||!key(d.gameId)||!key(d.event)||!approvedArtwork(d.artwork,cfg.approvedArtwork||[])||!Number.isSafeInteger(d.points)||d.points<0||d.points>100000)fail(400,'invalid-definition');
    if(Object.values({...WEBSITE_ACHIEVEMENTS,...cfg.achievements}).some(a=>a.title===d.title||a.artwork===d.artwork))fail(409,'duplicate-definition');
    Object.assign(next,{title:d.title,description:d.description,origin:d.origin,gameId:d.gameId,event:d.event,artwork:d.artwork,points:d.points,version:0});
   }else if(!prior)fail(404,'not-found');
   if(input.action==='retire')next.retired=true;
   else if(input.action==='update'){if(!Number.isSafeInteger(input.points)||input.points<0||input.points>100000)fail(400,'invalid-value');next.points=input.points;}
   next.version=prior?(prior.version||1)+1:1;
   tx.create(db.doc('companyAchievementRevisions/'+randomUUID()),{id:input.id,previous:prior||null,next,uid,at:clock()});
   tx.set(ref,{achievements:{...(cfg.achievements||{}),[input.id]:next}},{merge:true});
   tx.create(db.doc('adminAudit/'+randomUUID()),{uid,action:input.action,resource:'achievement',id:input.id,at:clock()});
   return {definition:next};
  });
 }
 // Read-only reconciliation. Distinct identities are never merged on matching email.
 async function consolidationPlan(token,input){
  await authorize(token,true,'catalog');
  if(!input||!/^lsid_[0-9a-f-]{36}$/.test(input.source||'')||!/^lsid_[0-9a-f-]{36}$/.test(input.target||'')||input.source===input.target)fail(400,'invalid-input');
  return db.runTransaction(async tx=>{
   const ids=[input.source,input.target],records=await tx.getAll(...ids.map(id=>db.doc('lovelySirenIdentities/'+id)));
   if(records.some(r=>!r.exists||r.data().state!=='active'))fail(409,'account-unavailable');
   const inventory=[],details=[];
   for(const id of ids){
    const [balance,avatars,achievements,ledger,claims]=await Promise.all([
     tx.get(db.doc('companyRewards/'+id)),tx.get(db.doc('companyAvatarInventory/'+id)),
     tx.get(db.collection('companyAchievementRecords').where('lsid','==',id).limit(501)),
     tx.get(db.collection('companyRewardTransactions').where('lsid','==',id).limit(501)),
     tx.get(db.collection('adminMailRead').where('account','==',id).limit(501))
    ]);
     details.push({achievements:new Map(achievements.docs.map(d=>[d.data().key,d.data()])),ledger:new Map(ledger.docs.map(d=>{const v=d.data();return [v.achievementId?'achievement:'+v.achievementId:v.messageId?'mail:'+v.messageId+':'+v.kind+':'+(v.avatarId||''):d.id,v]})),claims:new Map(claims.docs.filter(d=>d.data().claimed).map(d=>[d.data().id,d.data()])),avatars:new Set(Object.keys(avatars.data()?.owned||{}))});
    inventory.push({id,balance:balance.data()?.available||0,lifetime:balance.data()?.lifetimeEarned||0,avatars:Object.keys(avatars.data()?.owned||{}).length,achievements:achievements.size,ledger:ledger.size,mailStates:claims.size,needsPagination:[achievements,ledger,claims].some(s=>s.size>500)});
   }
   const overlap=(field)=>[...details[0][field].keys()].filter(k=>details[1][field].has(k));
   const sharedAchievements=overlap('achievements'),sharedMail=overlap('claims'),sharedLedger=overlap('ledger');
   return {state:'manual-review-required',automaticMergeAllowed:false,inventory,overlap:{achievements:sharedAchievements.length,mail:sharedMail.length,ledger:sharedLedger.length,avatars:[...details[0].avatars].filter(k=>details[1].avatars.has(k)).length},conflicts:['identity-ownership','duplicate-achievements','ledger-reconciliation','avatar-selection','mail-claim-deduplication','purchase-ownership']};
  });
 }
 async function restrict(token,input){
  const uid=await authorize(token,true,'catalog');
  if(!input||!/^lsid_[0-9a-f-]{36}$/.test(input.lovelySirenId||'')||input.confirmed!==true||!Array.isArray(input.blockedScopes)||input.blockedScopes.some(s=>!['achievements','pearls','mail','avatars','statistics','products','purchases','sharing','profile'].includes(s))||typeof input.reason!=='string'||!/^[-a-z0-9]{1,64}$/.test(input.reason))fail(400,'invalid-input');
  return db.runTransaction(async tx=>{
   const ref=db.doc('lovelySirenIdentities/'+input.lovelySirenId),snap=await tx.get(ref);
   if(snap.data()?.state!=='active')fail(404,'not-found');
   tx.update(ref,{restrictions:{blockedScopes:[...new Set(input.blockedScopes)],reason:input.reason,updatedAt:clock()}});
   tx.create(db.doc('adminAudit/'+randomUUID()),{uid,action:'set-restrictions',resource:'account',id:input.lovelySirenId,at:clock()});return {updated:true};
  });
 }
 return {list,update,restrict,consolidationPlan};
}
