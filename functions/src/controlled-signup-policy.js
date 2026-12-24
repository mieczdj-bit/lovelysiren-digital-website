import {enrollmentPermit,adminBootstrapAllowed} from './enrollment-control.js';

export function controlledSignupAllowed({provider,emailVerified,mode,subjectPermit,emailPermit,pending,adminPermit,
 playerEnabled,adminEnabled,publicReference,now}){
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
 const passwordControlled=mode==='controlled-test'&&pending?.state==='prepared'&&
  (!pending.purpose||['disposable-test','play-reviewer'].includes(pending.purpose))&&
  /^[A-Za-z0-9._-]{8,100}$/.test(pending.approvalReference||'')&&
  Number.isSafeInteger(pending.expiresAt)&&pending.expiresAt>now;
 const passwordPublic=mode==='production-approved'&&pending?.purpose==='public-enrollment'&&pending.state==='prepared'&&
  pending.accepted===true&&pending.ageEligible===true&&pending.approvalReference===publicReference&&
  /^[A-Za-z0-9._-]{8,100}$/.test(publicReference||'')&&
  Number.isSafeInteger(pending.expiresAt)&&pending.expiresAt>now&&
  Number.isSafeInteger(pending.permitExpiresAt)&&pending.permitExpiresAt>=pending.expiresAt&&
  typeof pending.termsVersion==='string'&&typeof pending.privacyVersion==='string';
 return provider==='password'&&playerEnabled&&(passwordControlled||passwordPublic);
}
