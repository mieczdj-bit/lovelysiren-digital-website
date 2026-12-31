export function accountErrorMessage(error) {
 const messages = {
  'auth/invalid-credential':'Sign-in could not be verified. Check your email and password, use Continue with Google if that is how you registered, or reset your password.',
  'auth/wrong-password':'Sign-in could not be verified. Check your email and password, use Continue with Google if that is how you registered, or reset your password.',
  'auth/user-not-found':'Sign-in could not be verified. Check your email and password, use Continue with Google if that is how you registered, or reset your password.',
  'auth/invalid-email':'Enter a valid email address.',
  'auth/too-many-requests':'Too many attempts. Wait a while before trying again.',
  'auth/popup-blocked':'Allow the Google sign-in popup, then try again.',
  'auth/popup-closed-by-user':'Google sign-in was closed. Choose Continue with Google to try again.',
  'auth/cancelled-popup-request':'Another sign-in window is open. Complete that window first.',
  'auth/network-request-failed':'Could not reach Google sign-in. Check your connection and try again.',
  'auth/admin-restricted-operation':'This sign-in is restricted by the account service. Contact support.',
  'auth/user-disabled':'This account is disabled. Contact support.',
  'auth/user-token-expired':'Your sign-in expired. Sign in again.',
  'auth/invalid-user-token':'Your sign-in expired. Sign in again.',
  'auth/email-already-in-use':'An account already uses this email. Sign in or use password recovery.',
  'identity-conflict':'This sign-in has conflicting account records. Contact support to review the existing account.',
  'consent-required':'Review the current account policies before continuing.',
  'eligibility-required':'Account eligibility could not be confirmed. Check your account details.',
  'not-ready':'Account services are temporarily unavailable. Try again later.',
  'temporarily-unavailable':'Account services are temporarily unavailable. Try again later.',
  'verification-expired':'Account verification expired. Restart verification.',
 };
 return Object.hasOwn(messages,error?.code) ? messages[error.code] :
  'Could not complete this request. Check your connection and try again.';
}
