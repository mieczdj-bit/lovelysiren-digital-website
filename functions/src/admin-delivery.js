import {createHash} from 'node:crypto';
import {AdminError} from './admin-portal.js';
import {productById} from './admin-products.js';
const hash=s=>createHash('sha256').update(s).digest('hex');
const accountOk=s=>typeof s==='string'&&/^lsid_[0-9a-f-]{36}$/.test(s);
const fail=(status,code)=>{throw new AdminError(status,code)};
export function createAdminDelivery({db,clock=Date.now,authorizeCustomer=async()=>null,verifyWriteAccount}){
 const productCheck=p=>{if(!productById(p))fail(400,'invalid-product')};
 async function identity(token){if(!token)return null;const a=await authorizeCustomer(token);if(!accountOk(a))fail(403,'not-authorized');return a}
 const eligible=(a,product,account)=>a.kind==='all'||a.kind==='products'&&a.products.includes(product)||a.kind==='account'&&account===a.accountId;
 const active=(m,now)=>['published','scheduled'].includes(m.status)&&m.publishedAt<=now&&(!m.data.expiresAt||m.data.expiresAt>now);
 async function retrieve({product,token,after=0}){
  productCheck(product);const account=await identity(token),now=clock();
  const cursor=typeof after==='object'&&after!==null?after:{at:after,id:''};
  if(!Number.isFinite(cursor.at)||cursor.at<0||cursor.at>now||typeof cursor.id!=='string'||cursor.id.length>128)fail(400,'invalid-cursor');
  const targets=['all','product:'+product,...(account?['account:'+account]:[])];
  let q=db.collection('adminMail').where('deliveryTargets','array-contains-any',targets).where('syncAt','<=',now).orderBy('syncAt').orderBy('__name__').limit(101);
  if(cursor.id)q=q.startAfter(cursor.at,cursor.id);else if(cursor.at)q=q.where('syncAt','>',cursor.at);
  const snap=await q.get(),docs=snap.docs.slice(0,100);
  const reads=account&&docs.length?await db.getAll(...docs.map(d=>db.doc('adminMailRead/'+hash(account+':'+d.id)))):[];
  const messages=docs.flatMap((d,i)=>{const m=d.data();
   if(!eligible(m.data.audience,product,account))return [];
   if(!active(m,now))return [{id:d.id,removed:true,updatedAt:m.syncAt}];
   return [{id:d.id,subject:m.data.subject,body:m.data.body,category:m.data.category,actionUrl:m.data.actionUrl||null,publishedAt:m.publishedAt,expiresAt:m.data.expiresAt||null,updatedAt:m.syncAt,readAt:reads[i]?.data()?.readAt||null}];
  });
  return {messages,cursor:docs.length?{at:docs.at(-1).data().syncAt,id:docs.at(-1).id}:cursor,serverTime:now,hasMore:snap.size>100};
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
  productCheck(product);const account=await identity(token);
  if(!account||!/^[-a-zA-Z0-9_]{1,128}$/.test(id))fail(403,'not-authorized');
  const ref=db.doc('adminMail/'+id);
  await db.runTransaction(async tx=>{if(verifyWriteAccount&&await verifyWriteAccount(tx,token)!==account)fail(403,'not-authorized');
   const m=(await tx.get(ref)).data();if(!m||!active(m,clock())||!eligible(m.data.audience,product,account))fail(404,'not-found');
   const read=db.doc('adminMailRead/'+hash(account+':'+id)),old=await tx.get(read);
   if(!old.exists)tx.create(read,{account,id,readAt:clock()});});
 }
 async function readChanges(token,after={at:0,id:''}){
  const account=await identity(token);
  if(!account||!after||!Number.isFinite(after.at)||after.at<0||after.at>clock()||typeof after.id!=='string'||after.id.length>128)fail(403,'not-authorized');
  let query=db.collection('adminMailRead').where('account','==',account).orderBy('readAt').orderBy('__name__').limit(101);
  if(after.id)query=query.startAfter(after.at,after.id);else if(after.at)query=query.where('readAt','>',after.at);
  const q=await query.get();
  const docs=q.docs.slice(0,100);
  return {items:docs.map(d=>({id:d.data().id,readAt:d.data().readAt})),after:docs.length?{at:docs.at(-1).data().readAt,id:docs.at(-1).id}:after,hasMore:q.size>100};
 }
 return {retrieve,releases,markRead,readChanges};
}
