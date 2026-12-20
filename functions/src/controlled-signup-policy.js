import {enrollmentPermit,adminBootstrapAllowed} from './enrollment-control.js';

export function controlledSignupAllowed({provider,emailVerified,mode,subjectPermit,emailPermit,pending,adminPermit,
 playerEnabled,adminEnabled,now}){
 if(provider==='google.com'&&emailVerified===true){
  const disposable=emailPermit?.purpose==='disposable-test'&&emailPermit.provider==='google.com'&&
   emailPermit.approvalReference==='LSD-RELEASE-012B'&&Number.isSafeInteger(emailPermit.signupUntil)&&emailPermit.signupUntil>now&&
   emailPermit.signupUntil<=now+1200000&&Number.isSafeInteger(emailPermit.expiresAt)&&emailPermit.expiresAt>=emailPermit.signupUntil&&
   emailPermit.expiresAt<=now+86400000;
  const approvedEmail=(emailPermit?.purpose==='permanent-player'||disposable)&&emailPermit.state==='available'&&
   /^[A-Za-z0-9._-]{8,100}$/.test(emailPermit.approvalReference||'')&&enrollmentPermit(mode,emailPermit,now);
  return !!(playerEnabled&&(enrollmentPermit(mode,subjectPermit,now)||approvedEmail)||
   adminBootstrapAllowed(adminEnabled,adminPermit,now));
 }
 return provider==='password'&&playerEnabled&&mode==='controlled-test'&&pending?.state==='prepared'&&
  /^[A-Za-z0-9._-]{8,100}$/.test(pending.approvalReference||'')&&
  Number.isSafeInteger(pending.expiresAt)&&pending.expiresAt>now;
}
