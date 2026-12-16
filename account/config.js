// Public client settings only. No Admin SDK or service-account credentials belong here.
// Both feature flags remain OFF until the documented integration/security review.
export const accountConfig = Object.freeze({
  enabled: false,
  contactPreferencesEnabled: false,
  registrationEnabled: false,
  registrationMode: 'closed',
  googleEnabled: false,
  firebase: { projectId: 'lovelysirendigital-4efeb', authDomain: 'lovelysirendigital-4efeb.firebaseapp.com' },
  backendBaseUrl: null,
  allowedOrigins: [],
  emailContinueUrl: 'https://lovelysirendigital.com/account/verify-email.html',
  emailContinueOrigins: ['https://lovelysirendigital.com'],
  policies: { termsUrl: '../terms.html', termsVersion: 'website-terms-v1.1', termsEffectiveDate: '2026-12-10', termsSha256: 'b7e2523f0b968bb6b7757430e7b0c4963112a0e6904784a7ef5768dfdd41d790', privacyUrl: '../privacy.html', privacyVersion: 'website-privacy-v1.2', privacyEffectiveDate: '2026-12-10', privacySha256: '2dc6d653e603bb6f2f2c36c510b3fe8b8c1b2be914b3cb16ad0ffc667c51eb40', approved: false },
  eligibilityApproved: true,
  resendCooldownSeconds: 60
});
