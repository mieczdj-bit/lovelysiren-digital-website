import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
const require=createRequire(new URL('../functions/package.json',import.meta.url));
const {initializeApp}=require('firebase-admin/app'),{getAuth}=require('firebase-admin/auth'),{getFirestore}=require('firebase-admin/firestore');
import {createAdminPortal,AdminError} from '../functions/src/admin-portal.js';
import {createAdminDelivery} from '../functions/src/admin-delivery.js';
import {createAccountContext} from '../functions/src/company-context.js';
const projectId='demo-lovelysiren-admin';
if(process.env.FIRESTORE_EMULATOR_HOST!=='127.0.0.1:18080'||process.env.FIREBASE_AUTH_EMULATOR_HOST!=='127.0.0.1:19099')throw Error('Isolated emulators required');
const app=initializeApp({projectId}),db=getFirestore(app),auth=getAuth(app);
try{await auth.createUser({uid:'synthetic-admin',email:'admin@example.test',password:'local-test-password-123',emailVerified:true});}catch(e){if(e.code!=='auth/uid-already-exists')throw e;}
await db.doc('adminPermissions/synthetic-admin').set({enabled:true,roles:['administrator'],sessionExpiresAt:Date.now()+8*3600000});
const portal=createAdminPortal({db,auth,projectId,enabled:()=>true});
const delivery=createAdminDelivery({db,authorizeCustomer:async token=>{throw new AdminError(403,'customer-contract-not-configured')}});
const files={'/':'index.html','/portal.js':'portal.js','/portal.css':'portal.css'};
const mime={html:'text/html',js:'text/javascript',css:'text/css'};
http.createServer(async(req,res)=>{
 const send=(status,data)=>{res.writeHead(status,{'content-type':'application/json','cache-control':'no-store','x-content-type-options':'nosniff'});res.end(JSON.stringify(data));};
 try{
  const url=new URL(req.url,'http://127.0.0.1:18767');
  if(req.method==='GET'&&files[url.pathname]){const f=files[url.pathname];res.writeHead(200,{'content-type':mime[f.split('.').at(-1)],'cache-control':'no-store','x-robots-tag':'noindex, nofollow','content-security-policy':"default-src 'self'; img-src 'self'; style-src 'self'; script-src 'self'; frame-ancestors 'none'"});res.end(await readFile(new URL(f,import.meta.url)));return;}
  if(req.method!=='POST'||req.headers.origin!=='http://127.0.0.1:18767'||!req.headers['content-type']?.startsWith('application/json'))return send(403,{error:'forbidden'});
  let raw='';for await(const chunk of req){raw+=chunk;if(raw.length>20000)return send(413,{error:'too-large'});}
  const body=JSON.parse(raw||'{}'),token=(req.headers.authorization||'').replace(/^Bearer /,'');
  if(url.pathname==='/login'){
   const response=await fetch('http://127.0.0.1:19099/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo-key',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:'admin@example.test',password:'local-test-password-123',returnSecureToken:true})});
   const result=await response.json();return send(response.ok?200:503,response.ok?{token:result.idToken}:{error:'login-failed'});
  }
  if(url.pathname==='/public/releases')return send(200,await delivery.releases('road-trip-arcade',body.after));
  if(url.pathname==='/public/mail')return send(200,await delivery.retrieve({product:'road-trip-arcade',after:body.after||0}));
  await portal.authorize(token);
  if(url.pathname==='/products')return send(200,{products:portal.products(),categories:portal.categories});
  const [_,kind,action]=url.pathname.split('/');
  if(!['mail','release'].includes(kind))return send(404,{error:'not-found'});
  if(action==='list')return send(200,await portal.list(kind,token,body.after));
  if(action==='save')return send(200,await portal.save(kind,body,token));
  if(action==='transition')return send(200,await portal.transition(kind,body,token));
  return send(404,{error:'not-found'});
 }catch(e){send(e instanceof AdminError?e.status:400,{error:e instanceof AdminError?e.code:'invalid-request'});}
}).listen(18767,'127.0.0.1',()=>console.log('Admin emulator preview http://127.0.0.1:18767/'));

