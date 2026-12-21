import {readFileSync,realpathSync} from 'node:fs';
import {resolve,relative,isAbsolute,sep} from 'node:path';
import {createRequire} from 'node:module';
import {identityHash,uidIdentityKey} from '../functions/src/company-principal.js';
import {CONTROLLED_PLAYER_GATES,releaseGateEnabled} from '../functions/src/release-configuration.js';
const [file,...flags]=process.argv.slice(2),apply=flags.includes('--apply'),project='lovelysirendigital-4efeb';
if(!file||flags.length>1||flags.some(x=>x!=='--apply'))throw Error('Private file required');
const rel=relative(realpathSync('.'),realpathSync(file));
if(!rel||(!rel.startsWith('..'+sep)&&rel!=='..'&&!isAbsolute(rel)))throw Error('Private file must be outside repository');
const c=JSON.parse(readFileSync(file,'utf8')),emails=c.emails?.map(x=>String(x).trim().toLowerCase());
const reserved=new Set(['lovelysirendigital@gmail.com','mieczdj@gmail.com','developer@lovelysirendigital.com','mieczdjm@gmail.com']);
const approved=()=>c.projectId===project&&c.approvalReference==='LSD-RELEASE-015'&&
 Number.isSafeInteger(c.expiresAt)&&c.expiresAt>Date.now()&&c.expiresAt<=Date.now()+86400000&&
 Array.isArray(emails)&&emails.length===4&&new Set(emails).size===4&&
 emails.every(e=>e.length<=254&&/^\S+@[^\s@]+\.[^\s@]+$/.test(e)&&!reserved.has(e));
if(!approved())throw Error('Four distinct approved identities and bounded expiry required');
const require=createRequire(resolve('functions/package.json'));
const {initializeApp,applicationDefault}=require('firebase-admin/app'),{getAuth}=require('firebase-admin/auth'),{getFirestore}=require('firebase-admin/firestore');
const cred=applicationDefault(),app=initializeApp({projectId:project,credential:cred}),auth=getAuth(app),db=getFirestore(app);
const token=await cred.getAccessToken(),r=await fetch('https://run.googleapis.com/v2/projects/'+project+'/locations/us-central1/services/lovelysirencompanyidentityapi',
 {headers:{Authorization:'Bearer '+token.access_token,'x-goog-user-project':project}});
if(!r.ok)throw Error('Runtime verification unavailable');
const service=await r.json(),env=Object.fromEntries((service.template?.containers?.[0]?.env||[]).map(x=>[x.name,x.value]));
if(CONTROLLED_PLAYER_GATES.some(g=>!releaseGateEnabled(env,g))||env.COMPANY_PUBLIC_ENROLLMENT_ENABLED!=='false')throw Error('Controlled runtime required');
const newEmails=[];
for(const email of emails){
 let user;try{user=await auth.getUserByEmail(email);}catch(e){if(e.code!=='auth/user-not-found')throw e;}
 if(!user){newEmails.push(email);continue;}
 const [identity,admin]=await db.getAll(db.doc('firebaseIdentities/'+uidIdentityKey(project,user.uid)),db.doc('adminPermissions/'+user.uid));
 if(user.disabled||!user.emailVerified||!user.providerData.some(p=>p.providerId==='google.com')||
  !identity.data()?.lovelySirenId||admin.exists)throw Error('Existing identity requires individual review');
}
await db.runTransaction(async tx=>{
 const refs=newEmails.map(e=>db.doc('controlledEnrollmentEmails/'+identityHash(e)));
 const [control,...prior]=await tx.getAll(db.doc('accountControls/basicIdentity'),...refs);
 if(control.data()?.enabled!==true||control.data()?.mode!=='controlled-test'||prior.some(s=>s.exists)||!approved())
  throw Error('Enrollment controls require review');
 if(apply){
  refs.forEach(ref=>tx.create(ref,{enabled:true,state:'available',purpose:'permanent-player',provider:'google.com',
   expiresAt:c.expiresAt,approvalReference:c.approvalReference}));
  tx.create(db.collection('accountEnrollmentAudit').doc(),{action:'family-email-authorized',count:refs.length,
   reference:c.approvalReference,expiresAt:c.expiresAt,at:Date.now()});
 }
});
console.log(JSON.stringify({applied:apply,newPermits:newEmails.length,existingIdentities:4-newEmails.length,accountsCreated:0}));
