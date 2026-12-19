// Local operator tool. Uses ADC and a verified Google ID token from GIS.
// No browser-accessible provisioning endpoint is deployed.
import {createServer} from 'node:http';
import {readFileSync,realpathSync} from 'node:fs';
import {createHash,randomBytes,randomUUID} from 'node:crypto';
import {createRequire} from 'node:module';
import {resolve,relative,isAbsolute,sep} from 'node:path';
import {bootstrapOperatorOptions} from './bootstrap-operator-options.mjs';

const require=createRequire(resolve('functions/package.json'));
const {initializeApp,applicationDefault}=require('firebase-admin/app');
const {getAuth}=require('firebase-admin/auth');
const {getFirestore}=require('firebase-admin/firestore');
const {OAuth2Client}=require('google-auth-library');
const project='lovelysirendigital-4efeb';
const {file,apply,port,origin,host}=bootstrapOperatorOptions(process.argv.slice(2),8765);
const privatePath=realpathSync(file),root=realpathSync('.');
const rel=relative(root,privatePath);
if(!rel||(!rel.startsWith('..'+sep)&&rel!=='..'&&!isAbsolute(rel)))throw Error('Private configuration must be outside the repository');
const c=JSON.parse(readFileSync(privatePath,'utf8'));
// Release 007 authorizes only the initial company Google account.
if(typeof c.expectedEmail!=='string'||c.expectedEmail.toLowerCase()!=='lovelysirendigital@gmail.com')
 throw Error('Only the designated initial administrator is eligible for Release 007');
if(apply&&(typeof c.phone!=='string'||!/^\+[1-9]\d{7,14}$/.test(c.phone)||
 typeof c.approvalReference!=='string'||! /^[A-Za-z0-9._-]{8,100}$/.test(c.approvalReference)||
 !Number.isSafeInteger(c.roleExpiresAt)||c.roleExpiresAt<=Date.now()||c.roleExpiresAt>Date.now()+86400000))
 throw Error('Invalid private operator configuration or role expiry (maximum 24 hours)');
const credential=applicationDefault(),app=initializeApp({projectId:project,credential});
const auth=getAuth(app),db=getFirestore(app),google=new OAuth2Client();
const digest=s=>createHash('sha256').update(s).digest('hex');
const nonce=randomBytes(32).toString('base64url');
async function config(){
 const token=await credential.getAccessToken();
 const base='https://identitytoolkit.googleapis.com';
 async function get(path){const r=await fetch(base+path,{headers:{Authorization:'Bearer '+token.access_token,'x-goog-user-project':project}});if(!r.ok)throw Error('Identity configuration unavailable');return r.json();}
 const [settings,provider]=await Promise.all([
  get('/admin/v2/projects/'+project+'/config?fields=client.permissions,mfa,blockingFunctions,smsRegionConfig'),
  get('/v2/projects/'+project+'/defaultSupportedIdpConfigs/google.com')]);
 if(!settings.client?.permissions?.disabledUserSignup||settings.mfa?.state!=='ENABLED'||
  !settings.mfa.enabledProviders?.includes('PHONE_SMS')||!settings.blockingFunctions?.triggers?.beforeCreate?.functionUri||
  !provider.enabled||!provider.clientId)throw Error('Required closed-signup, guard or SMS configuration missing');
 return provider.clientId;
}
const clientId=await config();
async function provision(idToken){
 const ticket=await google.verifyIdToken({idToken,audience:clientId}),p=ticket.getPayload();
 if(!p||!['accounts.google.com','https://accounts.google.com'].includes(p.iss)||p.nonce!==nonce||
  p.email_verified!==true||p.email?.toLowerCase()!==c.expectedEmail.toLowerCase()||!/^\d{5,128}$/.test(p.sub||''))
  throw Error('Google identity verification failed');
 let user;
 try{user=await auth.getUserByProviderUid('google.com',p.sub);}catch(e){if(e.code!=='auth/user-not-found')throw e;}
 if(!user){
  try{await auth.getUserByEmail(p.email);throw Error('Email already belongs to an unlinked account; review manually');}
  catch(e){if(e.code!=='auth/user-not-found')throw e;}
 }
 if(user&&(user.disabled||!user.emailVerified||user.email?.toLowerCase()!==p.email.toLowerCase()))throw Error('Existing identity requires review');
 const subjectKey=digest('google.com:'+p.sub);
 const playerSubject=db.doc('googleSubjects/'+subjectKey),playerPermit=db.doc('basicIdentityTestSubjects/'+subjectKey);
 const playerUid=uid=>db.doc('firebaseIdentities/'+digest(project+':'+uid));
 const [subject,permit]=await db.getAll(playerSubject,playerPermit);
 if(subject.exists||permit.exists)throw Error('Player subject or permit requires manual review');
 if(user){
  const [role,binding]=await db.getAll(db.doc('adminPermissions/'+user.uid),playerUid(user.uid));
  if(role.exists||binding.exists)throw Error('Existing role or player binding requires manual review');
 }
 if(!apply)return 'Dry run passed. No account or role was created.';
 if(c.roleExpiresAt<=Date.now())throw Error('Approval expired');
 if(!user){
  user=await auth.createUser({uid:randomUUID(),email:p.email,emailVerified:true});
  try{user=await auth.updateUser(user.uid,{providerToLink:{providerId:'google.com',uid:p.sub,email:p.email}});}
  catch{throw Error('Identity linking failed; inspect the newly created Auth user before retrying');}
 }
 const verified=await auth.getUserByProviderUid('google.com',p.sub);
 if(verified.uid!==user.uid||verified.disabled||!verified.emailVerified)throw Error('Identity binding requires review');
 const role=db.doc('adminPermissions/'+verified.uid),audit=db.collection('adminAudit').doc();
 await db.runTransaction(async tx=>{
  const conflicts=await tx.getAll(role,playerSubject,playerPermit,playerUid(verified.uid));
  if(conflicts.some(s=>s.exists))throw Error('Existing role or player binding requires manual review');
  tx.create(role,{enabled:true,roles:['administrator'],sessionExpiresAt:c.roleExpiresAt,phoneHash:digest('admin-phone:'+c.phone)});
  tx.create(audit,{uid:verified.uid,action:'admin-bootstrap',resource:'admin-permission',reference:c.approvalReference,at:Date.now()});
 });
 return 'Administrator role prepared. SMS enrollment and backend activation remain separate.';
}
let used=false;
const server=createServer(async(req,res)=>{
 res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');
 if(req.headers.host!==host){res.writeHead(403).end();return;}
 if(req.method==='GET'&&req.url==='/'){
  res.setHeader('Content-Type','text/html; charset=utf-8');
  res.end(`<!doctype html><html lang="en"><meta charset="utf-8"><title>Local administrator bootstrap</title>
  <h1>Local administrator bootstrap</h1><p>${apply?'Approved role provisioning':'Read-only verification'}</p>
  <div id="g_id_onload" data-client_id="${clientId}" data-callback="acceptGoogle" data-nonce="${nonce}" data-auto_prompt="false" data-login_hint="lovelysirendigital@gmail.com" data-button_auto_select="false"></div>
  <div class="g_id_signin" data-type="standard"></div><p id="result" role="status"></p>
  <script>async function acceptGoogle(r){const q=await fetch('/verify',{method:'POST',headers:{'Content-Type':'application/json','X-Bootstrap-Nonce':'${nonce}'},body:JSON.stringify({token:r.credential})});document.getElementById('result').textContent=await q.text();}</script>
  <script src="https://accounts.google.com/gsi/client" async defer></script></html>`);return;
 }
 if(req.method!=='POST'||req.url!=='/verify'||req.headers.origin!==origin||req.headers['x-bootstrap-nonce']!==nonce||used){res.writeHead(403).end();return;}
 used=true;
 try{
  let body='';for await(const chunk of req){body+=chunk;if(body.length>16000)throw Error('Request too large');}
  const result=await provision(JSON.parse(body).token);res.writeHead(200).end(result);console.log(result);
 }catch(e){res.writeHead(400).end('Verification or provisioning failed. Review operator configuration and Auth state.');console.error('Bootstrap failed:',e.code||'verification-or-provisioning');process.exitCode=1;}
 finally{server.close();}
});
server.listen(port,'127.0.0.1',()=>console.log('Open '+origin+' in your browser. Select the approved Google identity. '+(apply?'Role provisioning enabled.':'Dry run only.')));
server.requestTimeout=30000;
setTimeout(()=>server.close(),600000).unref();
