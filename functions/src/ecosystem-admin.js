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
 return {list,update};
}
