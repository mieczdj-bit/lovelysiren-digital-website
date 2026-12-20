// Production enrollment requires an independent server gate and reviewed
// database approvals. Controlled-test permits never authorize public signup.
export function enrollmentMode(control,publicEnabled=process.env.COMPANY_PUBLIC_ENROLLMENT_ENABLED==='true'){
 if(control?.enabled!==true)return null;
 if(control.mode==='controlled-test')return 'controlled-test';
 if(control.mode==='production-approved'&&publicEnabled&&control.enrollmentApproved===true&&control.agePrivacyApproved===true)return 'production-approved';
 return null;
}
export function enrollmentPermit(mode,permit,now){
 return mode==='production-approved'||mode==='controlled-test'&&permit?.enabled===true&&
  (permit.permanentAccess===true&&['permanent-player','play-reviewer'].includes(permit.purpose)||
   Number.isFinite(permit.expiresAt)&&permit.expiresAt>now);
}

// Permanent players retain their identity during controlled acceptance.
// Ordinary account deletion becomes available after approved public transition.
export function protectedDuringAcceptance(mode,permit){
 return permit?.permanentAccess===true&&['permanent-player','play-reviewer'].includes(permit.purpose)||
  mode==='controlled-test'&&['permanent-player','play-reviewer'].includes(permit?.purpose);
}

// Separate, expiring administrator bootstrap authorization. It grants an Auth
// identity only, never an administrator role or company account.
export function adminBootstrapAllowed(enabled,permit,now){
 return enabled===true&&permit?.enabled===true&&permit.purpose==='admin-bootstrap'&&
  Number.isSafeInteger(permit.expiresAt)&&permit.expiresAt>now&&
  typeof permit.approvalReference==='string'&&/^[A-Za-z0-9._-]{8,100}$/.test(permit.approvalReference);
}
