// Server-managed controls supplement the independent deployment gates.
// A production approval never enables public enrollment or bypasses caller auth.
export function serviceControlAllowed(control, now = Date.now()) {
 if (control?.enabled !== true) return false;
 if (control.mode === 'controlled-test') return true;
 const approval = control.productionApproval;
 return control.mode === 'production-approved' &&
  approval?.approved === true && typeof approval.reference === 'string' &&
  /^[A-Za-z0-9._-]{8,100}$/.test(approval.reference) &&
  Number.isSafeInteger(approval.expiresAt) && approval.expiresAt > now;
}
