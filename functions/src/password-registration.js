import {randomUUID} from 'node:crypto';
import {AccountError,publishedPolicies} from './accounts.js';
import {personalFields} from './universal-identity.js';
import {identityHash,uidIdentityKey,companyPrincipal} from './company-principal.js';
import {enrollmentMode} from './enrollment-control.js';
const fail=(s,c)=>{throw new AccountError(s,c);};
export function validatePasswordRegistration(x,now){
 if(!x||typeof x!=='object'||Array.isArray(x)||Object.keys(x).some(k=>!['invitation','email','password','firstName','lastName','birthDate','accepted','termsVersion','privacyVersion'].includes(k)))fail(400,'invalid-input');
 const email=typeof x.email==='string'?x.email.trim().toLowerCase():'';
 if(email.length>254||!/^\S+@[^\s@]+\.[^\s@]+$/.test(email)||
  typeof x.password!=='string'||x.password.length<15||x.password.length>128||
  typeof x.invitation!=='string'||!/^[-A-Za-z0-9_]{43}$/.test(x.invitation))fail(400,'invalid-input');
 return {email,...personalFields(x,now)};
}
export function createPasswordRegistration({firestore,auth,projectId,enabled=()=>false,clock=Date.now}){
 async function register(input,ip){
  if(!enabled())fail(503,'not-ready');
  const personal=validatePasswordRegistration(input,clock());
  if(['mieczdj@gmail.com','developer@lovelysirendigital.com'].includes(personal.email))fail(403,'customer-registration-required');
  // Count attempts before looking up invitations. Never log the submitted fields.
  const bucket=Math.floor(clock()/600000),rate=firestore.doc('registrationRateLimits/'+identityHash(String(ip)+':'+bucket));
  await firestore.runTransaction(async tx=>{
   const old=(await tx.get(rate)).data(),count=old?.count||0;
   if(count>=20)fail(429,'rate-limited');
   tx.set(rate,{count:count+1,expiresAt:new Date((bucket+2)*600000)});
  });
  const inviteRef=firestore.doc('registrationInvitations/'+identityHash(input.invitation));
  const proposedUid=randomUUID(),uidKey=uidIdentityKey(projectId,proposedUid);
  const reservation=await firestore.runTransaction(async tx=>{
   const [control,invite]=await tx.getAll(firestore.doc('accountControls/basicIdentity'),inviteRef);
   const c=control.data(),i=invite.data();
   if(enrollmentMode(c)!=='controlled-test'||!i||i.enabled!==true||!Number.isSafeInteger(i.expiresAt)||i.expiresAt<=clock()||
    i.emailHash!==identityHash(personal.email)||!['available','reserved'].includes(i.state))fail(403,'registration-denied');
   if(i.purpose==='play-reviewer'&&(!/^[A-Za-z0-9._-]{8,100}$/.test(i.approvalReference||'')||
    !Number.isSafeInteger(i.permitExpiresAt)||i.permitExpiresAt<i.expiresAt||
    i.permitExpiresAt>clock()+90*86400000))fail(403,'registration-denied');
   const docs=publishedPolicies(c.policy,clock());
   if(input.accepted!==true||input.termsVersion!==docs.terms.version||input.privacyVersion!==docs.privacy.version)fail(403,'consent-required');
   if(i.state==='reserved'){
    if(!/^[A-Za-z0-9_-]{1,128}$/.test(i.uid||''))fail(409,'registration-conflict');
    return {uid:i.uid,uidKey:uidIdentityKey(projectId,i.uid),retry:true};
   }
   tx.update(inviteRef,{state:'reserved',uid:proposedUid});
   tx.create(firestore.doc('pendingCompanyRegistrations/'+uidKey),{uid:proposedUid,...personal,
    accepted:true,termsVersion:docs.terms.version,privacyVersion:docs.privacy.version,
    state:'pendingVerification',expiresAt:clock()+86400000,createdAt:clock(),lastSendAt:0});
   tx.create(firestore.doc('companyUidTestPermits/'+uidKey),{enabled:true,purpose:i.purpose||'controlled-test',
    ...(i.purpose==='play-reviewer'?{approvalReference:i.approvalReference}:{}),
    expiresAt:i.purpose==='play-reviewer'?i.permitExpiresAt:i.expiresAt});
   return {uid:proposedUid,uidKey,retry:false};
  });
  // A reservation owns one randomly generated UID. Never update an existing
  // password on retry. An email collision requires the existing sign-in flow.
  if(reservation.retry) {
   try{const u=await auth.getUser(reservation.uid);if(u.email?.toLowerCase()!==personal.email)fail(409,'registration-conflict');}
   catch(e){if(e.code!=='auth/user-not-found')throw e;
    try{await auth.createUser({uid:reservation.uid,email:personal.email,password:input.password,emailVerified:false});}
    catch{fail(409,'registration-conflict');}
   }
  }else{
   try{await auth.createUser({uid:reservation.uid,email:personal.email,password:input.password,emailVerified:false});}
   catch{fail(409,'registration-conflict');}
  }
  return {state:'verification-pending'};
 }
 async function status(idToken,resend=false){
  if(!enabled())fail(503,'not-ready');
  const a=await companyPrincipal({auth,projectId,clock},idToken,{allowUnverified:true});
  if(a.provider!=='password')fail(403,'not-authorized');
  return firestore.runTransaction(async tx=>{
   const [control,pending]=await tx.getAll(firestore.doc('accountControls/basicIdentity'),firestore.doc('pendingCompanyRegistrations/'+a.uidKey));
   const p=pending.data();
   if(enrollmentMode(control.data())!=='controlled-test'||!p||p.uid!==a.uid)fail(403,'registration-denied');
   if(p.state==='active')return {state:'active'};
   if(p.expiresAt<=clock())return {state:'verification-expired'};
   if(a.user.emailVerified===true){
    // Initialization verifies the refreshed token and consumes the pending record.
    return {state:'verified'};
   }
   if(resend){
    const hour=Math.floor(clock()/3600000),count=p.sendHour===hour?p.sendCount||0:0;
    if(clock()-(p.lastSendAt||0)<60000||count>=5)fail(429,'rate-limited');
    tx.update(pending.ref,{lastSendAt:clock(),sendHour:hour,sendCount:count+1});
   }
   return {state:'verification-pending'};
  });
 }
 return {register,status};
}
