import {initializeApp,getApps} from 'firebase-admin/app';
import {getAuth} from 'firebase-admin/auth';
import {getDatabase} from 'firebase-admin/database';
import {getFirestore} from 'firebase-admin/firestore';
import {createGoogleBasicIdentity} from './google-basic-identity.js';
import {onRequest} from 'firebase-functions/v2/https';
import {createAccountBackend,AccountError} from './accounts.js';
import {LifecycleError} from './lifecycle.js';
import {createIdentityResolver,createIdentityHandler} from './identity.js';
import {createServiceAuthorizer} from './identity-service-auth.js';
import {resolveDeploymentConfig} from './deployment-config.js';
import './auth-blocking.js';
export {lovelysirenBeforeUserCreated,lovelysirenBeforeUserSignedIn} from './auth-blocking.js';
const {projectId,local,databaseURL,apiServiceAccount}=resolveDeploymentConfig();
const accountDatabaseServiceUid='lovelysiren-account-service';
const app=getApps().find(candidate=>candidate.name==='[DEFAULT]')||initializeApp({projectId,databaseURL,databaseAuthVariableOverride:{uid:accountDatabaseServiceUid}});
const auth=getAuth(app);const db=getDatabase(app);const backend=createAccountBackend({db,auth});
// Separate endpoint keeps Basic Identity independent of the legacy membership routes.
export const lovelysirenBasicIdentityApi=onRequest({region:'us-central1',serviceAccount:apiServiceAccount,minInstances:0,maxInstances:1,timeoutSeconds:30,memory:'256MiB'},async(req,res)=>{
 res.set('Cache-Control','no-store');res.set('X-Content-Type-Options','nosniff');
 try{
  if(process.env.BASIC_IDENTITY_ENABLED!=='true')throw new AccountError(503,'not-ready');
  const origins=JSON.parse(process.env.BASIC_IDENTITY_ORIGINS||'[]'),origin=req.get('Origin');
  if(!Array.isArray(origins)||!origins.includes(origin))throw new AccountError(403,'not-authorized');
  res.set('Access-Control-Allow-Origin',origin);res.set('Vary','Origin');res.set('Access-Control-Allow-Headers','Content-Type, Authorization');res.set('Access-Control-Allow-Methods','POST, OPTIONS');
  if(req.method==='OPTIONS'){res.status(204).send('');return;}
  if(req.method!=='POST'||req.path.replace(/^\/+|\/+$/g,'')!=='identity.basic.v1')throw new AccountError(404,'not-found');
  const bearer=req.get('Authorization')||'';
  if(!/^Bearer [A-Za-z0-9_.-]{20,10000}$/.test(bearer))throw new AccountError(401,'sign-in-required');
  if(!req.is('application/json')||req.rawBody?.length>4096)throw new AccountError(400,'invalid-input');
  const establish=createGoogleBasicIdentity({firestore:getFirestore(app),auth,projectId,enabled:()=>true});
  res.status(200).json({version:1,...await establish(req.body,bearer.slice(7))});
 }catch(error){const known=error instanceof AccountError;res.status(known?error.status:503).json({error:known?error.code:'temporarily-unavailable'});}
});
let identityCallers;try{identityCallers=JSON.parse(process.env.IDENTITY_SERVICE_CALLERS||'[]');}catch{identityCallers=[];}
export const lovelysirenIdentityApi=onRequest({region:'us-central1',invoker:'private',serviceAccount:apiServiceAccount,minInstances:0,maxInstances:1,timeoutSeconds:30,memory:'256MiB'},createIdentityHandler({
 resolve:createIdentityResolver({db,auth,projectId}),
 authorizeService:createServiceAuthorizer({audience:process.env.IDENTITY_SERVICE_AUDIENCE,callers:identityCallers}),
 enabled:()=>process.env.IDENTITY_RESOLVER_ENABLED==='true'
}));
const anonymous=new Map([['registration/eligibility','eligibility'],['registration/prepare','prepare'],['registration/google/prepare','prepareGoogleEnrollment'],['registration/provision','provision']]);
const protectedRoutes=new Map([['policies/status','policyStatus'],['policies/accept','acceptPolicies'],['registration/complete','complete'],['registration/google/complete','completeGoogleEnrollment'],['profile/read','readProfile'],['profile/update','updateProfile'],['preferences/read','readPreferences'],['preferences/update','updatePreferences'],['verification/authorize','verification'],['providers/google/prepare','prepareLink'],['providers/google/complete','completeLink']]);
export const lovelysirenAccountsApi=onRequest({region:'us-central1',serviceAccount:apiServiceAccount,minInstances:0,maxInstances:1,timeoutSeconds:30,memory:'256MiB'},async(req,res)=>{
 res.set('Cache-Control','no-store');res.set('X-Content-Type-Options','nosniff');
 try{
  // Deployment alone does not enable the API. This server environment gate must be approved separately.
  if(process.env.ACCOUNT_TEST_API_ENABLED!=='true')throw new AccountError(503,'not-ready');
  const config=await backend.config();const origin=req.get('Origin');
  if(!origin||!Array.isArray(config.allowedOrigins)||!config.allowedOrigins.includes(origin))throw new AccountError(403,'not-authorized');
  res.set('Access-Control-Allow-Origin',origin);res.set('Vary','Origin');res.set('Access-Control-Allow-Headers','Content-Type, Authorization');res.set('Access-Control-Allow-Methods','POST, OPTIONS');
  if(req.method==='OPTIONS'){res.status(204).send('');return;}
  if(req.method!=='POST')throw new AccountError(405,'method-not-allowed');
  if(!req.is('application/json')||req.rawBody?.length>16384||!req.body||Array.isArray(req.body)||typeof req.body!=='object')throw new AccountError(400,'invalid-input');
  const path=req.path.replace(/^\/+|\/+$/g,'');let result;
  if(anonymous.has(path))result=await backend[anonymous.get(path)](req.body,{ip:req.ip||'unknown'});
  else if(protectedRoutes.has(path)){
   const bearer=req.get('Authorization')||'';if(!/^Bearer [A-Za-z0-9_.-]{20,8000}$/.test(bearer))throw new AccountError(401,'sign-in-required');
   let token;try{token=await auth.verifyIdToken(bearer.slice(7),true);}catch{throw new AccountError(401,'sign-in-required');}
   if(!/^[A-Za-z0-9_-]{1,128}$/.test(token.uid))throw new AccountError(403,'not-authorized');
   result=await backend[protectedRoutes.get(path)](req.body,token);
  }else throw new AccountError(404,'not-found');
  res.status(200).json(result);
 }catch(error){
  // Do not log raw request bodies, passwords, DOB, tokens or Firebase errors containing account information.
  const known=error instanceof AccountError||error instanceof LifecycleError;res.status(known?error.status:503).json({error:known?error.code:'temporarily-unavailable'});
 }
});
