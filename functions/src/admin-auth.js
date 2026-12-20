import {createHash,randomBytes} from 'node:crypto';
import {expirationFields,validExpiration} from './retention.js';
import {AdminError} from './admin-portal.js';
const digest=s=>createHash('sha256').update(s).digest('hex');
const fail=(status,code)=>{throw new AdminError(status,code)};
const permissions={administrator:['portal','mail','releases','products','catalog'],mailEditor:['portal','mail'],releaseEditor:['portal','releases','products']};
export const phoneFingerprint=phone=>digest('admin-phone:'+phone);
export const maskPhone=phone=>typeof phone==='string'&&/^\+[1-9]\d{7,14}$/.test(phone)?'••• '+phone.slice(-4):'Verified phone';
export function adminRoleDeadline(p,u,now,permanentReference){
 if(!p?.enabled||!Array.isArray(p.roles)||!p.roles.some(r=>permissions[r]))return 0;
 if(p.authorizationMode==='permanent'){
  return permanentReference&&p.authorizationReference===permanentReference&&
   p.roles.length===1&&p.roles[0]==='administrator'&&
   u?.email?.toLowerCase()==='lovelysirendigital@gmail.com'&&u.emailVerified&&!u.disabled&&
   u.providerData?.some(v=>v.providerId==='google.com')?Infinity:0;
 }
 if(p.authorizationMode&&p.authorizationMode!=='temporary')return 0;
 return Number.isFinite(p.sessionExpiresAt)&&p.sessionExpiresAt>now?p.sessionExpiresAt:0;
}
export function createAdminAuth({db,auth,projectId,enabled=()=>false,permanentReference=()=>null,clock=Date.now,verifyMfa=(t,u,p)=>{
 const factor=u.multiFactor?.enrolledFactors?.find(f=>f.uid===t.firebase?.second_factor_identifier&&f.factorId==='phone');
 return t.firebase?.sign_in_second_factor==='phone'&&!!factor?.phoneNumber&&p?.phoneHash===phoneFingerprint(factor.phoneNumber);
},verifySessionFactor=(u,s,p)=>{
 const f=u.multiFactor?.enrolledFactors?.find(f=>f.uid===s.factorUid&&f.factorId==='phone');
 return !!f?.phoneNumber&&p.phoneHash===phoneFingerprint(f.phoneNumber);
},verifyProvider=t=>t.firebase?.sign_in_provider==='google.com'}){
 const audit=(tx,uid,action)=>tx.create(db.collection('adminAudit').doc(),{uid,action,resource:'admin-session',at:clock()});
 async function throttle(key,limit,windowMs){
  const now=clock(),bucket=Math.floor(now/windowMs),ref=db.doc('adminAuthLimits/'+digest(key+':'+bucket));
  return db.runTransaction(async tx=>{const old=(await tx.get(ref)).data();if((old?.count||0)>=limit)return false;
   tx.set(ref,{count:(old?.count||0)+1,...expirationFields((bucket+2)*windowMs)});return true;});
 }
 async function verified(token,recent=false){
  if(!enabled())fail(503,'not-ready');
  let t,u;try{t=await auth.verifyIdToken(token,true);u=await auth.getUser(t.uid)}catch{fail(401,'sign-in-required')}
  if(t.aud!==projectId||!/^[-a-zA-Z0-9_]{1,128}$/.test(t.uid)||t.firebase?.tenant||!verifyProvider(t)||u.disabled||!u.emailVerified)fail(403,'not-authorized');
  const now=clock();if(!Number.isFinite(t.auth_time)||t.auth_time*1000>now||now-t.auth_time*1000>(recent?300000:28800000))fail(401,'recent-login-required');
  const p=(await db.doc('adminPermissions/'+t.uid).get()).data();
  const deadline=adminRoleDeadline(p,u,now,permanentReference());
  if(!deadline)fail(403,'not-authorized');
  if(!await throttle('verify:'+t.uid,20,300000))fail(429,'try-later');
  if(!verifyMfa(t,u,p))fail(403,'mfa-required');
  return {uid:t.uid,authTime:t.auth_time*1000,permission:p,deadline,factorUid:t.firebase?.second_factor_identifier||null};
 }
 async function start(token){
  const v=await verified(token,true),secret=randomBytes(32).toString('base64url'),now=clock(),ref=db.doc('adminSessions/'+digest(secret));
  const factorUid=v.factorUid;
  await db.runTransaction(async tx=>{
   const exchange=db.doc('adminAuthExchanges/'+v.uid),previous=(await tx.get(exchange)).data();
   if(previous&&previous.authTime>=v.authTime)fail(401,'fresh-mfa-required');
   tx.set(exchange,{authTime:v.authTime});
   tx.create(ref,{uid:v.uid,factorUid,authTime:v.authTime,...expirationFields(Math.min(now+3600000,v.deadline)),lastActivityAt:now,createdAt:now});audit(tx,v.uid,'login');
  });
  return {secret,expiresAt:Math.min(now+3600000,v.deadline)};
 }
 // Preflight reveals only whether this verified Google identity may proceed.
 // It never creates a session and never substitutes for SMS verification.
 async function eligibility(token){
  if(!enabled())fail(503,'not-ready');
  let t,u;try{t=await auth.verifyIdToken(token,true);u=await auth.getUser(t.uid)}catch{fail(401,'sign-in-required')}
  if(t.aud!==projectId||!/^[-a-zA-Z0-9_]{1,128}$/.test(t.uid||'')||t.firebase?.tenant||!verifyProvider(t)||u.disabled||!u.emailVerified)fail(403,'not-authorized');
  const p=(await db.doc('adminPermissions/'+t.uid).get()).data();
  if(!adminRoleDeadline(p,u,clock(),permanentReference())){
   await failed(token);fail(403,'access-denied');
  }
  return {eligible:true};
 }
 async function enrollmentPermission(token,phoneNumber){
  if(!enabled())fail(503,'not-ready');
  let t,u;try{t=await auth.verifyIdToken(token,true);u=await auth.getUser(t.uid)}catch{fail(401,'sign-in-required')}
  if(t.aud!==projectId||t.firebase?.tenant||!verifyProvider(t)||u.disabled||!u.emailVerified||!Number.isFinite(t.auth_time)||clock()-t.auth_time*1000>300000||t.auth_time*1000>clock())fail(403,'not-authorized');
  const p=(await db.doc('adminPermissions/'+t.uid).get()).data();
  if(!adminRoleDeadline(p,u,clock(),permanentReference()))fail(403,'not-authorized');
  if(!await throttle('enroll:'+t.uid,5,300000))fail(429,'try-later');
  if(typeof phoneNumber!=='string'||!/^\+[1-9]\d{7,14}$/.test(phoneNumber)||p.phoneHash!==phoneFingerprint(phoneNumber))fail(403,'approved-phone-required');
  await db.runTransaction(async tx=>audit(tx,t.uid,'mfa-enrollment-authorized'));
  return {authorized:true};
 }
 async function failed(token){
  let uid='unverified';try{const t=await auth.verifyIdToken(token,true);if(t.aud===projectId&&/^[-a-zA-Z0-9_]{1,128}$/.test(t.uid))uid=t.uid;}catch{}
  // Bound anonymous audit writes. Edge-level abuse controls are also required.
  if(await throttle('failed:'+uid,30,60000))await db.runTransaction(async tx=>audit(tx,uid,'login-failed'));
 }
 async function check(secret,capability='portal',sensitive=false){
  if(!enabled()||typeof secret!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(secret))fail(401,'sign-in-required');
  const s=(await db.doc('adminSessions/'+digest(secret)).get()).data(),now=clock();
  if(!s||s.revoked||!validExpiration(s.expiresAt,now)||!Number.isSafeInteger(s.authTime)||s.authTime>now||!Number.isSafeInteger(s.lastActivityAt)||s.lastActivityAt>now||now-s.lastActivityAt>=1800000)fail(401,'admin-session-expired');
  const p=(await db.doc('adminPermissions/'+s.uid).get()).data();
  if(!p?.enabled||!Array.isArray(p.roles)||!p.roles.some(r=>permissions[r]?.includes(capability)))fail(403,'not-authorized');
  // Disabled users and revoked Google sessions must lose access even before cookie expiry.
  let u;try{u=await auth.getUser(s.uid)}catch{fail(401,'sign-in-required')}
  if(!adminRoleDeadline(p,u,now,permanentReference()))fail(403,'not-authorized');
  if(u.disabled||!u.emailVerified||u.tokensValidAfterTime&&Date.parse(u.tokensValidAfterTime)>s.authTime)fail(401,'sign-in-required');
  if(!verifySessionFactor(u,s,p))fail(401,'mfa-required');
  if(sensitive&&now-s.authTime>300000)fail(401,'recent-login-required');
  // Only authenticated requests extend the idle deadline. Recheck atomically to
  // prevent a concurrent request from reviving an expired or revoked session.
  await db.runTransaction(async tx=>{const ref=db.doc('adminSessions/'+digest(secret)),current=(await tx.get(ref)).data(),time=clock();
   if(!current||current.revoked||!validExpiration(current.expiresAt,time)||!Number.isSafeInteger(current.lastActivityAt)||current.lastActivityAt>time||time-current.lastActivityAt>=1800000)fail(401,'admin-session-expired');
   tx.update(ref,{lastActivityAt:time});
  });
  return s.uid;
 }
 async function logout(secret){
  if(typeof secret!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(secret))return;
  const ref=db.doc('adminSessions/'+digest(secret));
  await db.runTransaction(async tx=>{const s=(await tx.get(ref)).data();if(s&&!s.revoked){tx.update(ref,{revoked:true});audit(tx,s.uid,'logout')}});
 }
 return {start,check,logout,enrollmentPermission,failed,eligibility};
}
