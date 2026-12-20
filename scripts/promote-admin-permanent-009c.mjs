 // Operator-only permanent role transition. Deploy the matching runtime first.
 import {readFileSync,realpathSync} from 'node:fs';
 import {resolve,relative,isAbsolute,sep} from 'node:path';
 import {createRequire} from 'node:module';
 import {phoneFingerprint,adminRoleDeadline} from '../functions/src/admin-auth.js';
 import {releaseGateEnabled,permanentAdminReference} from '../functions/src/release-configuration.js';
 const [file,...flags]=process.argv.slice(2),apply=flags.includes('--apply');
 if(!file||flags.length>1||flags.some(x=>x!=='--apply'))throw Error('Private input required');
 const rel=relative(realpathSync('.'),realpathSync(file));
 if(!rel||(!rel.startsWith('..'+sep)&&rel!=='..'&&!isAbsolute(rel)))throw Error('Private input must remain outside Git');
 const c=JSON.parse(readFileSync(file,'utf8')),project='lovelysirendigital-4efeb';
 const approved=()=>typeof c.approvalReference==='string'&&/^[A-Za-z0-9._-]{8,100}$/.test(c.approvalReference)&&
  Number.isSafeInteger(c.approvalExpiresAt)&&c.approvalExpiresAt>Date.now()&&c.approvalExpiresAt<=Date.now()+86400000;
 if(!approved())throw Error('Current scoped role-transition approval required');
 const require=createRequire(resolve('functions/package.json'));
 const {initializeApp,applicationDefault}=require('firebase-admin/app'),{getAuth}=require('firebase-admin/auth'),
  {getFirestore,FieldValue}=require('firebase-admin/firestore');
 const credential=applicationDefault(),app=initializeApp({projectId:project,credential}),auth=getAuth(app),db=getFirestore(app);
 // Verify the deployed admin service has the same permanent authorization.
 const token=await credential.getAccessToken();
 const response=await fetch('https://run.googleapis.com/v2/projects/'+project+'/locations/us-central1/services/lovelysirencompanyadminapi',
  {headers:{Authorization:'Bearer '+token.access_token,'x-goog-user-project':project}});
 if(!response.ok)throw Error('Deployed runtime verification unavailable');
 const service=await response.json(),env=Object.fromEntries((service.template?.containers?.[0]?.env||[]).map(x=>[x.name,x.value]));
 const config=JSON.parse(env.COMPANY_RELEASE_CONFIG||'');
 if(!releaseGateEnabled(env,'COMPANY_ADMIN_ENABLED')||permanentAdminReference(config)!==c.approvalReference)
  throw Error('Matching permanent runtime authorization required');
 const user=await auth.getUserByEmail('lovelysirendigital@gmail.com');
 if(user.disabled||!user.emailVerified||!user.providerData?.some(p=>p.providerId==='google.com'))throw Error('Designated Google identity required');
 const role=db.doc('adminPermissions/'+user.uid);
 async function check(tx){
  const [r,all]=await Promise.all([tx.get(role),tx.get(db.collection('adminPermissions').where('enabled','==',true))]);
  const p=r.data();
  if(all.size!==1||all.docs[0].id!==user.uid||!p||p.authorizationMode==='permanent'||p.roles?.length!==1||
   p.roles[0]!=='administrator'||!adminRoleDeadline(p,user,Date.now(),null)||
   !user.multiFactor?.enrolledFactors?.some(f=>f.factorId==='phone'&&f.phoneNumber&&phoneFingerprint(f.phoneNumber)===p.phoneHash))
   throw Error('Existing single administrator and SMS binding required');
 }
 if(!apply){await db.runTransaction(check);console.log('Permanent role review passed. No writes made.');}
 else await db.runTransaction(async tx=>{
  await check(tx);if(!approved())throw Error('Approval expired');
  tx.update(role,{authorizationMode:'permanent',authorizationReference:c.approvalReference,sessionExpiresAt:FieldValue.delete()});
  tx.create(db.collection('adminAudit').doc(),{uid:user.uid,action:'admin-role-permanent',resource:'admin-permission',reference:c.approvalReference,at:Date.now()});
 });
