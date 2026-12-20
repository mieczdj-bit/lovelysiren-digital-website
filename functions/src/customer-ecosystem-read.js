import {AccountError} from './accounts.js';
import {assertEcosystemAccess} from './ecosystem-access.js';
import {AVATARS} from './ecosystem-catalog.js';
import {productRegistry} from './admin-products.js';
import {displayMetadata} from './portal-display.js';
const fail=(status,code)=>{throw new AccountError(status,code);};

// Separate customer read authorization. No trusted caller, award or write path.
export function customerEcosystemReadEnabled(env,identityEnabled,now=Date.now()){
 if(env.COMPANY_CUSTOMER_ECOSYSTEM_READ_ENABLED!=='true'||!identityEnabled())return false;
 let config;try{config=JSON.parse(env.COMPANY_RELEASE_CONFIG||'');}catch{return false;}
 const a=config.customerEcosystemReadAuthorization;
 return a?.mode==='self-read-v1'&&typeof a.reference==='string'&&/^[A-Za-z0-9._-]{8,100}$/.test(a.reference)&&
  Number.isSafeInteger(a.approvedAt)&&a.approvedAt>0&&a.approvedAt<=now;
}
export function createCustomerEcosystemRead({firestore,context,enabled=()=>false}){
 return async(input,token)=>{
  if(!enabled())fail(503,'not-ready');
  if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).some(k=>!['section','after'].includes(k)))fail(400,'invalid-input');
  const {section,after}=input;
  if(!['summary','achievements','statistics'].includes(section)||after!==undefined&&
   (section==='summary'||typeof after!=='string'||!/^[a-f0-9]{64}$/.test(after)))fail(400,'invalid-input');
  const principal=await context.authenticate(token);
  return firestore.runTransaction(async tx=>{
   const {record}=await context.read(tx,principal),id=record.lovelySirenId;
   assertEcosystemAccess(record,'profile');
   if(section==='summary'){
    const blocked=record.restrictions?.blockedScopes||[];
    const [rewards,inventory]=await tx.getAll(firestore.doc('companyRewards/'+id),firestore.doc('companyAvatarInventory/'+id));
    const balance=rewards.data()?.available,owned=inventory.data()?.owned||{};
    const avatars=blocked.includes('avatars')?[]:AVATARS.filter(a=>a.kind==='standard'&&Object.hasOwn(owned,a.id))
     .map(({id,artwork})=>({id,artwork}));
    const selected=record.selectedAvatarId||'cartoon-1'; // Existing profile default.
    return {balance:blocked.includes('pearls')||!Number.isSafeInteger(balance)?null:balance,
     ownedAvatars:avatars.map(({id})=>({id})),catalog:{avatars},selectedAvatarId:!blocked.includes('avatars')&&AVATARS.some(a=>a.kind==='standard'&&a.id===selected)?selected:null,
     products:productRegistry().map(({id,serviceId,name})=>({id,serviceId,name}))};
   }
   assertEcosystemAccess(record,section);
   const collection=section==='achievements'?'companyAchievementRecords':'companyStatisticRecords';
   let query=firestore.collection(collection).where('lsid','==',id).orderBy('__name__').limit(101);
   if(after)query=query.startAfter(after);
   const snap=await tx.get(query),docs=snap.docs.slice(0,100);
   const config=(await tx.get(firestore.doc('accountControls/features'))).data()||{},products=productRegistry();
   const items=docs.flatMap(d=>{
    const v=d.data(),metadata=displayMetadata(section,v,config,products);
    if(section==='statistics'&&!metadata.statId)return [];
    return [section==='achievements'
     ?{key:v.key,title:v.title,description:v.description,artwork:v.artwork,completedAt:v.completedAt,points:v.points,origin:v.origin,...metadata}
     :{key:v.key,value:v.value,...metadata}];
   });
   return {items,next:snap.size>100?docs.at(-1).id:null};
  });
 };
}
