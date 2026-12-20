// Operator-only. The private invitation draft is distributed through a secure channel.
import {readFileSync,realpathSync} from 'node:fs';
import {resolve,relative,isAbsolute,sep} from 'node:path';
import {createRequire} from 'node:module';
import {identityHash} from '../functions/src/company-principal.js';
const [input,draft,...flags]=process.argv.slice(2),apply=flags.includes('--apply');
if(!input||!draft||flags.length>1||flags.some(x=>x!=='--apply'))throw Error('Supply private input and invitation draft');
const root=realpathSync('.'),inside=p=>{const r=relative(root,realpathSync(p));return !r||(!r.startsWith('..'+sep)&&r!=='..'&&!isAbsolute(r));};
if(inside(input)||inside(draft))throw Error('Private files must remain outside Git');
const c=JSON.parse(readFileSync(input,'utf8')),d=JSON.parse(readFileSync(draft,'utf8')),i=d.document;
const valid=()=>typeof c.expectedEmail==='string'&&c.expectedEmail.trim().toLowerCase()==='developer@lovelysirendigital.com'&&
 typeof d.invitation==='string'&&/^[-A-Za-z0-9_]{43}$/.test(d.invitation)&&d.documentPath==='registrationInvitations/'+identityHash(d.invitation)&&
 i?.enabled===true&&i.state==='available'&&i.purpose==='play-reviewer'&&i.emailHash===identityHash(c.expectedEmail.trim().toLowerCase())&&
 Number.isSafeInteger(i.expiresAt)&&i.expiresAt>Date.now()&&i.expiresAt<=Date.now()+86400000&&
 Number.isSafeInteger(i.permitExpiresAt)&&i.permitExpiresAt>=i.expiresAt&&i.permitExpiresAt<=Date.now()+90*86400000;
if(!valid())throw Error('Invalid reviewer invitation scope');
if(apply&&(typeof c.approvalReference!=='string'||!/^[A-Za-z0-9._-]{8,100}$/.test(c.approvalReference)||
 !Number.isSafeInteger(c.approvalExpiresAt)||c.approvalExpiresAt<=Date.now()||c.approvalExpiresAt>Date.now()+86400000))
 throw Error('Current scoped approval required');
if(!apply)console.log('Invitation draft valid. No cloud changes made.');
else{
 const require=createRequire(resolve('functions/package.json'));
 const {initializeApp,applicationDefault}=require('firebase-admin/app');
 const {getAuth}=require('firebase-admin/auth');const {getFirestore}=require('firebase-admin/firestore');
 const app=initializeApp({projectId:'lovelysirendigital-4efeb',credential:applicationDefault()}),auth=getAuth(app),db=getFirestore(app);
 try{await auth.getUserByEmail(c.expectedEmail.trim().toLowerCase());throw Error('Existing identity requires manual review');}
 catch(e){if(e.code!=='auth/user-not-found')throw e;}
 await db.runTransaction(async tx=>{
  const control=(await tx.get(db.doc('accountControls/basicIdentity'))).data();
  if(control?.enabled!==true||control.mode!=='controlled-test'||!valid()||c.approvalExpiresAt<=Date.now())throw Error('Controlled enrollment approval unavailable');
  tx.create(db.doc(d.documentPath),{...i,approvalReference:c.approvalReference});
  tx.create(db.collection('accountEnrollmentAudit').doc(),{action:'reviewer-invitation',reference:c.approvalReference,expiresAt:i.expiresAt,at:Date.now()});
 });
 console.log('Scoped reviewer invitation created. No password or user created.');
}
