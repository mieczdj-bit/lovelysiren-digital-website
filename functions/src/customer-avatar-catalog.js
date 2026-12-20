import {AVATARS} from './ecosystem-catalog.js';
import {createHash} from 'node:crypto';
const badges=['Sports car','Camper','Route 66','Bingo','Scavenger hunt','License plate','Music wheel','Roadblock','Letters','Trophy'];
async function verifiedRtaLaunch(tx,db,lsid){
 const key=createHash('sha256').update('rta:'+lsid).digest('hex');
 const [launch,owner]=await tx.getAll(db.doc('companyProductLaunches/'+key),db.doc('companyProductOwners/'+key));
 const l=launch.data(),o=owner.data();
 return l?.event==='installed-app-opened'&&l.product==='rta'&&l.lsid===lsid&&
  ['android','ios','windows','macos','linux'].includes(l.platform)&&Number.isSafeInteger(l.firstOpenedAt)&&
  l.firstOpenedAt>0&&l.firstOpenedAt<=Date.now()&&/^[a-f0-9]{64}$/.test(l.productKey||'')&&
  o?.lsid===lsid&&o.productKey===l.productKey;
}
export async function customerAvatarCatalog(tx,db,lsid){
 const opened=await verifiedRtaLaunch(tx,db,lsid);
 return AVATARS.filter(a=>a.kind==='standard'||a.kind==='game'&&opened).map(a=>({
  id:a.id,artwork:a.artwork,kind:a.kind,
  label:a.kind==='standard'?'Cartoon portrait '+a.id.split('-')[1]:badges[Number(a.id.split('-')[1])-1]
 }));
}
// A missing balance is zero only for an account with no legacy progress or ledger.
export async function confirmedCustomerBalance(tx,db,lsid,rewards){
 if(rewards.exists){
  const n=rewards.data()?.available;
  return Number.isSafeInteger(n)&&n>=0?n:null;
 }
 const [progress,ledger]=await Promise.all([
  tx.get(db.doc('companyProgress/'+lsid)),
  tx.get(db.collection('companyRewardTransactions').where('lsid','==',lsid).limit(1))
 ]);
 return !progress.exists&&ledger.empty?0:null;
}
