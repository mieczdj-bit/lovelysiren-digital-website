import {assertEcosystemAccess} from './ecosystem-access.js';
import {createHash} from 'node:crypto';
import {AdminError} from './admin-portal.js';
import {productById,PRODUCTS} from './admin-products.js';
const hash=s=>createHash('sha256').update(s).digest('hex');
const accountOk=s=>typeof s==='string'&&/^lsid_[0-9a-f-]{36}$/.test(s);
const fail=(status,code)=>{throw new AdminError(status,code)};
export function createAdminDelivery({db,clock=Date.now,authorizeCustomer=async()=>null,verifyWriteAccount,registry=PRODUCTS}){
 const productCheck=p=>{if(!registry.some(g=>g.id===p&&g.active))fail(400,'invalid-product')};
 async function identity(token){if(!token)return null;const a=await authorizeCustomer(token);if(!accountOk(a))fail(403,'not-authorized');return a}
 const eligible=(a,product,account)=>a.kind==='all'||a.kind==='products'&&a.products.includes(product)||a.kind==='account'&&account===a.accountId;
 const active=(m,now)=>['published','scheduled'].includes(m.status)&&m.publishedAt<=now&&(!m.data.expiresAt||m.data.expiresAt>now);
 async function retrieve({product,token,after=0,company=false}){
  if(!company)productCheck(product);const account=await identity(token),now=clock();
  if(company&&!account)fail(403,'not-authorized');
  const cursor=typeof after==='object'&&after!==null?after:{at:after,id:''};
  if(!Number.isFinite(cursor.at)||cursor.at<0||cursor.at>now||typeof cursor.id!=='string'||cursor.id.length>128)fail(400,'invalid-cursor');
  let products=company?[]:[product];
  if(company){const index=(await db.doc('companyProductIndex/'+account).get()).data()||{};
   products=registry.filter(p=>p.active&&index[p.serviceId||p.id]).map(p=>p.id);
  }
  let record=null,purchases=[];
  if(account){record=(await db.doc('lovelySirenIdentities/'+account).get()).data();assertEcosystemAccess(record,'mail');const q=await db.collection('verifiedPurchaseLinks').where('lovelySirenId','==',account).limit(501).get();if(q.size>500)fail(409,'capacity-review-required');purchases=q.docs.map(d=>d.data());}
  const targets=['all',...products.map(p=>'product:'+p),...(account?['account:'+account]:[])];
  // Firestore array-contains-any permits at most 30 values. Merge ordered
  // batches by document ID before applying the shared cursor.
  const batches=[];
  for(let i=0;i<targets.length;i+=30){
   let q=db.collection('adminMail').where('deliveryTargets','array-contains-any',targets.slice(i,i+30)).where('syncAt','<=',now).orderBy('syncAt').orderBy('__name__').limit(101);
   if(cursor.id)q=q.startAfter(cursor.at,cursor.id);else if(cursor.at)q=q.where('syncAt','>',cursor.at);
   batches.push(q.get());
  }
  const unique=new Map();for(const snap of await Promise.all(batches))for(const d of snap.docs)unique.set(d.id,d);
  const ordered=[...unique.values()].sort((a,b)=>a.data().syncAt-b.data().syncAt||(a.id<b.id?-1:a.id>b.id?1:0));
  const docs=ordered.slice(0,100);
  const reads=account&&docs.length?await db.getAll(...docs.map(d=>db.doc('adminMailRead/'+hash(account+':'+d.id)))):[];
  const messages=docs.flatMap((d,i)=>{const m=d.data();
   const a=m.data.audience;
   if(!account&&(m.data.accountsOnly!==false||!['all','products'].includes(a.kind)))return [];
   let allowed=a.kind==='all'||a.kind==='account'&&a.accountId===account||a.kind==='products'&&products.some(p=>a.products.includes(p));
   if(a.kind==='created')allowed=!!record&&record.createdAt>=a.from&&record.createdAt<=a.to;
   if(a.kind==='entitlements')allowed=!!account&&purchases.some(p=>p.state==='active'&&a.skus.includes(p.product+':'+p.sku));
   if(!allowed)return [];
   if(reads[i]?.data()?.deletedAt)return [{id:d.id,removed:true,updatedAt:m.syncAt}];
   if(!active(m,now))return [{id:d.id,removed:true,updatedAt:m.syncAt}];
   return [{id:d.id,subject:m.data.subject,body:m.data.body,category:m.data.category,actionUrl:m.data.actionUrl||null,publishedAt:m.publishedAt,expiresAt:m.data.expiresAt||null,updatedAt:m.syncAt,readAt:reads[i]?.data()?.readAt||null,attachments:m.data.attachments||[],claimed:reads[i]?.data()?.claimed||false}];
  });
  return {messages,cursor:docs.length?{at:docs.at(-1).data().syncAt,id:docs.at(-1).id}:cursor,serverTime:now,hasMore:ordered.length>100};
 }
 async function releases(product,after){
  productCheck(product);
  if(after&&(!/^\d{4}-\d{2}-\d{2}$/.test(after.date||'')||!/^[-a-zA-Z0-9_]{1,128}$/.test(after.id||'')))fail(400,'invalid-cursor');
  let q=db.collection('adminReleases').where('data.product','==',product).where('status','==','published').orderBy('data.date','desc').orderBy('__name__','desc').limit(51);
  if(after)q=q.startAfter(after.date,after.id);
  const s=await q.get(),items=s.docs.slice(0,50).map(d=>({id:d.id,status:'published',...d.data().data}));
  return {items,next:s.size>50?{date:items.at(-1).date,id:items.at(-1).id}:null};
 }
 async function markRead(token,product,id){
  if(product!==null)productCheck(product);const account=await identity(token);
  if(!account||!/^[-a-zA-Z0-9_]{1,128}$/.test(id))fail(403,'not-authorized');
  const ref=db.doc('adminMail/'+id);
  await db.runTransaction(async tx=>{if(verifyWriteAccount&&await verifyWriteAccount(tx,token)!==account)fail(403,'not-authorized');
   const m=(await tx.get(ref)).data();
   let allowed=m&&eligible(m.data.audience,product,account);
   if(m&&product===null&&m.data.audience.kind==='products'){
    const index=(await tx.get(db.doc('companyProductIndex/'+account))).data()||{};
    allowed=registry.some(p=>p.active&&index[p.serviceId||p.id]&&m.data.audience.products.includes(p.id));
   }
   if(!m||!active(m,clock())||!allowed)fail(404,'not-found');
   const read=db.doc('adminMailRead/'+hash(account+':'+id)),old=await tx.get(read);
   tx.set(read,{...(old.data()||{}),account,id,updatedAt:clock(),readAt:old.data()?.readAt||clock()});});
 }
 async function readChanges(token,after={at:0,id:''}){
  const account=await identity(token);
  if(!account||!after||!Number.isFinite(after.at)||after.at<0||after.at>clock()||typeof after.id!=='string'||after.id.length>128)fail(403,'not-authorized');
  let query=db.collection('adminMailRead').where('account','==',account).orderBy('updatedAt').orderBy('__name__').limit(101);
  if(after.id)query=query.startAfter(after.at,after.id);else if(after.at)query=query.where('updatedAt','>',after.at);
  const q=await query.get();
  const docs=q.docs.slice(0,100);
  return {items:docs.map(d=>({id:d.data().id,readAt:d.data().readAt,claimed:!!d.data().claimed,deleted:!!d.data().deletedAt})),after:docs.length?{at:docs.at(-1).data().updatedAt,id:docs.at(-1).id}:after,hasMore:q.size>100};
 }
 return {retrieve,releases,markRead,readChanges};
}
