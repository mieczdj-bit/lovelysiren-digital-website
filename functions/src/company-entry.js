import {initializeApp,getApps} from 'firebase-admin/app';
import {getAuth} from 'firebase-admin/auth';
import {getFirestore} from 'firebase-admin/firestore';
import {onRequest} from 'firebase-functions/v2/https';
import {beforeUserCreated} from 'firebase-functions/v2/identity';
import {HttpsError} from 'firebase-functions/v2/https';
import {createHash} from 'node:crypto';
import {AccountError} from './accounts.js';
import {createGoogleBasicIdentity} from './google-basic-identity.js';
import {createMembershipUpgrade} from './membership-upgrade.js';
import {createPurchaseLinks} from './purchase-links.js';
import {createPurchaseRestore} from './purchase-restore.js';
import {createCompanyResolver} from './company-resolver.js';
import {createServiceAuthorizer} from './identity-service-auth.js';
import {authProviderForEvent} from './auth-blocking-policy.js';

const local=process.env.FUNCTIONS_EMULATOR==='true';
const project=process.env.LOVELYSIREN_FIREBASE_PROJECT_ID;
if(!project||(!local&&project!=='lovelysirendigital-4efeb')||(local&&project!=='demo-lovelysiren-company')||(!local&&process.env.FIRESTORE_EMULATOR_HOST))throw Error('Explicit isolated company project required');
const serviceAccountPattern=new RegExp('^[a-z][a-z0-9-]{4,28}[a-z0-9]@'+project+'\\.iam\\.gserviceaccount\\.com
const firestore=getFirestore(app),auth=getAuth(app);
const options={region:'us-central1',minInstances:0,maxInstances:1,timeoutSeconds:30,memory:'256MiB',...(process.env.ACCOUNT_API_SERVICE_ACCOUNT?{serviceAccount:process.env.ACCOUNT_API_SERVICE_ACCOUNT}:{})};
const enabled=()=>process.env.BASIC_IDENTITY_ENABLED==='true';
const basic=createGoogleBasicIdentity({firestore,auth,projectId:project,enabled});
const membership=createMembershipUpgrade({firestore,auth,projectId:project,enabled});
let callers;try{callers=JSON.parse(process.env.IDENTITY_SERVICE_CALLERS||'[]');}catch{callers=[];}
const purchases=createPurchaseLinks({firestore,authorizeService:createServiceAuthorizer({audience:process.env.IDENTITY_SERVICE_AUDIENCE,callers}),enabled:()=>process.env.PURCHASE_LINKS_ENABLED==='true'});
const restore=createPurchaseRestore({firestore,authorizeService:createServiceAuthorizer({audience:process.env.IDENTITY_SERVICE_AUDIENCE,callers}),enabled:()=>process.env.PURCHASE_LINKS_ENABLED==='true'});
const resolve=createCompanyResolver({firestore,auth,projectId:project,enabled});
const digest=s=>createHash('sha256').update(s).digest('hex');
// A shared, transactional per-user limit protects authenticated endpoints across instances.
async function throttle(bearer){
 let token;try{token=await auth.verifyIdToken(bearer,true);}catch{throw new AccountError(401,'sign-in-required');}
 if(!/^[A-Za-z0-9_-]{1,128}$/.test(token.uid||'')||token.aud!==project||token.iss!=='https://securetoken.google.com/'+project||token.firebase?.tenant)throw new AccountError(401,'sign-in-required');
 const window=Math.floor(Date.now()/60000),ref=firestore.doc('identityRateLimits/'+digest(token.uid+':'+window));
 await firestore.runTransaction(async tx=>{const old=await tx.get(ref),count=old.data()?.count||0;if(count>=30)throw new AccountError(429,'rate-limited');if(old.exists)tx.update(ref,{count:count+1});else tx.create(ref,{count:1,expiresAt:(window+2)*60000});});
}
export const lovelysirenCompanyIdentityApi=onRequest(options,async(req,res)=>{
 res.set('Cache-Control','no-store');res.set('X-Content-Type-Options','nosniff');
 try{
  const path=req.path.replace(/^\/+|\/+$/g,'');
  if(['purchase.apply.v1','purchase.restore.v1'].includes(path)){
   if(req.method!=='POST'||req.get('Origin')||!req.is('application/json')||req.rawBody?.length>4096)throw new AccountError(403,'not-authorized');
   return res.json(await (path==='purchase.apply.v1'?purchases:restore)(req.body,req.get('Authorization')));
  }
  if(!enabled())throw new AccountError(503,'not-ready');
  let origins;try{origins=JSON.parse(process.env.BASIC_IDENTITY_ORIGINS||'[]');}catch{origins=[];}
  const origin=req.get('Origin');
  if(!Array.isArray(origins)||!origins.includes(origin))throw new AccountError(403,'not-authorized');
  res.set('Access-Control-Allow-Origin',origin);res.set('Vary','Origin');res.set('Access-Control-Allow-Headers','Content-Type, Authorization');res.set('Access-Control-Allow-Methods','POST, OPTIONS');
  if(req.method==='OPTIONS')return res.status(204).send('');
  if(req.method!=='POST'||!req.is('application/json')||req.rawBody?.length>4096)throw new AccountError(400,'invalid-input');
  const bearer=req.get('Authorization')||'';
  if(!/^Bearer [A-Za-z0-9_.-]{20,10000}$/.test(bearer))throw new AccountError(401,'sign-in-required');
  if(!['identity.basic.v1','identity.resolve.v1','membership.prepare.v1','membership.complete.v1'].includes(path))throw new AccountError(404,'not-found');
  await throttle(bearer.slice(7));
  const result=path==='identity.basic.v1'?await basic(req.body,bearer.slice(7)):path==='identity.resolve.v1'?await resolve(bearer.slice(7)):path==='membership.prepare.v1'?await membership.prepare(req.body,bearer.slice(7)):await membership.complete(req.body,bearer.slice(7));
  return res.json({version:1,...result});
 }catch(e){return res.status(e instanceof AccountError?e.status:503).json({error:e instanceof AccountError?e.code:'temporarily-unavailable'});}
});
export const lovelysirenCompanyBeforeCreate=beforeUserCreated({...options,timeoutSeconds:7,...(process.env.ACCOUNT_AUTH_GUARD_SERVICE_ACCOUNT?{serviceAccount:process.env.ACCOUNT_AUTH_GUARD_SERVICE_ACCOUNT}:{})},async event=>{
 if(!enabled()||authProviderForEvent(event)!=='google.com')throw new HttpsError('permission-denied','Enrollment unavailable.');
 const subject=event?.data?.providerData?.find(p=>p.providerId==='google.com')?.uid;
 if(typeof subject!=='string'||!/^\d{5,128}$/.test(subject))throw new HttpsError('permission-denied','Enrollment unavailable.');
 let control,permit;try{[control,permit]=await firestore.getAll(firestore.doc('accountControls/basicIdentity'),firestore.doc('basicIdentityTestSubjects/'+digest('google.com:'+subject)));}catch{throw new HttpsError('unavailable','Enrollment unavailable.');}
 if(control.data()?.enabled!==true||control.data()?.mode!=='controlled-test'||permit.data()?.enabled!==true||!Number.isFinite(permit.data()?.expiresAt)||permit.data().expiresAt<=Date.now())throw new HttpsError('permission-denied','Enrollment unavailable.');
});
);
if(!local&&(!serviceAccountPattern.test(process.env.ACCOUNT_API_SERVICE_ACCOUNT||'')||!serviceAccountPattern.test(process.env.ACCOUNT_AUTH_GUARD_SERVICE_ACCOUNT||'')||process.env.ACCOUNT_API_SERVICE_ACCOUNT===process.env.ACCOUNT_AUTH_GUARD_SERVICE_ACCOUNT))throw Error('Separate restricted company runtime identities required');
const app=getApps()[0]||initializeApp({projectId:project});
const firestore=getFirestore(app),auth=getAuth(app);
const options={region:'us-central1',minInstances:0,maxInstances:1,timeoutSeconds:30,memory:'256MiB',...(process.env.ACCOUNT_API_SERVICE_ACCOUNT?{serviceAccount:process.env.ACCOUNT_API_SERVICE_ACCOUNT}:{})};
const enabled=()=>process.env.BASIC_IDENTITY_ENABLED==='true';
const basic=createGoogleBasicIdentity({firestore,auth,projectId:project,enabled});
const membership=createMembershipUpgrade({firestore,auth,projectId:project,enabled});
let callers;try{callers=JSON.parse(process.env.IDENTITY_SERVICE_CALLERS||'[]');}catch{callers=[];}
const purchases=createPurchaseLinks({firestore,authorizeService:createServiceAuthorizer({audience:process.env.IDENTITY_SERVICE_AUDIENCE,callers}),enabled:()=>process.env.PURCHASE_LINKS_ENABLED==='true'});
const restore=createPurchaseRestore({firestore,authorizeService:createServiceAuthorizer({audience:process.env.IDENTITY_SERVICE_AUDIENCE,callers}),enabled:()=>process.env.PURCHASE_LINKS_ENABLED==='true'});
const resolve=createCompanyResolver({firestore,auth,projectId:project,enabled});
const digest=s=>createHash('sha256').update(s).digest('hex');
// A shared, transactional per-user limit protects authenticated endpoints across instances.
async function throttle(bearer){
 let token;try{token=await auth.verifyIdToken(bearer,true);}catch{throw new AccountError(401,'sign-in-required');}
 if(!/^[A-Za-z0-9_-]{1,128}$/.test(token.uid||'')||token.aud!==project||token.iss!=='https://securetoken.google.com/'+project||token.firebase?.tenant)throw new AccountError(401,'sign-in-required');
 const window=Math.floor(Date.now()/60000),ref=firestore.doc('identityRateLimits/'+digest(token.uid+':'+window));
 await firestore.runTransaction(async tx=>{const old=await tx.get(ref),count=old.data()?.count||0;if(count>=30)throw new AccountError(429,'rate-limited');if(old.exists)tx.update(ref,{count:count+1});else tx.create(ref,{count:1,expiresAt:(window+2)*60000});});
}
export const lovelysirenCompanyIdentityApi=onRequest(options,async(req,res)=>{
 res.set('Cache-Control','no-store');res.set('X-Content-Type-Options','nosniff');
 try{
  const path=req.path.replace(/^\/+|\/+$/g,'');
  if(['purchase.apply.v1','purchase.restore.v1'].includes(path)){
   if(req.method!=='POST'||req.get('Origin')||!req.is('application/json')||req.rawBody?.length>4096)throw new AccountError(403,'not-authorized');
   return res.json(await (path==='purchase.apply.v1'?purchases:restore)(req.body,req.get('Authorization')));
  }
  if(!enabled())throw new AccountError(503,'not-ready');
  let origins;try{origins=JSON.parse(process.env.BASIC_IDENTITY_ORIGINS||'[]');}catch{origins=[];}
  const origin=req.get('Origin');
  if(!Array.isArray(origins)||!origins.includes(origin))throw new AccountError(403,'not-authorized');
  res.set('Access-Control-Allow-Origin',origin);res.set('Vary','Origin');res.set('Access-Control-Allow-Headers','Content-Type, Authorization');res.set('Access-Control-Allow-Methods','POST, OPTIONS');
  if(req.method==='OPTIONS')return res.status(204).send('');
  if(req.method!=='POST'||!req.is('application/json')||req.rawBody?.length>4096)throw new AccountError(400,'invalid-input');
  const bearer=req.get('Authorization')||'';
  if(!/^Bearer [A-Za-z0-9_.-]{20,10000}$/.test(bearer))throw new AccountError(401,'sign-in-required');
  if(!['identity.basic.v1','identity.resolve.v1','membership.prepare.v1','membership.complete.v1'].includes(path))throw new AccountError(404,'not-found');
  await throttle(bearer.slice(7));
  const result=path==='identity.basic.v1'?await basic(req.body,bearer.slice(7)):path==='identity.resolve.v1'?await resolve(bearer.slice(7)):path==='membership.prepare.v1'?await membership.prepare(req.body,bearer.slice(7)):await membership.complete(req.body,bearer.slice(7));
  return res.json({version:1,...result});
 }catch(e){return res.status(e instanceof AccountError?e.status:503).json({error:e instanceof AccountError?e.code:'temporarily-unavailable'});}
});
export const lovelysirenCompanyBeforeCreate=beforeUserCreated({...options,timeoutSeconds:7,...(process.env.ACCOUNT_AUTH_GUARD_SERVICE_ACCOUNT?{serviceAccount:process.env.ACCOUNT_AUTH_GUARD_SERVICE_ACCOUNT}:{})},async event=>{
 if(!enabled()||authProviderForEvent(event)!=='google.com')throw new HttpsError('permission-denied','Enrollment unavailable.');
 const subject=event?.data?.providerData?.find(p=>p.providerId==='google.com')?.uid;
 if(typeof subject!=='string'||!/^\d{5,128}$/.test(subject))throw new HttpsError('permission-denied','Enrollment unavailable.');
 let control,permit;try{[control,permit]=await firestore.getAll(firestore.doc('accountControls/basicIdentity'),firestore.doc('basicIdentityTestSubjects/'+digest('google.com:'+subject)));}catch{throw new HttpsError('unavailable','Enrollment unavailable.');}
 if(control.data()?.enabled!==true||control.data()?.mode!=='controlled-test'||permit.data()?.enabled!==true||!Number.isFinite(permit.data()?.expiresAt)||permit.data().expiresAt<=Date.now())throw new HttpsError('permission-denied','Enrollment unavailable.');
});
