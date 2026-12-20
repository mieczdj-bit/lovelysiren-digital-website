 // Operator-only controlled enrollment switch. Creates the control only when absent.
 import {readFileSync,realpathSync} from 'node:fs';
 import {resolve,relative,isAbsolute,sep} from 'node:path';
 import {createRequire} from 'node:module';
 import {CONTROLLED_PLAYER_GATES,controlledPlayerReference,releaseGateEnabled} from '../functions/src/release-configuration.js';
 import {publishedPolicies} from '../functions/src/accounts.js';
 const [file,...flags]=process.argv.slice(2),apply=flags.includes('--apply'),project='lovelysirendigital-4efeb';
 if(!file||flags.length>1||flags.some(x=>x!=='--apply'))throw Error('Private approved configuration required');
 const rel=relative(realpathSync('.'),realpathSync(file));
 if(!rel||(!rel.startsWith('..'+sep)&&rel!=='..'&&!isAbsolute(rel)))throw Error('Private input required');
 const c=JSON.parse(readFileSync(file,'utf8')),reference=controlledPlayerReference(c);
 if(c.projectId!==project||!reference)throw Error('Approved controlled player configuration required');
 publishedPolicies(c.policies,Date.now());
 const require=createRequire(resolve('functions/package.json'));
 const {initializeApp,applicationDefault}=require('firebase-admin/app'),{getFirestore}=require('firebase-admin/firestore');
 const credential=applicationDefault(),app=initializeApp({projectId:project,credential}),db=getFirestore(app);
 const token=await credential.getAccessToken(),r=await fetch('https://run.googleapis.com/v2/projects/'+project+'/locations/us-central1/services/lovelysirencompanyidentityapi',
  {headers:{Authorization:'Bearer '+token.access_token,'x-goog-user-project':project}});
 if(!r.ok)throw Error('Deployed runtime verification unavailable');
 const service=await r.json(),env=Object.fromEntries((service.template?.containers?.[0]?.env||[]).map(x=>[x.name,x.value]));
 if(controlledPlayerReference(JSON.parse(env.COMPANY_RELEASE_CONFIG||''))!==reference||
  CONTROLLED_PLAYER_GATES.some(g=>!releaseGateEnabled(env,g))||releaseGateEnabled(env,'COMPANY_PUBLIC_ENROLLMENT_ENABLED'))
  throw Error('Matching controlled runtime required');
 const control=db.doc('accountControls/basicIdentity');
 async function check(tx){if((await tx.get(control)).exists)throw Error('Existing control requires manual review');}
 if(!apply){await db.runTransaction(check);console.log('Control review passed. No writes made.');}
 else await db.runTransaction(async tx=>{
  await check(tx);
  tx.create(control,{enabled:true,mode:'controlled-test',enrollmentApproved:false,agePrivacyApproved:false,policy:c.policies,approvalReference:reference});
  tx.create(db.collection('accountEnrollmentAudit').doc(),{action:'controlled-enrollment-enabled',reference,at:Date.now()});
  console.log('Controlled enrollment control prepared.');
 });
