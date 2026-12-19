// Operator-only rollback. Default is read-only. Never deletes an Auth user.
import {readFileSync,realpathSync} from 'node:fs';
import {resolve,relative,isAbsolute,sep} from 'node:path';
import {createRequire} from 'node:module';

const [file,...flags]=process.argv.slice(2);
if(!file||flags.length>1||flags.some(f=>f!=='--apply'))throw Error('Supply private rollback JSON and optionally --apply');
const path=realpathSync(file),rel=relative(realpathSync('.'),path);
if(!rel||(!rel.startsWith('..'+sep)&&rel!=='..'&&!isAbsolute(rel)))throw Error('Private input must remain outside Git');
const c=JSON.parse(readFileSync(path,'utf8'));
if(typeof c.uid!=='string'||!/^[-A-Za-z0-9_]{1,128}$/.test(c.uid))throw Error('Verified administrator UID required');
if(flags.includes('--apply')&&(typeof c.approvalReference!=='string'||!/^[A-Za-z0-9._-]{8,100}$/.test(c.approvalReference)||
 !Number.isSafeInteger(c.approvalExpiresAt)||c.approvalExpiresAt<=Date.now()||c.approvalExpiresAt>Date.now()+86400000))
 throw Error('Current scoped rollback approval required');
const require=createRequire(resolve('functions/package.json'));
const {initializeApp,applicationDefault}=require('firebase-admin/app');
const {getAuth}=require('firebase-admin/auth');
const {getFirestore}=require('firebase-admin/firestore');
const app=initializeApp({projectId:'lovelysirendigital-4efeb',credential:applicationDefault()});
const auth=getAuth(app),db=getFirestore(app),user=await auth.getUser(c.uid);
if(user.email?.toLowerCase()!=='lovelysirendigital@gmail.com'||
 !user.providerData.some(p=>p.providerId==='google.com'))throw Error('Designated administrator binding required');
const role=db.doc('adminPermissions/'+c.uid),audit=db.collection('adminAudit').doc();
function validate(s){const r=s.data();if(!r||!Array.isArray(r.roles)||r.roles.length!==1||r.roles[0]!=='administrator')
 throw Error('Unexpected role; manual review required');}
validate(await role.get());
if(!flags.includes('--apply'))console.log('Rollback review passed. No changes made.');
else{
 await db.runTransaction(async tx=>{
  validate(await tx.get(role));
  if(c.approvalExpiresAt<=Date.now())throw Error('Rollback approval expired');
  tx.update(role,{enabled:false,sessionExpiresAt:Date.now()});
  tx.create(audit,{uid:c.uid,action:'admin-role-revoked',resource:'admin-permission',reference:c.approvalReference,at:Date.now()});
 });
 // Role checks already deny access. Retry this operation if revocation fails.
 await auth.revokeRefreshTokens(c.uid);
 console.log('Administrator role disabled and refresh tokens revoked.');
}
