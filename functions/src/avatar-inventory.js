import {AVATARS,avatarById} from './ecosystem-catalog.js';
import {verifiedRtaLaunch,verifiedProductLaunch} from './rta-avatar-access.js';
import {AccountError} from './accounts.js';

const labels=['Sports car','Camper','Route 66','Bingo','Scavenger hunt','License plate','Music wheel','Roadblock','Letters','Trophy'];
export function avatarPresentation(a){return {id:a.id,kind:a.kind,artwork:a.artwork,
 label:a.label||(a.kind==='standard'&&a.collection==='cartoon'?'Cartoon portrait '+a.id.split('-')[1]:a.product==='rta'?labels[Number(a.id.split('-')[1])-1]:a.id)};}

// Ownership is the union of standard entitlement, verified launch and recorded
// grants for approved catalog entries. A recorded game grant never bypasses launch.
export async function unifiedAvatars(tx,db,lsid,now=Date.now(),config,inventory){
 const [cfg,inv]=await Promise.all([
  config===undefined?tx.get(db.doc('accountControls/features')).then(s=>s.data()||{}):config,
  inventory===undefined?tx.get(db.doc('companyAvatarInventory/'+lsid)).then(s=>s.data()||{}):inventory
 ]);
 const opened=await verifiedRtaLaunch(tx,db,lsid,now);
 const catalog=[...AVATARS,...(cfg.avatarCollections||[])];
 const owned=[];
 for(const a of catalog){
  if(a.kind==='standard'||a.kind==='special'&&inv.owned?.[a.id]||a.kind==='game'&&
   (a.product==='rta'?opened:await verifiedProductLaunch(tx,db,lsid,a.product,now)))owned.push(a);
 }
 return {catalog:owned.map(avatarPresentation),ownedIds:owned.map(a=>a.id),opened};
}
export async function assertAvatarGrant(tx,db,lsid,id,extra=[],now=Date.now()){
 const a=avatarById(id,extra);
 if(!a||!['standard','game','special'].includes(a.kind))throw new AccountError(403,'avatar-unavailable');
 if(a.kind==='game'&&!await verifiedProductLaunch(tx,db,lsid,a.product,now))throw new AccountError(403,'avatar-unavailable');
 return a;
}
