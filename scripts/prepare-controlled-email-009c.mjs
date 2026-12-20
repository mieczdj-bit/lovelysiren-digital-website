 // Operator-only email authorization. Never creates an Auth user or company identity.
 import {readFileSync,realpathSync} from 'node:fs';
 import {resolve,relative,isAbsolute,sep} from 'node:path';
 import {createRequire} from 'node:module';
 import {identityHash} from '../functions/src/company-principal.js';
 import {controlledPlayerReference,releaseGateEnabled,CONTROLLED_PLAYER_GATES} from '../functions/src/release-configuration.js';
 const [file,...flags]=process.argv.slice(2),apply=flags.includes('--apply'),project='lovelysirendigital-4efeb';
 if(!file||flags.length>1||flags.some(x=>x!=='--apply'))throw Error('Private input required');
 const rel=relative(realpathSync('.'),realpathSync(file));
 if(!rel||(!rel.startsWith('..'+sep)&&rel!=='..'&&!isAbsolute(rel)))throw Error('Private input required');
 const c=JSON.parse(readFileSync(file,'utf8'));
 const approved=()=>c.email==='mieczdj@gmail.com'&&typeof c.approvalReference==='string'&&/^[A-Za-z0-9._-]{8,100}$/.test(c.approvalReference)&&
  Number.isSafeInteger(c.expiresAt)&&c.expiresAt>Date.now()&&c.expiresAt<=Date.now()+86400000;
 if(!approved())throw Error('Current scoped player approval required');
 const require=createRequire(resolve('functions/package.json'));
 const {initializeApp,applicationDefault}=require('firebase-admin/app'),{getAuth}=require('firebase-admin/auth'),{getFirestore}=require('firebase-admin/firestore');
 const credential=applicationDefault(),app=initializeApp({projectId:project,credential}),auth=getAuth(app),db=getFirestore(app);
 const token=await credential.getAccessToken(),r=await fetch('https://run.googleapis.com/v2/projects/'+project+'/locations/us-central1/services/lovelysirencompanyidentityapi',
  {headers:{Authorization:'Bearer '+token.access_token,'x-goog-user-project':project}});
 if(!r.ok)throw Error('Deployed runtime verification unavailable');
 const service=await r.json(),env=Object.fromEntries((service.template?.containers?.[0]?.env||[]).map(x=>[x.name,x.value]));
 if(controlledPlayerReference(JSON.parse(env.COMPANY_RELEASE_CONFIG||''))!==c.approvalReference||
  CONTROLLED_PLAYER_GATES.some(g=>!releaseGateEnabled(env,g)))throw Error('Matching controlled runtime required');
 try{await auth.getUserByEmail(c.email);throw Error('Existing identity requires review');}
 catch(e){if(e.code!=='auth/user-not-found')throw e;}
 const ref=db.doc('controlledEnrollmentEmails/'+identityHash(c.email));
 async function check(tx){
  const [control,old]=await tx.getAll(db.doc('accountControls/basicIdentity'),ref);
  if(control.data()?.mode!=='controlled-test'||control.data()?.enabled!==true||old.exists||!approved())throw Error('Enrollment control requires review');
 }
 if(!apply){await db.runTransaction(check);console.log('Email authorization review passed. No writes made.');}
 else{
  await db.runTransaction(async tx=>{
   await check(tx);
   tx.create(ref,{enabled:true,state:'available',purpose:'permanent-player',expiresAt:c.expiresAt,approvalReference:c.approvalReference});
   tx.create(db.collection('accountEnrollmentAudit').doc(),{action:'player-email-authorized',reference:c.approvalReference,expiresAt:c.expiresAt,at:Date.now()});
  });
  console.log('Email enrollment authorized. No account was created.');
 }
