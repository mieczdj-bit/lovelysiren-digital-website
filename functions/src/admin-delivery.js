import {createHash} from 'node:crypto';
import {AdminError,createAdminPortal} from './admin-portal.js';
const hash=s=>createHash('sha256').update(s).digest('hex');
export function createAdminDelivery({db,clock=Date.now,authorizeCustomer}){
 const active=(m,now)=>['published','scheduled'].includes(m.status)&&m.publishedAt<=now&&(!m.data.expiresAt||m.data.expiresAt>now);
 async function retrieve({product,token,after=0}){
  if(product!=='road-trip-arcade')throw new AdminError(400,'invalid-input');
  const account=token?await authorizeCustomer(token):null,now=clock();
  // Include tombstones in bounded incremental results so clients can remove recalled messages.
  const cursor=typeof after==='object'&&after!==null?after:{at:after,id:''};
  if(!Number.isFinite(cursor.at)||cursor.at<0||typeof cursor.id!=='string'||cursor.id.length>128)throw new AdminError(400,'invalid-cursor');
  let query=db.collection('adminMail').orderBy('updatedAt').orderBy('__name__').limit(100);
  if(cursor.id)query=query.startAfter(cursor.at,cursor.id);else query=query.where('updatedAt','>',cursor.at);
  const q=await query.get();
  return {messages:q.docs.flatMap(d=>{const m=d.data(),a=m.data.audience;
   if(!['published','scheduled','recalled','archived'].includes(m.status))return [];
   if(!(a.kind==='all'||a.kind==='products'&&a.products.includes(product)||a.kind==='account'&&account===a.accountId))return [];
   if(!active(m,now))return [{id:d.id,removed:true,updatedAt:m.updatedAt,...(m.status==='scheduled'&&m.publishedAt>now?{availableAt:m.publishedAt}:{})}];
   return [{id:d.id,subject:m.data.subject,body:m.data.body,category:m.data.category,actionUrl:m.data.actionUrl||null,publishedAt:m.publishedAt,expiresAt:m.data.expiresAt||null,updatedAt:m.updatedAt}];
  }),cursor:q.size?{at:q.docs.at(-1).data().updatedAt,id:q.docs.at(-1).id}:cursor,serverTime:now,hasMore:q.size===100};
 }
 async function releases(product,after){
  let q=db.collection('adminReleases').where('data.product','==',product).where('status','==','published').orderBy('data.date','desc').orderBy('__name__','desc').limit(51);
  if(after)q=q.startAfter(after.date,after.id);
  const s=await q.get(),items=s.docs.slice(0,50).map(d=>({id:d.id,status:'published',...d.data().data}));
  return {items,next:s.size>50?{date:items.at(-1).date,id:items.at(-1).id}:null};
 }
 async function markRead(token,product,id){
  const account=await authorizeCustomer(token);
  if(!account||!/^lsid_[0-9a-f-]{36}$/.test(account)||!/^[-a-zA-Z0-9_]{1,128}$/.test(id))throw new AdminError(403,'not-authorized');
  const ref=db.doc('adminMail/'+id);
  await db.runTransaction(async tx=>{const m=(await tx.get(ref)).data();if(!m||!active(m,clock())||!(m.data.audience.kind==='all'||m.data.audience.kind==='products'&&m.data.audience.products.includes(product)||m.data.audience.kind==='account'&&m.data.audience.accountId===account))throw new AdminError(404,'not-found');
   tx.set(db.doc('adminMailRead/'+hash(account+':'+id)),{account,id,readAt:clock()});});
 }
 return {retrieve,releases,markRead};
}
