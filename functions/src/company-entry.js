import {createLifetimeStatistics} from './lifetime-statistics.js';
import {createAchievementSharing} from './achievement-sharing.js';
import {createGameEcosystem} from './game-ecosystem.js';
import {createEcosystemAdmin} from './ecosystem-admin.js';
import {initializeApp,getApps} from 'firebase-admin/app';
import {getAuth} from 'firebase-admin/auth';
import {getFirestore} from 'firebase-admin/firestore';
import {onRequest} from 'firebase-functions/v2/https';
import {beforeUserCreated,beforeUserSignedIn} from 'firebase-functions/v2/identity';
import {companyPasswordSignInAllowed} from './company-signin-guard.js';
import {HttpsError} from 'firebase-functions/v2/https';
import {createHash} from 'node:crypto';
import {expirationFields} from './retention.js';
import {AccountError} from './accounts.js';
import {createGoogleBasicIdentity} from './google-basic-identity.js';
import {createMembershipUpgrade} from './membership-upgrade.js';
import {createPurchaseLinks} from './purchase-links.js';
import {createPurchaseRestore} from './purchase-restore.js';
import {createPurchaseRecognition} from './purchase-recognition.js';
import {createReviewerAccess} from './reviewer-access.js';
import {createCompanyResolver} from './company-resolver.js';
import {createAccountContext} from './company-context.js';
import {createCompanyLifecycle} from './company-lifecycle.js';
import {createCompanyFeatures} from './company-features.js';
import {createCustomerPortal} from './customer-portal.js';
import {createCustomerEcosystemRead,customerEcosystemReadEnabled} from './customer-ecosystem-read.js';
import {createAdminAuth} from './admin-auth.js';
import {createAdminPortal} from './admin-portal.js';
import {createAdminDelivery} from './admin-delivery.js';
import {createAdminSessionHandler} from './admin-handler.js';
import {createProductLinking} from './product-linking.js';
import {createServiceAuthorizer} from './identity-service-auth.js';
import {IdentityError} from './identity.js';
import {serviceAuthCheck} from './service-auth-check.js';
import {authProviderForEvent} from './auth-blocking-policy.js';
import {enrollmentMode,enrollmentPermit,adminBootstrapAllowed} from './enrollment-control.js';
import {validateRuntimeActivation,releaseGateEnabled,permanentAdminReference,publicEnrollmentReference} from './release-configuration.js';
import {userTransport} from './user-transport.js';
import {createCustomerRegistration} from './customer-registration.js';
import {controlledSignupAllowed} from './controlled-signup-policy.js';
import {createProviderLinking} from './provider-linking.js';
import {createRtaLaunchRecorder} from './rta-avatar-access.js';
import {customerActivityAllowed} from './customer-activity-authorization.js';

const local=process.env.FUNCTIONS_EMULATOR==='true';
const activationValid=()=>local||validateRuntimeActivation(process.env,Date.now(),{allowExpiredTemporary:true}).length===0;
const gateEnabled=gate=>local?process.env[gate]==='true':releaseGateEnabled(process.env,gate);
const permanentReference=()=>{try{return permanentAdminReference(JSON.parse(process.env.COMPANY_RELEASE_CONFIG||''));}catch{return null;}};
if(!local){
 const errors=validateRuntimeActivation(process.env,Date.now(),{allowExpiredTemporary:true});
 if(errors.length)throw Error('Unsafe company activation configuration: '+errors.join('; '));
}
const project=process.env.LOVELYSIREN_FIREBASE_PROJECT_ID;
if(!project||(!local&&project!=='lovelysirendigital-4efeb')||(local&&project!=='demo-lovelysiren-company')||(!local&&process.env.FIRESTORE_EMULATOR_HOST))throw Error('Explicit isolated company project required');
const validAccount=email=>typeof email==='string'&&email.endsWith('@'+project+'.iam.gserviceaccount.com')&&/^[a-z][a-z0-9-]{4,28}[a-z0-9]$/.test(email.split('@')[0]);
if(!local&&(!validAccount(process.env.ACCOUNT_API_SERVICE_ACCOUNT)||!validAccount(process.env.ACCOUNT_AUTH_GUARD_SERVICE_ACCOUNT)||process.env.ACCOUNT_API_SERVICE_ACCOUNT===process.env.ACCOUNT_AUTH_GUARD_SERVICE_ACCOUNT))throw Error('Separate restricted company runtime identities required');
if(!local&&(!validAccount(process.env.COMPANY_ADMIN_SERVICE_ACCOUNT)||!validAccount(process.env.COMPANY_PUBLIC_SERVICE_ACCOUNT)||
 new Set([process.env.ACCOUNT_API_SERVICE_ACCOUNT,process.env.ACCOUNT_AUTH_GUARD_SERVICE_ACCOUNT,process.env.COMPANY_ADMIN_SERVICE_ACCOUNT,process.env.COMPANY_PUBLIC_SERVICE_ACCOUNT]).size!==4))throw Error('Separate admin and public runtime identities required');
const app=getApps()[0]||initializeApp({projectId:project});
const firestore=getFirestore(app),auth=getAuth(app);
const options={region:'us-central1',minInstances:0,maxInstances:1,timeoutSeconds:30,memory:'256MiB',...(process.env.ACCOUNT_API_SERVICE_ACCOUNT?{serviceAccount:process.env.ACCOUNT_API_SERVICE_ACCOUNT}:{})};
const enabled=()=>gateEnabled('BASIC_IDENTITY_ENABLED');
const identityEnabled=()=>gateEnabled('COMPANY_IDENTITY_ENABLED');
const basic=createGoogleBasicIdentity({firestore,auth,projectId:project,enabled});
const membership=createMembershipUpgrade({firestore,auth,projectId:project,enabled});
let callers;try{callers=JSON.parse(process.env.IDENTITY_SERVICE_CALLERS||'[]');}catch{callers=[];}
const purchases=createPurchaseLinks({firestore,authorizeService:createServiceAuthorizer({audience:process.env.IDENTITY_SERVICE_AUDIENCE,callers}),enabled:()=>gateEnabled('PURCHASE_LINKS_ENABLED')});
const restore=createPurchaseRestore({firestore,authorizeService:createServiceAuthorizer({audience:process.env.IDENTITY_SERVICE_AUDIENCE,callers}),enabled:()=>gateEnabled('PURCHASE_LINKS_ENABLED')});
const recognizePurchase=createPurchaseRecognition({firestore,authorizeService:createServiceAuthorizer({audience:process.env.IDENTITY_SERVICE_AUDIENCE,callers}),enabled:()=>gateEnabled('PURCHASE_LINKS_ENABLED')});
const resolve=createCompanyResolver({firestore,auth,projectId:project,enabled:identityEnabled});
const context=createAccountContext({firestore,auth,projectId:project,enabled:identityEnabled});
const registration=createCustomerRegistration({firestore,enabled,
 publicEnrollment:()=>gateEnabled('COMPANY_PUBLIC_ENROLLMENT_ENABLED'),
 publicEnrollmentReference:()=>{try{return publicEnrollmentReference(JSON.parse(process.env.COMPANY_RELEASE_CONFIG||''));}catch{return null;}}});
const providerLinks=createProviderLinking({firestore,auth,projectId:project,context,enabled:identityEnabled});
const lifecycle=createCompanyLifecycle({firestore,auth,context});
const authorizeService=createServiceAuthorizer({audience:process.env.IDENTITY_SERVICE_AUDIENCE,callers});
const reviewerAccess=createReviewerAccess({firestore,auth,projectId:project,authorizeService,enabled:()=>gateEnabled('COMPANY_REVIEWER_ACCESS_ENABLED')});
const activityAllowed=scope=>customerActivityAllowed(process.env,identityEnabled,scope);
const features=createCompanyFeatures({firestore,context,authorizeService,enabled:()=>gateEnabled('COMPANY_FEATURES_ENABLED'),websiteEnabled:()=>activityAllowed('achievements')});
const lifetimeStatistics=createLifetimeStatistics({firestore,authorizeService,enabled:()=>gateEnabled('COMPANY_FEATURES_ENABLED')});
// Launch recording stays independently closed until Play signing and installed-app
// attestation are verified for the intended release.
const rtaLaunch=createRtaLaunchRecorder({firestore,authorizeService,enabled:()=>process.env.COMPANY_RTA_LAUNCH_ENABLED==='true'&&gateEnabled('COMPANY_FEATURES_ENABLED')&&gateEnabled('COMPANY_LINKS_ENABLED')});
const gameEcosystem=createGameEcosystem({firestore,authorizeService,enabled:()=>gateEnabled('COMPANY_FEATURES_ENABLED')});
const sharing=createAchievementSharing({db:firestore,context,enabled:()=>gateEnabled('COMPANY_FEATURES_ENABLED')});
const portal=createCustomerPortal({firestore,context,enabled:()=>gateEnabled('COMPANY_PORTAL_ENABLED')});
const customerMail=createCustomerPortal({firestore,context,enabled:()=>activityAllowed('mailbox')});
const customerEcosystemRead=createCustomerEcosystemRead({firestore,context,
 enabled:()=>customerEcosystemReadEnabled(process.env,identityEnabled)});
const links=createProductLinking({firestore,context,authorizeService,enabled:()=>gateEnabled('COMPANY_LINKS_ENABLED')});
const lifecycleEnabled=()=>gateEnabled('COMPANY_LIFECYCLE_ENABLED');
const adminEnabled=()=>gateEnabled('COMPANY_ADMIN_ENABLED');
const adminAuth=createAdminAuth({db:firestore,auth,projectId:project,enabled:adminEnabled,permanentReference});
const adminPortal=createAdminPortal({db:firestore,sessionAuth:adminAuth,enabled:adminEnabled});
const catalogAdmin=createEcosystemAdmin({db:firestore,authorize:adminPortal.authorize});
const adminDelivery=createAdminDelivery({db:firestore});
const adminSession=createAdminSessionHandler({sessionAuth:adminAuth,allowedOrigin:process.env.COMPANY_ADMIN_ORIGIN});
const digest=s=>createHash('sha256').update(s).digest('hex');
// A shared, transactional per-user limit protects authenticated endpoints across instances.
async function throttle(bearer){
 let token;try{token=await auth.verifyIdToken(bearer,true);}catch{throw new AccountError(401,'sign-in-required');}
 if(!/^[A-Za-z0-9_-]{1,128}$/.test(token.uid||'')||token.aud!==project||token.iss!=='https://securetoken.google.com/'+project||token.firebase?.tenant)throw new AccountError(401,'sign-in-required');
 const window=Math.floor(Date.now()/60000),ref=firestore.doc('identityRateLimits/'+digest(token.uid+':'+window));
 await firestore.runTransaction(async tx=>{const old=await tx.get(ref),count=old.data()?.count||0;if(count>=30)throw new AccountError(429,'rate-limited');if(old.exists)tx.update(ref,{count:count+1,...expirationFields((window+2)*60000)});else tx.create(ref,{count:1,...expirationFields((window+2)*60000)});});
}
export const lovelysirenCompanyIdentityApi=onRequest(options,async(req,res)=>{
 res.set('Cache-Control','no-store');res.set('X-Content-Type-Options','nosniff');
 try{
  if(!activationValid())throw new AccountError(503,'not-ready');
  const path=req.path.replace(/^\/api\/company\//,'').replace(/^\/+|\/+$/g,'');
  if(path==='service.auth-check.v1')return res.json(await serviceAuthCheck(req,authorizeService));
  if(path==='registration.prepare.v1'){
   if(!enabled())throw new AccountError(503,'not-ready');
   let origins;try{origins=JSON.parse(process.env.BASIC_IDENTITY_ORIGINS||'[]');}catch{origins=[];}
   const origin=req.get('Origin');
   if(origin){
    if(!Array.isArray(origins)||!origins.includes(origin))throw new AccountError(403,'not-authorized');
    res.set('Access-Control-Allow-Origin',origin);res.set('Vary','Origin');
    res.set('Access-Control-Allow-Headers','Content-Type');res.set('Access-Control-Allow-Methods','POST, OPTIONS');
   }else if(req.get('Cookie'))throw new AccountError(403,'not-authorized');
   if(req.method==='OPTIONS'&&origin)return res.status(204).send('');
   if(req.method!=='POST'||!req.is('application/json')||req.rawBody?.length>4096)throw new AccountError(400,'invalid-input');
   return res.json(await registration(req.body,req.ip||'unknown'));
  }
  if(path==='identity.basic.v1'&&!enabled())throw new AccountError(503,'not-ready');
  if(path==='account.delete-resume.v1'){
   if(!lifecycleEnabled()||req.method!=='POST'||!req.is('application/json')||req.rawBody?.length>1024)throw new AccountError(403,'not-authorized');
   return res.json(await lifecycle.resumeDeletion(req.body));
  }
  if(['statistics.ingest.v1','features.ingest.v1','product.link.complete.v1','ecosystem.game.v1','product.launch.v1'].includes(path)){
   if(req.method!=='POST'||req.get('Origin')||!req.is('application/json')||req.rawBody?.length>4096)throw new AccountError(403,'not-authorized');
   if(path==='statistics.ingest.v1')return res.json(await lifetimeStatistics(req.body,req.get('Authorization')));
   if(path==='product.launch.v1')return res.json(await rtaLaunch(req.body,req.get('Authorization')));
   if(path==='ecosystem.game.v1')return res.json(await gameEcosystem(req.body,req.get('Authorization')));
   return res.json(await (path==='features.ingest.v1'?features.ingest(req.body,req.get('Authorization')):links.complete(req.body,req.get('Authorization'))));
  }
  if(path==='reviewer.access.v1'){
   if(req.method!=='POST'||req.get('Origin')||!req.is('application/json')||req.rawBody?.length>4096)throw new AccountError(403,'not-authorized');
   return res.json(await reviewerAccess(req.body,req.get('Authorization')));
  }
  if(['purchase.apply.v1','purchase.restore.v1','purchase.recognize.v1'].includes(path)){
   if(req.method!=='POST'||req.get('Origin')||!req.is('application/json')||req.rawBody?.length>4096)throw new AccountError(403,'not-authorized');
   return res.json(await (({'purchase.apply.v1':purchases,'purchase.restore.v1':restore,'purchase.recognize.v1':recognizePurchase})[path])(req.body,req.get('Authorization')));
  }
  if(!identityEnabled()&&!enabled())throw new AccountError(503,'not-ready');
  let origins;try{origins=JSON.parse(process.env.BASIC_IDENTITY_ORIGINS||'[]');}catch{origins=[];}
  const origin=req.get('Origin');
  const transport=userTransport({origin,cookie:req.get('Cookie'),method:req.method,authorization:req.get('Authorization'),path,origins});
  if(!transport)throw new AccountError(403,'not-authorized');
  if(transport==='browser'){
   res.set('Access-Control-Allow-Origin',origin);res.set('Vary','Origin');res.set('Access-Control-Allow-Headers','Content-Type, Authorization');res.set('Access-Control-Allow-Methods','POST, OPTIONS');
  }
  if(req.method==='OPTIONS')return res.status(204).send('');
  if(req.method!=='POST'||!req.is('application/json')||req.rawBody?.length>4096)throw new AccountError(400,'invalid-input');
  const bearer=req.get('Authorization')||'';
  if(!/^Bearer [A-Za-z0-9_.-]{20,10000}$/.test(bearer))throw new AccountError(401,'sign-in-required');
  const lifecycleRoutes=['profile.read.v1','profile.update.v1','policy.accept.v1','account.delete.v1'];
  const featureRoutes=['features.profile.v1','avatar.select.v1','avatar.standard.v1','achievement.website-visit.v1'];
  const portalRoutes=['portal.account.v1','portal.mail.v1','portal.mail-read.v1','portal.read-changes.v1','portal.releases.v1','portal.features-page.v1','portal.mail-action.v1','portal.mail-bulk.v1','portal.mail-page-action.v1'];
  const customerReadRoute=path==='customer.ecosystem-read.v1';
  const activityRoutes=['customer.website-visit.v1','customer.mailbox.v1','customer.mail-action.v1'];
  if(!customerReadRoute&&!['identity.basic.v1','identity.resolve.v1','membership.prepare.v1','membership.complete.v1','provider.google-prepare.v1','provider.google-complete.v1','product.link.challenge.v1',...lifecycleRoutes,...featureRoutes,...portalRoutes,...activityRoutes,'achievement.share.v1'].includes(path))throw new AccountError(404,'not-found');
  if(path==='customer.website-visit.v1'&&!activityAllowed('achievements')&&origin!=='https://account.lovelysirendigital.com'||
   ['customer.mailbox.v1','customer.mail-action.v1'].includes(path)&&!activityAllowed('mailbox'))throw new AccountError(503,'not-ready');
  if(['membership.prepare.v1','membership.complete.v1'].includes(path)&&!enabled())throw new AccountError(503,'not-ready');
  if(path.startsWith('registration.')&&!enabled())throw new AccountError(503,'not-ready');
  if(path.startsWith('provider.')&&!identityEnabled())throw new AccountError(503,'not-ready');
  if(path==='identity.resolve.v1'&&!identityEnabled())throw new AccountError(503,'not-ready');
  if(path==='product.link.challenge.v1'&&!gateEnabled('COMPANY_LINKS_ENABLED'))throw new AccountError(503,'not-ready');
  if(portalRoutes.includes(path)&&!gateEnabled('COMPANY_PORTAL_ENABLED'))throw new AccountError(503,'not-ready');
  if(customerReadRoute&&!customerEcosystemReadEnabled(process.env,identityEnabled))throw new AccountError(503,'not-ready');
  if(path==='achievement.share.v1'&&!gateEnabled('COMPANY_FEATURES_ENABLED'))throw new AccountError(503,'not-ready');
  if(path==='portal.features-page.v1'&&!gateEnabled('COMPANY_FEATURES_ENABLED'))throw new AccountError(503,'not-ready');
  if(lifecycleRoutes.includes(path)&&!lifecycleEnabled())throw new AccountError(503,'not-ready');
  if(featureRoutes.includes(path)&&!gateEnabled('COMPANY_FEATURES_ENABLED'))throw new AccountError(503,'not-ready');
  await throttle(bearer.slice(7));
  const token=bearer.slice(7);
  if(path==='customer.website-visit.v1'){
   const b=req.body;if(!b||Object.keys(b).some(k=>!['event','product'].includes(k)))throw new AccountError(400,'invalid-input');
   return res.json({version:1,...await features.websiteVisit(token,b.event,b.product||null,
    {disposableOnly:!activityAllowed('achievements')})});
  }
  if(path==='customer.mailbox.v1')return res.json({version:1,...await customerMail.mailbox(token,req.body?.after)});
  if(path==='customer.mail-action.v1'){
   if(!['read','claim','delete'].includes(req.body?.kind))throw new AccountError(400,'invalid-input');
   return res.json({version:1,...await customerMail.mailAction(token,req.body.id,req.body.kind)});
  }
  if(path==='provider.google-prepare.v1')return res.json(await providerLinks.prepare(token));
  if(path==='provider.google-complete.v1')return res.json(await providerLinks.complete(req.body,token));
  const routes={'achievement.share.v1':()=>sharing.create(token,req.body.key),'portal.account.v1':()=>portal.account(token),'portal.mail-action.v1':()=>portal.mailAction(token,req.body.id,req.body.kind),'portal.mail-page-action.v1':()=>portal.mailPageAction(token,req.body.kind,req.body.after),'portal.mail-bulk.v1':()=>portal.mailBulk(token,req.body.ids,req.body.kind),'portal.mail.v1':()=>portal.mailbox(token,req.body.after),'portal.mail-read.v1':()=>portal.markRead(token,req.body.id),'portal.read-changes.v1':()=>portal.readChanges(token,req.body.after),'portal.releases.v1':()=>portal.releases(req.body.product,req.body.after),'profile.read.v1':()=>lifecycle.readProfile(req.body,token),'profile.update.v1':()=>lifecycle.profile(req.body,token),'policy.accept.v1':()=>lifecycle.acceptPolicies(req.body,token),'account.delete.v1':()=>lifecycle.deleteAccount(req.body,token),'features.profile.v1':()=>features.profile(token),'avatar.select.v1':()=>features.selectAvatar(req.body,token),'avatar.standard.v1':()=>features.claimStandard(req.body,token),'avatar.redeem.v1':()=>features.redeemAvatar(req.body,token),'achievement.website-visit.v1':()=>features.websiteVisit(token,req.body.event||'sign-in',req.body.product||null),'product.link.challenge.v1':()=>links.challenge(req.body,token)};
  const result=customerReadRoute?await customerEcosystemRead(req.body,token):path==='portal.features-page.v1'?await portal.featurePage(token,req.body.kind,req.body.after):routes[path]?await routes[path]():path==='identity.basic.v1'?await basic(req.body,bearer.slice(7)):path==='identity.resolve.v1'?await resolve(bearer.slice(7)):path==='membership.prepare.v1'?await membership.prepare(req.body,bearer.slice(7)):await membership.complete(req.body,bearer.slice(7));
  return res.json({version:1,...result,...(customerReadRoute&&req.body?.section==='summary'?{
   capabilities:{websiteAchievements:activityAllowed('achievements')||
    origin==='https://account.lovelysirendigital.com'&&await features.disposableWebsiteEligible(token),mailbox:activityAllowed('mailbox')}
  }:{})});
 }catch(e){const known=e instanceof AccountError||e instanceof IdentityError;return res.status(known?e.status:503).json({error:known?e.code:'temporarily-unavailable'});}
});
export const lovelysirenCompanyBeforeCreate=beforeUserCreated({...options,timeoutSeconds:7,...(process.env.ACCOUNT_AUTH_GUARD_SERVICE_ACCOUNT?{serviceAccount:process.env.ACCOUNT_AUTH_GUARD_SERVICE_ACCOUNT}:{})},async event=>{
 if(!activationValid()||(!enabled()&&!adminEnabled()))throw new HttpsError('permission-denied','Enrollment unavailable.');
 const provider=authProviderForEvent(event),email=event?.data?.email?.trim().toLowerCase();
 if(!email||!['google.com','password'].includes(provider))throw new HttpsError('permission-denied','Enrollment unavailable.');
 const subject=event?.data?.providerData?.find(p=>p.providerId==='google.com')?.uid;
 if(provider==='google.com'&&(typeof subject!=='string'||!/^\d{5,128}$/.test(subject)))throw new HttpsError('permission-denied','Enrollment unavailable.');
 let control,permit,adminPermit,emailPermit,pending;
 try{
  const key=digest('google.com:'+(subject||'__missing__')),emailKey=digest(email);
  [control,permit,adminPermit,emailPermit,pending]=await firestore.getAll(firestore.doc('accountControls/basicIdentity'),
   firestore.doc('basicIdentityTestSubjects/'+key),firestore.doc('adminBootstrapSubjects/'+key),
   firestore.doc('controlledEnrollmentEmails/'+emailKey),firestore.doc('pendingCustomerRegistrations/'+emailKey));
 }catch{throw new HttpsError('unavailable','Enrollment unavailable.');}
 const mode=enrollmentMode(control.data(),gateEnabled('COMPANY_PUBLIC_ENROLLMENT_ENABLED')),ep=emailPermit.data(),p=pending.data();
 let publicReference=null;try{publicReference=publicEnrollmentReference(JSON.parse(process.env.COMPANY_RELEASE_CONFIG||''));}catch{}
 if(!controlledSignupAllowed({provider,emailVerified:event.data.emailVerified,mode,subjectPermit:permit.data(),
  emailPermit:ep,pending:p,adminPermit:adminPermit.data(),playerEnabled:enabled(),adminEnabled:adminEnabled(),publicReference,now:Date.now()}))
  throw new HttpsError('permission-denied','Enrollment unavailable.');
});

export const lovelysirenCompanyBeforeSignIn=beforeUserSignedIn({...options,timeoutSeconds:7,...(process.env.ACCOUNT_AUTH_GUARD_SERVICE_ACCOUNT?{serviceAccount:process.env.ACCOUNT_AUTH_GUARD_SERVICE_ACCOUNT}:{})},async event=>{
 const provider=authProviderForEvent(event);
 if(activationValid()&&provider==='google.com')return;
 let allowed=false;
 if(activationValid()&&provider==='password'&&enabled()){
  try{allowed=await companyPasswordSignInAllowed(firestore,event.data,Date.now(),project);}catch{}
 }
 if(!allowed)throw new HttpsError('permission-denied','Sign-in is not authorized.');
});

// Separate handlers keep public reads, administration and customer activation independent.
export const lovelysirenCompanyAdminApi=onRequest({...options,...(process.env.COMPANY_ADMIN_SERVICE_ACCOUNT?{serviceAccount:process.env.COMPANY_ADMIN_SERVICE_ACCOUNT}:{})},async(req,res)=>{
 res.set('Cache-Control','no-store');
 if(!activationValid()||!adminEnabled()||!process.env.COMPANY_ADMIN_ORIGIN)return res.status(503).json({error:'not-ready'});
 const path=req.path.replace(/^\/admin\/api\//,'').replace(/^\/+|\/+$/g,'');
 if(path==='session-status'){
  try{
   if(req.method!=='POST'||req.get('Origin')!==process.env.COMPANY_ADMIN_ORIGIN||!req.is('application/json'))throw Error();
   const cookie=(req.get('Cookie')||'').split('; ').find(v=>v.startsWith('__session='))?.slice('__session='.length)||'';
   await adminAuth.check(cookie);return res.json({active:true});
  }catch{return res.status(401).json({error:'sign-in-required'});}
 }
 if(['session','eligibility','mfa-permission','logout','auth-failed'].includes(path))return adminSession(req,res);
 try{
  if(req.method!=='POST'||req.get('Origin')!==process.env.COMPANY_ADMIN_ORIGIN||!req.is('application/json')||req.rawBody?.length>20000)throw Error();
 const cookie=(req.get('Cookie')||'').split('; ').find(v=>v.startsWith('__session='))?.slice('__session='.length)||'';
  if(path==='products') {await adminPortal.authorize(cookie,false,'products');return res.json({products:adminPortal.products(),categories:adminPortal.categories});}
  if(path==='mail/preview')return res.json(await adminPortal.preview(cookie,req.body.data));
  if(path==='account/consolidation-plan')return res.json(await catalogAdmin.consolidationPlan(cookie,req.body));
  if(path==='account/restrict')return res.json(await catalogAdmin.restrict(cookie,req.body));
  if(path==='catalog/list')return res.json(await catalogAdmin.list(cookie));
  if(path==='catalog/update')return res.json(await catalogAdmin.update(cookie,req.body));
  const [kind,action]=path.split('/');
  if(!['mail','release'].includes(kind))throw Error();
  if(action==='list')return res.json(await adminPortal.list(kind,cookie,req.body?.after));
  if(action==='save')return res.json(await adminPortal.save(kind,req.body,cookie));
  if(action==='transition')return res.json(await adminPortal.transition(kind,req.body,cookie));
  return res.status(404).json({error:'not-found'});
 }catch(e){return res.status(e.status||403).json({error:e.code||'not-authorized'});}
});

export const lovelysirenPublicReadApi=onRequest({...options,...(process.env.COMPANY_PUBLIC_SERVICE_ACCOUNT?{serviceAccount:process.env.COMPANY_PUBLIC_SERVICE_ACCOUNT}:{})},async(req,res)=>{
 if(!activationValid()||!gateEnabled('COMPANY_PUBLIC_READ_ENABLED'))return res.status(503).json({error:'not-ready'});
 try{
  const origin=req.get('Origin');
  if(origin){
   const allowed=JSON.parse(process.env.COMPANY_PUBLIC_ORIGINS||'[]');
   if(!Array.isArray(allowed)||!allowed.includes(origin))return res.status(403).json({error:'not-authorized'});
   res.set('Access-Control-Allow-Origin',origin);res.set('Vary','Origin');
  }
  if(req.method!=='GET')return res.status(405).json({error:'method-not-allowed'});
  const path=req.path.replace(/^\/+|\/+$/g,'');
  const product=String(req.query.product||'');
  let cursor;try{cursor=req.query.cursor?JSON.parse(String(req.query.cursor)):undefined;}catch{return res.status(400).json({error:'invalid-cursor'});}
  // Shared bounded rate counter; edge protection is also required for public activation.
  const bucket=Math.floor(Date.now()/60000),key=digest((req.ip||'unknown')+':'+bucket);
  await firestore.runTransaction(async tx=>{const ref=firestore.doc('publicReadLimits/'+key),old=await tx.get(ref),count=old.data()?.count||0;if(count>=60)throw new AccountError(429,'rate-limited');tx.set(ref,{count:count+1,...expirationFields((bucket+2)*60000)});});
  let result;
  if(path==='achievement-share.v1'&&!gateEnabled('COMPANY_FEATURES_ENABLED'))throw new AccountError(503,'not-ready');
  if(path==='achievement-share.v1')result=await sharing.read(String(req.query.share||''));
  else if(path==='releases.v1')result=await adminDelivery.releases(product,cursor);
  else if(path==='announcements.v1')result=await adminDelivery.retrieve({product,after:cursor});
  else return res.status(404).json({error:'not-found'});
  res.set('Cache-Control',path==='achievement-share.v1'?'no-store':path==='releases.v1'?'public, max-age=60, s-maxage=120':'public, max-age=15, s-maxage=30');
  return res.json(result);
 }catch(e){res.set('Cache-Control','no-store');return res.status(e.status||503).json({error:e.code||'temporarily-unavailable'});}
});
