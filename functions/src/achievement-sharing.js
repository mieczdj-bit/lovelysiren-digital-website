import {randomBytes,createHash} from 'node:crypto';
import {AccountError} from './accounts.js';
import {assertEcosystemAccess} from './ecosystem-access.js';
const hash=s=>createHash('sha256').update(s).digest('hex');
const fail=(s,c)=>{throw new AccountError(s,c)};
export function createAchievementSharing({db,context,enabled=()=>false,clock=Date.now}){
 async function create(token,key){
  if(!enabled())fail(503,'not-ready');
  if(typeof key!=='string'||!/^[a-z0-9][a-z0-9._-]{0,100}$/.test(key))fail(400,'invalid-input');
  const a=await context.authenticate(token);return createAuthorized(a,key);
 }
 async function createAuthorized(a,key){
  if(!enabled()||typeof key!=='string'||!/^[a-z0-9][a-z0-9._-]{0,100}$/.test(key))fail(400,'invalid-input');
  const secret=randomBytes(32).toString('base64url');
  return db.runTransaction(async tx=>{
   const {record}=await context.read(tx,a);assertEcosystemAccess(record,'sharing','achievements');
   const earned=await tx.get(db.doc('companyAchievementRecords/'+hash(record.lovelySirenId+':'+key))),v=earned.data();
   if(!v||v.lsid!==record.lovelySirenId||!v.title||!v.origin)fail(404,'not-found');
   // Public snapshot deliberately contains no account identifier or earning timestamp.
   tx.create(db.doc('publicAchievementShares/'+hash(secret)),{achievementId:key,title:v.title,description:v.description||'',origin:v.origin,artwork:v.artwork||null,version:v.definitionVersion||1});
   tx.create(db.doc('achievementShareOwners/'+hash(secret)),{lsid:record.lovelySirenId});
   tx.create(db.doc('companyAchievementShares/'+hash(record.lovelySirenId+':'+secret)),{lsid:record.lovelySirenId,shareHash:hash(secret)});
   return {url:'https://lovelysirendigital.com/achievement.html?share='+secret};
  });
 }
 async function read(secret){
  if(!enabled())fail(503,'not-ready');
  if(typeof secret!=='string'||!/^[-A-Za-z0-9_]{43}$/.test(secret))fail(404,'not-found');
  const key=hash(secret);
  return db.runTransaction(async tx=>{
   const [s,owner]=await tx.getAll(db.doc('publicAchievementShares/'+key),db.doc('achievementShareOwners/'+key));
   if(!s.exists||!owner.exists)fail(404,'not-found');
   const account=(await tx.get(db.doc('lovelySirenIdentities/'+owner.data().lsid))).data();
   try{assertEcosystemAccess(account,'sharing','achievements')}catch{fail(404,'not-found')}
  const {achievementId,title,description,origin,artwork,version}=s.data();return {achievementId,title,description,origin,artwork,version};
  });
 }
 return {create,createAuthorized,read};
}
