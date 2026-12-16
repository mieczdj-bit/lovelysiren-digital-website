import {createHash,randomBytes} from 'node:crypto';
import {AdminError} from './admin-portal.js';
const digest=s=>createHash('sha256').update(s).digest('hex');
const fail=(status,code)=>{throw new AdminError(status,code)};
const permissions={administrator:['portal','mail','releases','products'],mailEditor:['portal','mail'],releaseEditor:['portal','releases','products']};
export function createAdminAuth({db,auth,projectId,enabled=()=>false,clock=Date.now,verifyMfa=t=>!!t.firebase?.sign_in_second_factor,verifyProvider=t=>t.firebase?.sign_in_provider==='google.com'}){
 const audit=(tx,uid,action)=>tx.create(db.collection('adminAudit').doc(),{uid,action,resource:'admin-session',at:clock()});
 async function verified(token,recent=false){
  if(!enabled())fail(503,'not-ready');
  let t,u;try{t=await auth.verifyIdToken(token,true);u=await auth.getUser(t.uid)}catch{fail(401,'sign-in-required')}
  if(t.aud!==projectId||!/^[-a-zA-Z0-9_]{1,128}$/.test(t.uid)||t.firebase?.tenant||!verifyProvider(t)||u.disabled||!u.emailVerified||!verifyMfa(t))fail(403,'mfa-required');
  const now=clock();if(!Number.isFinite(t.auth_time)||t.auth_time*1000>now||now-t.auth_time*1000>(recent?300000:28800000))fail(401,'recent-login-required');
  const p=(await db.doc('adminPermissions/'+t.uid).get()).data();
  if(!p?.enabled||!Array.isArray(p.roles)||!p.roles.some(r=>permissions[r])||!Number.isFinite(p.sessionExpiresAt)||p.sessionExpiresAt<=now)fail(403,'not-authorized');
  return {uid:t.uid,authTime:t.auth_time*1000,permission:p};
 }
 async function start(token){
  const v=await verified(token,true),secret=randomBytes(32).toString('base64url'),now=clock(),ref=db.doc('adminSessions/'+digest(secret));
  await db.runTransaction(async tx=>{tx.create(ref,{uid:v.uid,authTime:v.authTime,expiresAt:Math.min(now+3600000,v.permission.sessionExpiresAt),createdAt:now});audit(tx,v.uid,'login')});
  return {secret,expiresAt:Math.min(now+3600000,v.permission.sessionExpiresAt)};
 }
 async function enrollmentPermission(token){
  if(!enabled())fail(503,'not-ready');
  let t,u;try{t=await auth.verifyIdToken(token,true);u=await auth.getUser(t.uid)}catch{fail(401,'sign-in-required')}
  if(t.aud!==projectId||t.firebase?.tenant||!verifyProvider(t)||u.disabled||!u.emailVerified||!Number.isFinite(t.auth_time)||clock()-t.auth_time*1000>300000||t.auth_time*1000>clock())fail(403,'not-authorized');
  const p=(await db.doc('adminPermissions/'+t.uid).get()).data();
  if(!p?.enabled||!Number.isFinite(p.sessionExpiresAt)||p.sessionExpiresAt<=clock()||!Array.isArray(p.roles)||!p.roles.some(r=>permissions[r]))fail(403,'not-authorized');
  await db.runTransaction(async tx=>audit(tx,t.uid,'mfa-enrollment-authorized'));
  return {authorized:true};
 }
 async function check(secret,capability='portal',sensitive=false){
  if(!enabled()||typeof secret!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(secret))fail(401,'sign-in-required');
  const s=(await db.doc('adminSessions/'+digest(secret)).get()).data(),now=clock();
  if(!s||s.revoked||s.expiresAt<=now||s.authTime>now)fail(401,'admin-session-expired');
  const p=(await db.doc('adminPermissions/'+s.uid).get()).data();
  if(!p?.enabled||!Number.isFinite(p.sessionExpiresAt)||p.sessionExpiresAt<=now||!Array.isArray(p.roles)||!p.roles.some(r=>permissions[r]?.includes(capability)))fail(403,'not-authorized');
  // Disabled users and revoked Google sessions must lose access even before cookie expiry.
  let u;try{u=await auth.getUser(s.uid)}catch{fail(401,'sign-in-required')}
  if(u.disabled||!u.emailVerified||u.tokensValidAfterTime&&Date.parse(u.tokensValidAfterTime)>s.authTime)fail(401,'sign-in-required');
  if(sensitive&&now-s.authTime>300000)fail(401,'recent-login-required');
  return s.uid;
 }
 async function logout(secret){
  if(typeof secret!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(secret))return;
  const ref=db.doc('adminSessions/'+digest(secret));
  await db.runTransaction(async tx=>{const s=(await tx.get(ref)).data();if(s&&!s.revoked){tx.update(ref,{revoked:true});audit(tx,s.uid,'logout')}});
 }
 return {start,check,logout,enrollmentPermission};
}
