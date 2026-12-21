import {unifiedAvatars} from './avatar-inventory.js';
export async function customerAvatarCatalog(tx,db,lsid){
 return (await unifiedAvatars(tx,db,lsid)).catalog;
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
