const ENROLLMENT_STATES = new Set(['provisioned', 'pendingVerification', 'active']);

export function authProviderForEvent(event) {
  const eventType = String(event?.eventType || '');
  const match = eventType.match(/user\.(?:beforeCreate|beforeSignIn):([^/]+)$/);
  if (match) return match[1];
  const explicit = event?.data?.providerId || event?.providerId;
  return typeof explicit === 'string' ? explicit : null;
}

export function assertAccountPasswordProvisioning(event) {
  const provider = authProviderForEvent(event);
  // Google creation must remain available to the existing RTA apps. All other
  // client-side account creation is denied; the invitation backend uses the
  // Admin SDK, which does not invoke Identity Platform blocking functions.
  if (provider === 'google.com') return { allowed: true, provider };
  return { allowed: false, provider, reason: 'password-creation-server-only' };
}

export function assertAccountPasswordSignIn(event, authorization, now = Date.now()) {
  const provider = authProviderForEvent(event);
  const user = event?.data || event?.user || {};
  const state = authorization?.state;
  if (provider === 'google.com') {
    // Company lifecycle state gates LovelySiren API access, not the shared
    // Firebase Google credential used by RTA. Preserve that product sign-in.
    return { allowed: true, provider, ...(authorization?.uid === user.uid ? { state } : {}), reason: 'rta-google-sign-in-preserved' };
  }
  if (provider !== 'password') return { allowed: false, provider, reason: 'provider-not-approved' };
  const authorized = authorization?.uid === user.uid && ENROLLMENT_STATES.has(state) &&
    (state === 'active' || state === 'pendingVerification' || Number.isFinite(authorization.expiresAt) && authorization.expiresAt > now);
  return authorized
    ? { allowed: true, provider, state }
    : { allowed: false, provider, reason: 'company-enrollment-required' };
}
