const ENROLLMENT_STATES = new Set(['provisioned', 'pendingVerification', 'active']);

export function authProviderForEvent(event) {
  const eventType = String(event?.eventType || '');
  const match = eventType.match(/user\.(?:beforeCreate|beforeSignIn):([^/]+)$/);
  if (match) return match[1];
  const explicit = event?.data?.providerId || event?.providerId;
  return typeof explicit === 'string' ? explicit : null;
}

export function assertAccountPasswordProvisioning(event, controlledGoogle = false) {
  const provider = authProviderForEvent(event);
  if (provider === 'google.com' && controlledGoogle === true) return { allowed: true, provider, reason: 'controlled-google-test' };
  // All company-project end-user signup is closed. Invitation provisioning
  // uses the Admin SDK; RTA Google signup remains in RTA's separate project.
  return { allowed: false, provider, reason: 'company-provisioning-server-only' };
}
export function assertAccountPasswordSignIn(event, authorization, now = Date.now()) {
  const provider = authProviderForEvent(event);
  const user = event?.data || event?.user || {};
  const state = authorization?.state;
  if (provider === 'google.com') {
    // This is an existing company-project user/provider. New company
    // identities are rejected by beforeCreate; RTA uses a different project.
    return { allowed: true, provider, ...(authorization?.uid === user.uid ? { state } : {}), reason: 'existing-company-google-sign-in' };
  }
  if (provider !== 'password') return { allowed: false, provider, reason: 'provider-not-approved' };
  const authorized = authorization?.uid === user.uid && ENROLLMENT_STATES.has(state) &&
    (state === 'active' || state === 'pendingVerification' || Number.isFinite(authorization.expiresAt) && authorization.expiresAt > now);
  return authorized
    ? { allowed: true, provider, state }
    : { allowed: false, provider, reason: 'company-enrollment-required' };
}
