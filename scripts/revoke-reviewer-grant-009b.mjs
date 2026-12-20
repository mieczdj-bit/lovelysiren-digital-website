// Disable only the reviewer grant. Preserve the account and all purchases.
import {readFileSync,realpathSync} from 'node:fs';
import {resolve,relative,isAbsolute,sep} from 'node:path';
import {createRequire} from 'node:module';
import {reviewerGrantKey} from '../functions/src/reviewer-access.js';
const [file,...flags]=process.argv.slice(2),apply=flags.includes('--apply');
if(!file||flags.length>1||flags.some(x=>x!=='--apply'))throw Error('Supply private rollback configuration');
const rel=relative(realpathSync('.'),realpathSync(file));
if(!rel||(!rel.startsWith('..'+sep)&&rel!=='..'&&!isAbsolute(rel)))throw Error('Private configuration required');
const c=JSON.parse(readFileSync(file,'utf8'));
if(!/^lsid_[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(c.lsid||'')||
 !/^[-A-Za-z0-9_]{1,128}$/.test(c.uid||''))throw Error('Verified reviewer binding required');
if(apply&&(typeof c.approvalReference!=='string'||!/^[A-Za-z0-9._-]{8,100}$/.test(c.approvalReference)||
 !Number.isSafeInteger(c.approvalExpiresAt)||c.approvalExpiresAt<=Date.now()||c.approvalExpiresAt>Date.now()+86400000))
 throw Error('Current scoped rollback approval required');
const require=createRequire(resolve('functions/package.json'));
const {initializeApp,applicationDefault}=require('firebase-admin/app');const {getFirestore}=require('firebase-admin/firestore');
const db=getFirestore(initializeApp({projectId:'lovelysirendigital-4efeb',credential:applicationDefault()}));
const ref=db.doc('reviewerAccessGrants/'+reviewerGrantKey(c.lsid));
await db.runTransaction(async tx=>{
 const g=(await tx.get(ref)).data();
 if(!g||g.uid!==c.uid||g.lsid!==c.lsid||g.purpose!=='play-reviewer'||g.product!=='rta')throw Error('Reviewer grant mismatch');
 if(apply){if(c.approvalExpiresAt<=Date.now())throw Error('Approval expired');
  tx.update(ref,{enabled:false,revokedAt:Date.now()});
  tx.create(db.collection('reviewerAccessAudit').doc(),{action:'reviewer-revoked',lsid:c.lsid,uid:c.uid,reference:c.approvalReference,at:Date.now()});}
});
console.log(apply?'Reviewer grant disabled. Account preserved.':'Rollback review passed. No changes made.');
