import {enrollmentPermit,adminBootstrapAllowed} from './enrollment-control.js';

export function controlledSignupAllowed({provider,emailVerified,mode,subjectPermit,emailPermit,pending,adminPermit,
 playerEnabled,adminEnabled,now}){
 if(provider==='google.com'&&emailVerified===true){
  const approvedEmail=emailPermit?.purpose==='permanent-player'&&emailPermit.state==='available'&&
   /^[A-Za-z0-9._-]{8,100}$/.test(emailPermit.approvalReference||'')&&enrollmentPermit(mode,emailPermit,now);
  return !!(playerEnabled&&(enrollmentPermit(mode,subjectPermit,now)||approvedEmail)||
   adminBootstrapAllowed(adminEnabled,adminPermit,now));
 }
 return provider==='password'&&playerEnabled&&mode==='controlled-test'&&pending?.state==='prepared'&&
  /^[A-Za-z0-9._-]{8,100}$/.test(pending.approvalReference||'')&&
  Number.isSafeInteger(pending.expiresAt)&&pending.expiresAt>now;
}
