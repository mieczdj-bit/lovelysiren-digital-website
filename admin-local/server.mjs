import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {randomBytes} from 'node:crypto';
const require=createRequire(new URL('../functions/package.json',import.meta.url));
const {initializeApp}=require('firebase-admin/app'),{getAuth}=require('firebase-admin/auth'),{getFirestore}=require('firebase-admin/firestore');
import {createAdminPortal,AdminError} from '../functions/src/admin-portal.js';
import {createEcosystemAdmin} from '../functions/src/ecosystem-admin.js';
import {createAdminAuth} from '../functions/src/admin-auth.js';
import {createAdminDelivery} from '../functions/src/admin-delivery.js';
const projectId='demo-lovelysiren-admin';
if(process.env.FIRESTORE_EMULATOR_HOST!=='127.0.0.1:18080'||process.env.FIREBASE_AUTH_EMULATOR_HOST!=='127.0.0.1:19099')throw Error('Isolated emulators required');
const app=initializeApp({projectId}),db=getFirestore(app),auth=getAuth(app);
const syntheticPassword=randomBytes(32).toString('base64url');
for(const [uid,email] of [['synthetic-admin','admin@example.test'],['synthetic-customer','customer@example.test']]){
 try{await auth.deleteUser(uid)}catch(e){if(e.code!=='auth/user-not-found')throw e}
 await auth.createUser({uid,email,password:syntheticPassword,emailVerified:true});
}
await db.doc('adminPermissions/synthetic-admin').set({enabled:true,roles:['administrator'],sessionExpiresAt:Date.now()+8*3600000});
// The emulator does not support Google MFA. This explicit local-only verifier
// simulates both verified factors; the shared default requires real Google + MFA claims.
const sessionAuth=createAdminAuth({db,auth,projectId,enabled:()=>true,
 verifyProvider:t=>t.firebase?.sign_in_provider==='password'&&['synthetic-admin','synthetic-customer'].includes(t.uid),
 verifyMfa:t=>t.uid==='synthetic-admin'&&t.firebase?.sign_in_provider==='password',
 verifySessionFactor:()=>true});
const portal=createAdminPortal({db,sessionAuth,enabled:()=>true});
const catalog=createEcosystemAdmin({db,authorize:portal.authorize});
const delivery=createAdminDelivery({db,authorizeCustomer:async token=>{throw new AdminError(403,'customer-contract-not-configured')}});
const files={'/':'index.html','/admin/':'index.html','/admin':'index.html','/admin/dashboard/':'index.html','/admin/denied/':'index.html','/admin/portal.js':'portal.js','/admin/portal.css':'portal.css','/admin/login.js':'login.js','/admin/google-auth.js':'google-auth.js','/login.js':'login.js','/google-auth.js':'google-auth.js'};
const mime={html:'text/html',js:'text/javascript',css:'text/css'};
http.createServer(async(req,res)=>{
 const send=(status,data)=>{res.writeHead(status,{'content-type':'application/json','cache-control':'no-store','x-content-type-options':'nosniff'});res.end(JSON.stringify(data));};
 try{
  const url=new URL(req.url,'http://127.0.0.1:18767');
  if(req.method==='GET'&&files[url.pathname]){const f=files[url.pathname];res.writeHead(200,{'content-type':mime[f.split('.').at(-1)],'cache-control':'no-store','x-robots-tag':'noindex, nofollow','content-security-policy':"default-src 'self'; img-src 'self'; style-src 'self'; script-src 'self'; frame-ancestors 'none'"});let data=await readFile(new URL(f,import.meta.url),'utf8');if(f==='index.html')data=data.replace('https://lovelysirendigital.com/','http://127.0.0.1:18769/');res.end(data);return;}
  if(req.method!=='POST'||req.headers.origin!=='http://127.0.0.1:18767'||!req.headers['content-type']?.startsWith('application/json'))return send(403,{error:'forbidden'});
  let raw='';for await(const chunk of req){raw+=chunk;if(raw.length>20000)return send(413,{error:'too-large'});}
  const body=JSON.parse(raw||'{}'),token=(req.headers.authorization||'').replace(/^Bearer /,'');
  if(url.pathname==='/test-customer'){
   const response=await fetch('http://127.0.0.1:19099/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo-key',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:'customer@example.test',password:syntheticPassword,returnSecureToken:true})});
   const result=await response.json();if(!response.ok)return send(503,{error:'login-failed'});
   await sessionAuth.eligibility(result.idToken);return send(403,{error:'not-authorized'});
  }
  if(url.pathname==='/login'){
   const response=await fetch('http://127.0.0.1:19099/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo-key',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:'admin@example.test',password:syntheticPassword,returnSecureToken:true})});
   const result=await response.json();if(!response.ok)return send(503,{error:'login-failed'});
   const session=await sessionAuth.start(result.idToken);
   res.setHeader('Set-Cookie','admin_session='+session.secret+'; HttpOnly; SameSite=Strict; Path=/; Max-Age=3600');
   return send(200,{expiresAt:session.expiresAt});
  }
  const session=(req.headers.cookie||'').split('; ').find(v=>v.startsWith('admin_session='))?.slice('admin_session='.length)||'';
  if(url.pathname==='/logout'){
   await sessionAuth.logout(session);res.setHeader('Set-Cookie','admin_session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0');return send(200,{ok:true});
  }
  if(url.pathname==='/session-status'){await sessionAuth.check(session);return send(200,{active:true});}
  if(url.pathname==='/public/releases')return send(200,await delivery.releases('road-trip-arcade',body.after));
  if(url.pathname==='/public/mail')return send(200,await delivery.retrieve({product:'road-trip-arcade',after:body.after||0}));
  await portal.authorize(session);
  if(url.pathname==='/mail/preview')return send(200,await portal.preview(session,body.data));
  if(url.pathname==='/account/restrict')return send(200,await catalog.restrict(session,body));
  if(url.pathname==='/account/consolidation-plan')return send(200,await catalog.consolidationPlan(session,body));
  if(url.pathname==='/catalog/list')return send(200,await catalog.list(session));
  if(url.pathname==='/catalog/update')return send(200,await catalog.update(session,body));
  if(url.pathname==='/products')return send(200,{products:portal.products(),categories:portal.categories});
  const [_,kind,action]=url.pathname.split('/');
  if(!['mail','release'].includes(kind))return send(404,{error:'not-found'});
  if(action==='list')return send(200,await portal.list(kind,session,body.after));
  if(action==='save')return send(200,await portal.save(kind,body,session));
  if(action==='transition')return send(200,await portal.transition(kind,body,session));
  return send(404,{error:'not-found'});
 }catch(e){send(e instanceof AdminError?e.status:400,{error:e instanceof AdminError?e.code:'invalid-request'});}
}).listen(18767,'127.0.0.1',()=>console.log('Admin emulator preview http://127.0.0.1:18767/'));

