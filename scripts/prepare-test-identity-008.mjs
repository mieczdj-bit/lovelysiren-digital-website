import {createServer} from 'node:http';
import {readFileSync,realpathSync} from 'node:fs';
import {resolve,relative,isAbsolute,sep} from 'node:path';
import {createRequire} from 'node:module';
import {createHash,randomBytes,randomUUID} from 'node:crypto';
import {bootstrapOperatorOptions} from './bootstrap-operator-options.mjs';

const project='lovelysirendigital-4efeb';
const {file,apply,renew,port,origin,host}=bootstrapOperatorOptions(process.argv.slice(2),8766,{allowRenew:true});
const privatePath=realpathSync(file),rel=relative(realpathSync('.'),privatePath);
if(!rel||(!rel.startsWith('..'+sep)&&rel!=='..'&&!isAbsolute(rel)))throw Error('Configuration must be outside Git');
const c=JSON.parse(readFileSync(privatePath,'utf8'));
if(typeof c.expectedEmail!=='string'||!/^\S+@[^\s@]+\.[^\s@]+$/.test(c.expectedEmail))throw Error('Expected Google email required');
if(['mieczdj@gmail.com','developer@lovelysirendigital.com'].includes(c.expectedEmail.trim().toLowerCase()))
 throw Error('Release 009C designated accounts must register through the customer website');
const purpose=c.purpose||'controlled-test';
if(!['controlled-test','play-reviewer','permanent-player'].includes(purpose))throw Error('Invalid permit purpose');
if(purpose==='permanent-player'&&c.expectedEmail.toLowerCase()==='lovelysirendigital@gmail.com')throw Error('Administrator cannot be a player');
if(renew&&!['play-reviewer','permanent-player'].includes(purpose))throw Error('Only designated player or reviewer permits may be renewed');
const maxLifetime=(purpose==='play-reviewer'?90:1)*86400000;
const validApproval=()=>typeof c.approvalReference==='string'&&/^[A-Za-z0-9._-]{8,100}$/.test(c.approvalReference)&&
 Number.isSafeInteger(c.expiresAt)&&c.expiresAt>Date.now()&&c.expiresAt<=Date.now()+maxLifetime;
if(apply&&!validApproval())throw Error('Current scoped approval and bounded expiry required');
const require=createRequire(resolve('functions/package.json'));
const {initializeApp,applicationDefault}=require('firebase-admin/app');
const {getAuth}=require('firebase-admin/auth');
const {getFirestore}=require('firebase-admin/firestore');
const {OAuth2Client}=require('google-auth-library');
const credential=applicationDefault(),token=(await credential.getAccessToken()).access_token;
async function get(url){
 const r=await fetch(url,{headers:{Authorization:'Bearer '+token,'x-goog-user-project':project},signal:AbortSignal.timeout(20000)});
 if(!r.ok)throw Error('Company configuration unavailable: '+r.status);
 return r.json();
}
const p=await get('https://cloudresourcemanager.googleapis.com/v3/projects/'+project);
if(p.projectId!==project||p.name!=='projects/338166736333')throw Error('Unexpected project');
const [settings,provider]=await Promise.all([
 get('https://identitytoolkit.googleapis.com/admin/v2/projects/'+project+'/config'),
 get('https://identitytoolkit.googleapis.com/v2/projects/'+project+'/defaultSupportedIdpConfigs/google.com')
]);
if(!settings.client?.permissions?.disabledUserSignup||!settings.blockingFunctions?.triggers?.beforeCreate?.functionUri||
 !provider.enabled||!provider.clientId)throw Error('Closed signup, guard and Google provider required');
const app=initializeApp({projectId:project,credential}),auth=getAuth(app),db=getFirestore(app),google=new OAuth2Client();
const nonce=randomBytes(32).toString('base64url');
const hash=s=>createHash('sha256').update(s).digest('hex');
async function verify(idToken){
 const t=(await google.verifyIdToken({idToken,audience:provider.clientId})).getPayload();
 if(!t||!['accounts.google.com','https://accounts.google.com'].includes(t.iss)||t.nonce!==nonce||
  t.email_verified!==true||t.email?.toLowerCase()!==c.expectedEmail.toLowerCase()||!/^\d{5,128}$/.test(t.sub||''))throw Error('Google identity mismatch');
 let user;
 try{user=await auth.getUserByProviderUid('google.com',t.sub);}catch(e){if(e.code!=='auth/user-not-found')throw e;}
 if(!user){
  try{await auth.getUserByEmail(t.email);throw Error('Existing email requires manual review');}
  catch(e){if(e.code!=='auth/user-not-found')throw e;}
 }else if(user.disabled||!user.emailVerified||user.email?.toLowerCase()!==t.email.toLowerCase())throw Error('Existing identity requires review');
 const subjectKey=hash('google.com:'+t.sub),permit=db.doc('basicIdentityTestSubjects/'+subjectKey);
 if(purpose==='permanent-player'&&user){
  const [admin,subject,uid]=await db.getAll(db.doc('adminPermissions/'+user.uid),
   db.doc('googleSubjects/'+subjectKey),db.doc('firebaseIdentities/'+hash(project+':'+user.uid)));
  if(admin.exists)throw Error('Administrator identity cannot be used as a player');
  if(subject.exists||uid.exists){
   const s=subject.data(),u=uid.data();
   if(!s||!u||s.firebaseUid!==user.uid||u.subjectKey!==subjectKey||
    s.lovelySirenId!==u.lovelySirenId||!/^lsid_[0-9a-f-]{36}$/.test(s.lovelySirenId||''))
    throw Error('Existing company identity requires review');
   const record=(await db.doc('lovelySirenIdentities/'+s.lovelySirenId).get()).data();
   if(!record||record.state!=='active'||record.firebaseUid!==user.uid||record.subjectKey!==subjectKey)
    throw Error('Existing company identity requires review');
  }
 }
 const prior=await permit.get();
 if(renew){
  if(!user||!prior.exists||prior.data().purpose!==purpose||prior.data().enabled!==true||
   !Number.isSafeInteger(prior.data().expiresAt)||prior.data().expiresAt<=Date.now())
   throw Error('Active reviewer permit required for renewal');
 }else if(prior.exists)throw Error('Existing permit requires review');
 if(!apply)return 'Verified Google subject. Dry run complete; no changes made.';
 if(!validApproval())throw Error('Approval expired');
 if(!user){
  user=await auth.createUser({uid:randomUUID(),email:t.email,emailVerified:true});
  try{user=await auth.updateUser(user.uid,{providerToLink:{providerId:'google.com',uid:t.sub,email:t.email}});}
  catch{throw Error('Partial Auth creation: review before retrying');}
 }
 const linked=await auth.getUserByProviderUid('google.com',t.sub);
 if(linked.uid!==user.uid||linked.disabled||!linked.emailVerified)throw Error('Identity binding requires review');
 const audit=db.collection('accountEnrollmentAudit').doc();
 await db.runTransaction(async tx=>{
  const current=await tx.get(permit);
  if(purpose==='permanent-player'&&(await tx.get(db.doc('adminPermissions/'+linked.uid))).exists)
   throw Error('Administrator identity cannot be used as a player');
  if(renew){
   if(!current.exists||current.data().purpose!==purpose||current.data().enabled!==true||
    !Number.isSafeInteger(current.data().expiresAt)||current.data().expiresAt<=Date.now()||
    c.expiresAt<=current.data().expiresAt)throw Error('Renewal requires an active matching permit and later expiry');
  }else if(current.exists)throw Error('Permit already exists');
  if(!validApproval())throw Error('Approval expired');
  if(renew)tx.update(permit,{expiresAt:c.expiresAt});
  else tx.create(permit,{enabled:true,purpose,expiresAt:c.expiresAt});
  tx.create(audit,{action:renew?'player-permit-renewed':'controlled-test-permit',purpose,subjectKey,uid:linked.uid,reference:c.approvalReference,expiresAt:c.expiresAt,at:Date.now()});
 });
 return 'Scoped permit saved. No company account or production gate was activated.';
}
let used=false;
const server=createServer(async(req,res)=>{
 res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');
 if(req.headers.host!==host){res.writeHead(403).end();return;}
 if(req.method==='GET'&&req.url==='/'){
  res.setHeader('Content-Type','text/html; charset=utf-8');
  res.end(`<!doctype html><html lang="en"><meta charset="utf-8"><title>Controlled test identity</title>
  <h1>Controlled test identity</h1><p>${apply?'Approved permit provisioning':'Read-only verification'}</p>
  <div id="g_id_onload" data-client_id="${provider.clientId}" data-callback="acceptGoogle" data-nonce="${nonce}" data-auto_prompt="false" data-button_auto_select="false"${purpose==='permanent-player'?' data-login_hint="'+c.expectedEmail.replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;')+'"':''}></div>
  <div class="g_id_signin" data-type="standard"></div><p id="result" role="status"></p>
  <script>async function acceptGoogle(r){const q=await fetch('/verify',{method:'POST',headers:{'Content-Type':'application/json','X-Nonce':'${nonce}'},body:JSON.stringify({token:r.credential})});document.getElementById('result').textContent=await q.text();}</script>
  <script src="https://accounts.google.com/gsi/client" async defer></script></html>`);return;
 }
 if(req.method!=='POST'||req.url!=='/verify'||req.headers.origin!==origin||req.headers['x-nonce']!==nonce||used){res.writeHead(403).end();return;}
 used=true;
 try{
  let body='';for await(const part of req){body+=part;if(body.length>16000)throw Error('Request too large');}
  const result=await verify(JSON.parse(body).token);res.writeHead(200).end(result);console.log(result);
 }catch(e){res.writeHead(400).end('Verification failed. Review operator configuration and any partial Auth record.');console.error('Verification failed',e.code||'review-required');process.exitCode=1;}
 finally{server.close();}
});
server.listen(port,'127.0.0.1',()=>console.log('Open '+origin+' for Google verification. '+(apply?'Approved provisioning.':'Dry run only.')));
server.requestTimeout=30000;
setTimeout(()=>server.close(),600000).unref();
