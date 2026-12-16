import {createHash,randomUUID} from 'node:crypto';
import {PRODUCTS,productById} from './admin-products.js';
const hash=s=>createHash('sha256').update(s).digest('hex');
export class AdminError extends Error {constructor(status,code){super(code);this.status=status;this.code=code;}}
const fail=(s,c)=>{throw new AdminError(s,c)};
const categories=['General Announcement','Game Update','New Game Release','Special Event','Holiday Message','Maintenance Notice','Known Issue','Customer Support'];
const idOk=s=>typeof s==='string'&&/^[a-zA-Z0-9_-]{1,128}$/.test(s);
const text=(s,max)=>typeof s==='string'&&s.trim().length>0&&s.length<=max&&!/[<>\x00-\x08]/.test(s);
const fields=(o,allowed)=>{if(!o||typeof o!=='object'||Array.isArray(o)||Object.keys(o).some(k=>!allowed.includes(k)))fail(400,'invalid-input')};
export function createAdminPortal({db,auth,projectId,enabled=()=>false,clock=Date.now}){
 const doc=(c,id)=>db.doc(c+'/'+id);
 async function authorize(token,sensitive=false){
  if(!enabled())fail(503,'not-ready');
  let t;try{t=await auth.verifyIdToken(token,true);const u=await auth.getUser(t.uid);if(u.disabled||!u.emailVerified)fail(403,'not-authorized')}catch{fail(401,'sign-in-required')}
  if(t.aud!==projectId||!idOk(t.uid)||t.firebase?.tenant)fail(403,'not-authorized');
  const p=(await doc('adminPermissions',t.uid).get()).data(),now=clock();
  if(!p?.enabled||!Array.isArray(p.roles)||!p.roles.includes('administrator')||!Number.isFinite(p.sessionExpiresAt)||p.sessionExpiresAt<=now||!Number.isFinite(t.auth_time)||t.auth_time*1000>now||now-t.auth_time*1000>8*3600000)fail(403,'admin-session-expired');
  if(sensitive&&now-t.auth_time*1000>300000)fail(401,'recent-login-required');
  return t.uid;
 }
 function audit(tx,uid,action,resource,id){tx.create(doc('adminAudit',randomUUID()),{uid,action,resource,id,at:clock()});}
 function audience(a){
  fields(a,['kind','products','accountId']);
   if(a.kind==='all'&&Object.keys(a).length===1)return {kind:'all'};
  if(a.kind==='account'&&/^lsid_[0-9a-f-]{36}$/.test(a.accountId||''))return {kind:'account',accountId:a.accountId};
  if(a.kind==='products'&&Array.isArray(a.products)&&a.products.length>0&&a.products.length<=50&&a.products.every(productById))return {kind:'products',products:[...new Set(a.products)]};
  fail(400,'invalid-audience');
 }
 function message(m){
  fields(m,['title','subject','body','audience','category','publishAt','expiresAt','actionUrl']);
  if(!text(m.title,120)||!text(m.subject,160)||!text(m.body,12000)||!categories.includes(m.category)||!Number.isFinite(m.publishAt)||m.expiresAt!=null&&(!Number.isFinite(m.expiresAt)||m.expiresAt<=m.publishAt))fail(400,'invalid-message');
  if(m.actionUrl && !['https://lovelysirendigital.com/'].some(base=>{try{const u=new URL(m.actionUrl);return u.origin===new URL(base).origin&&!u.username&&!u.password}catch{return false}}))fail(400,'invalid-link');
  return {...m,audience:audience(m.audience)};
 }
 function release(r){
  fields(r,['product','platform','version','date','title','summary','features','improvements','fixes','notes']);
  if(!productById(r.product)||!['android','ios','web','windows'].includes(r.platform)||!text(r.version,64)||!/^\d+\.\d+(?:\.\d+)?(?:[-a-zA-Z0-9.]+)?$/.test(r.version)||!/^\d{4}-\d{2}-\d{2}$/.test(r.date||'')||!text(r.title,160)||!text(r.summary,4000))fail(400,'invalid-release');
  for(const k of ['features','improvements','fixes','notes'])if(r[k]!==undefined&&(!Array.isArray(r[k])||r[k].length>50||!r[k].every(v=>text(v,1000))))fail(400,'invalid-release');
  return r;
 }
 async function save(kind,input,token){
  const uid=await authorize(token);fields(input,['id','data']);const id=input.id||randomUUID();if(!idOk(id))fail(400,'invalid-id');
  const data=kind==='mail'?message(input.data):release(input.data),collection=kind==='mail'?'adminMail':'adminReleases',ref=doc(collection,id);
  await db.runTransaction(async tx=>{
   const old=await tx.get(ref);if(old.exists&&old.data().status!=='draft')fail(409,'not-draft');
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
  fields(input,['id','action','confirmed','announce','data']);if(!idOk(input.id))fail(400,'invalid-id');
  const uid=await authorize(token,true),collection=kind==='mail'?'adminMail':'adminReleases',ref=doc(collection,input.id);
  return db.runTransaction(async tx=>{
   const old=await tx.get(ref),v=old.data();if(!v)fail(404,'not-found');
   const action=input.action;
   if(action==='publish'||action==='schedule'){
    if(input.confirmed!==true)fail(400,'confirmation-required');
    if(v.status!=='draft')fail(409,'invalid-state');
    if(kind==='mail'){message(v.data);if(action==='schedule'&&v.data.publishAt<=clock())fail(400,'invalid-time');}
    else release(v.data);
    const status=kind==='mail'&&action==='schedule'?'scheduled':'published';
    const next={...v,status,publishedAt:kind==='mail'?Math.max(clock(),v.data.publishAt):clock(),updatedAt:clock()};
    if(kind==='mail'&&action==='publish'){next.publishedAt=clock();next.status='published';}
    if(kind==='release'&&input.announce){
     const mailId='release-'+input.id,mailRef=doc('adminMail',mailId),existing=await tx.get(mailRef);
     if(!existing.exists)tx.create(mailRef,{status:'draft',createdAt:clock(),updatedAt:clock(),data:message({title:'Release '+v.data.version,subject:v.data.title,body:v.data.summary,audience:{kind:'products',products:[v.data.product]},category:'Game Update',publishAt:clock()})});
    }
    tx.set(ref,next);audit(tx,uid,action,kind,input.id);return {status};
   }
   if(kind==='release'&&action==='correct'&&v.status==='published'){
    if(input.confirmed!==true)fail(400,'confirmation-required');const data=release(input.data);
    if(['product','platform','version'].some(k=>data[k]!==v.data[k]))fail(409,'immutable-version-key');
    tx.create(doc('releaseRevisions',randomUUID()),{id:input.id,previous:v,at:clock(),uid});tx.set(ref,{...v,data,updatedAt:clock()});audit(tx,uid,action,kind,input.id);return {status:'published'};
   }
   const transitions={cancel:['scheduled','draft'],recall:[v.status==='scheduled'?'scheduled':'published','recalled'],archive:[v.status==='published'?'published':'draft','archived'],withdraw:['published','withdrawn']};
   const tr=transitions[action];if(!tr||v.status!==tr[0]||(kind==='mail'&&action==='withdraw')||(kind==='release'&&action!=='withdraw'))fail(409,'invalid-state');
   if(action!=='archive'&&input.confirmed!==true)fail(400,'confirmation-required');
   tx.set(ref,{...v,status:tr[1],updatedAt:clock()});audit(tx,uid,action,kind,input.id);return {status:tr[1]};
  });
 }
 async function list(kind,token,after){
  await authorize(token);const collection=kind==='mail'?'adminMail':'adminReleases';
  let q=db.collection(collection).orderBy('updatedAt','desc').orderBy('__name__','desc').limit(51);
  if(after){if(!Number.isFinite(after.at)||!idOk(after.id))fail(400,'invalid-cursor');q=q.startAfter(after.at,after.id);}
  const snap=await q.get(),items=snap.docs.slice(0,50).map(d=>({id:d.id,...d.data()}));return {items,next:snap.size>50?{at:items.at(-1).updatedAt,id:items.at(-1).id}:null};
 }
 return {authorize,save,transition,list,products:()=>PRODUCTS,categories};
}
