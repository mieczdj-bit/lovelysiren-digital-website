import {validateAttachments} from './mailbox-actions.js';
import {createHash,randomUUID} from 'node:crypto';
import {productRegistry,productById} from './admin-products.js';
const hash=s=>createHash('sha256').update(s).digest('hex');
export class AdminError extends Error {constructor(status,code){super(code);this.status=status;this.code=code;}}
const fail=(s,c)=>{throw new AdminError(s,c)};
const categories=['General Announcement','Game Update','New Game Release','Special Event','Holiday Message','Maintenance Notice','Known Issue','Customer Support'];
const idOk=s=>typeof s==='string'&&/^[a-zA-Z0-9_-]{1,128}$/.test(s);
const text=(s,max)=>typeof s==='string'&&s.trim().length>0&&s.length<=max&&!/[<>\x00-\x08]/.test(s);
const fields=(o,allowed)=>{if(!o||typeof o!=='object'||Array.isArray(o)||Object.keys(o).some(k=>!allowed.includes(k)))fail(400,'invalid-input')};
export function createAdminPortal({db,sessionAuth,enabled=()=>false,clock=Date.now}){
 const doc=(c,id)=>db.doc(c+'/'+id);
 async function authorize(token,sensitive=false,capability='portal'){
  if(!enabled()||!sessionAuth)fail(503,'not-ready');
  return sessionAuth.check(token,capability,sensitive);
 }
 function audit(tx,uid,action,resource,id){tx.create(doc('adminAudit',randomUUID()),{uid,action,resource,id,at:clock()});}
 function audience(a){
  fields(a,['kind','products','accountId','skus','from','to']);
  if(a.kind==='entitlements'&&Array.isArray(a.skus)&&a.skus.length&&a.skus.length<=50&&a.skus.every(x=>typeof x==='string'&&/^[a-z0-9.-]+:[a-z0-9.-]+$/.test(x)))return {kind:a.kind,skus:[...new Set(a.skus)]};
  if(a.kind==='created'&&Number.isFinite(a.from)&&Number.isFinite(a.to)&&a.from<=a.to)return {kind:a.kind,from:a.from,to:a.to};
   if(a.kind==='all'&&Object.keys(a).length===1)return {kind:'all'};
  if(a.kind==='account'&&/^lsid_[0-9a-f-]{36}$/.test(a.accountId||''))return {kind:'account',accountId:a.accountId};
  if(a.kind==='products'&&Array.isArray(a.products)&&a.products.length>0&&a.products.length<=50&&a.products.every(productById))return {kind:'products',products:[...new Set(a.products)]};
  fail(400,'invalid-audience');
 }
 function message(m,extra=[]){
  fields(m,['title','subject','body','audience','category','publishAt','expiresAt','actionUrl','accountsOnly','attachments']);
  if(!text(m.title,120)||!text(m.subject,160)||!text(m.body,12000)||!categories.includes(m.category)||!Number.isFinite(m.publishAt)||(!Number.isFinite(m.expiresAt)||m.expiresAt<=m.publishAt))fail(400,'invalid-message');
  if(m.actionUrl && !['https://lovelysirendigital.com/'].some(base=>{try{const u=new URL(m.actionUrl);return u.origin===new URL(base).origin&&!u.username&&!u.password}catch{return false}}))fail(400,'invalid-link');
  const a=audience(m.audience),attachments=validateAttachments(m.attachments,extra);
  if(m.accountsOnly===false&&['account','created','entitlements'].includes(a.kind))fail(400,'private-audience');
  return {...m,audience:a,accountsOnly:m.accountsOnly!==false,attachments};
 }
 function release(r){
  fields(r,['product','platform','version','date','title','summary','features','improvements','fixes','notes']);
  if(!productById(r.product)||!['android','ios','web','windows'].includes(r.platform)||!text(r.version,64)||!/^\d+\.\d+(?:\.\d+)?(?:[-a-zA-Z0-9.]+)?$/.test(r.version)||!/^\d{4}-\d{2}-\d{2}$/.test(r.date||'')||!text(r.title,160)||!text(r.summary,4000))fail(400,'invalid-release');
  for(const k of ['features','improvements','fixes','notes'])if(r[k]!==undefined&&(!Array.isArray(r[k])||r[k].length>50||!r[k].every(v=>text(v,1000))))fail(400,'invalid-release');
  return r;
 }
 async function save(kind,input,token){
  const uid=await authorize(token,false,kind==='mail'?'mail':'releases');fields(input,['id','data']);const id=input.id||randomUUID();if(!idOk(id))fail(400,'invalid-id');
  const catalog=kind==='mail'?(await doc('accountControls','features').get()).data()?.avatarCollections||[]:[];
  const data=kind==='mail'?message(input.data,catalog):release(input.data),collection=kind==='mail'?'adminMail':'adminReleases',ref=doc(collection,id);
  await db.runTransaction(async tx=>{
   const old=await tx.get(ref);if(old.exists&&old.data().status!=='draft')fail(409,'not-draft');
   if(kind==='mail'&&data.audience.kind==='account'){
    const account=(await tx.get(doc('lovelySirenIdentities',data.audience.accountId))).data();
    if(account?.state!=='active')fail(409,'account-unavailable');
   }
   if(kind==='release'){
    const unique=doc('releaseKeys',hash([data.product,data.platform,data.version].join(':'))),u=await tx.get(unique);
    if(u.exists&&u.data().id!==id)fail(409,'duplicate-version');
    if(old.exists){const v=old.data().data;const prior=doc('releaseKeys',hash([v.product,v.platform,v.version].join(':')));if(prior.path!==unique.path)tx.delete(prior);}
    tx.set(unique,{id});
   }
   tx.set(ref,{data,status:'draft',updatedAt:clock(),createdAt:old.data()?.createdAt||clock()});audit(tx,uid,'save-draft',kind,id);
  });return {id};
 }
 async function transition(kind,input,token){
  if(!['mail','release'].includes(kind))fail(400,'invalid-kind');
  fields(input,['id','action','confirmed','announce','data']);if(!idOk(input.id))fail(400,'invalid-id');
  const uid=await authorize(token,true,kind==='mail'?'mail':'releases'),collection=kind==='mail'?'adminMail':'adminReleases',ref=doc(collection,input.id);
  return db.runTransaction(async tx=>{
   const old=await tx.get(ref),v=old.data();if(!v)fail(404,'not-found');
   const action=input.action;
   if(action==='publish'||action==='schedule'){
    if(kind==='release'&&action==='schedule')fail(400,'invalid-action');
    if(input.confirmed!==true)fail(400,'confirmation-required');
    if(v.status!=='draft')fail(409,'invalid-state');
    if(kind==='mail'){const catalog=(await tx.get(doc('accountControls','features'))).data()?.avatarCollections||[];message(v.data,catalog);if(v.data.expiresAt<=clock()||action==='schedule'&&v.data.publishAt<=clock())fail(400,'invalid-time');}
    else release(v.data);
    const status=kind==='mail'&&action==='schedule'?'scheduled':'published';
    const next={...v,status,publishedAt:kind==='mail'?Math.max(clock(),v.data.publishAt):clock(),updatedAt:clock()};
    if(kind==='mail'){
     const a=v.data.audience;
     if(a.kind==='account'){
      const account=(await tx.get(doc('lovelySirenIdentities',a.accountId))).data();
      if(account?.state!=='active')fail(409,'account-unavailable');
     }
     next.deliveryTargets=a.kind==='account'?['account:'+a.accountId]:a.kind==='products'?a.products.map(p=>'product:'+p):['all'];
     next.syncAt=next.publishedAt;
    }
    if(kind==='mail'&&action==='publish'){if(v.data.expiresAt<=clock())fail(400,'invalid-time');next.publishedAt=Math.max(clock(),v.data.publishAt);next.syncAt=next.publishedAt;next.status=v.data.publishAt>clock()?'scheduled':'published';}
    if(kind==='release'&&input.announce){
     const mailId='release-'+input.id,mailRef=doc('adminMail',mailId),existing=await tx.get(mailRef);
     if(!existing.exists)tx.create(mailRef,{status:'draft',createdAt:clock(),updatedAt:clock(),data:message({title:'Release '+v.data.version,subject:v.data.title,body:v.data.summary,audience:{kind:'products',products:[v.data.product]},category:'Game Update',publishAt:clock(),expiresAt:clock()+30*86400000})});
    }
    tx.set(ref,next);audit(tx,uid,action,kind,input.id);return {status:next.status};
   }
   if(kind==='release'&&action==='correct'&&v.status==='published'){
    if(input.confirmed!==true)fail(400,'confirmation-required');const data=release(input.data);
    if(['product','platform','version'].some(k=>data[k]!==v.data[k]))fail(409,'immutable-version-key');
    tx.create(doc('releaseRevisions',randomUUID()),{id:input.id,previous:v,at:clock(),uid});tx.set(ref,{...v,data,updatedAt:clock()});audit(tx,uid,action,kind,input.id);return {status:'published'};
   }
   const transitions={cancel:['scheduled','draft'],recall:[v.status==='scheduled'?'scheduled':'published','recalled'],archive:[v.status==='published'?'published':'draft','archived'],withdraw:['published','withdrawn']};
   const tr=transitions[action];if(!tr||v.status!==tr[0]||(kind==='mail'&&action==='withdraw')||(kind==='release'&&action!=='withdraw'))fail(409,'invalid-state');
   if(action!=='archive'&&input.confirmed!==true)fail(400,'confirmation-required');
   tx.set(ref,{...v,status:tr[1],updatedAt:clock(),...(kind==='mail'&&v.deliveryTargets?{syncAt:clock()}: {})});audit(tx,uid,action,kind,input.id);return {status:tr[1]};
  });
 }
 async function preview(token,input){
  await authorize(token,false,'mail');const catalog=(await doc('accountControls','features').get()).data()?.avatarCollections||[];const m=message(input,catalog),a=m.audience;
  let estimate=null;
  if(a.kind==='account')estimate=1;
  else if(a.kind==='created'){const q=await db.collection('lovelySirenIdentities').where('createdAt','>=',a.from).where('createdAt','<=',a.to).limit(1001).get();estimate=q.size<=1000?q.docs.filter(d=>d.data().state==='active').length:null;}
  else if(a.kind==='all'){const q=await db.collection('lovelySirenIdentities').where('state','==','active').limit(1001).get();estimate=q.size<=1000?q.size:null;}
  return {message:m,estimatedAccounts:estimate,includesGuests:!m.accountsOnly&&['all','products'].includes(a.kind)};
 }
 async function list(kind,token,after){
  await authorize(token,false,kind==='mail'?'mail':'releases');const collection=kind==='mail'?'adminMail':'adminReleases';
  let q=db.collection(collection).orderBy('updatedAt','desc').orderBy('__name__','desc').limit(51);
  if(after){if(!Number.isFinite(after.at)||!idOk(after.id))fail(400,'invalid-cursor');q=q.startAfter(after.at,after.id);}
  const snap=await q.get(),items=snap.docs.slice(0,50).map(d=>({id:d.id,...d.data()}));return {items,next:snap.size>50?{at:items.at(-1).updatedAt,id:items.at(-1).id}:null};
 }
 return {authorize,save,transition,list,preview,products:productRegistry,categories};
}
