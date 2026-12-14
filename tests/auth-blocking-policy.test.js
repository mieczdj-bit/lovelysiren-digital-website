import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { assertAccountPasswordProvisioning, assertAccountPasswordSignIn, authProviderForEvent } from '../functions/src/auth-blocking-policy.js';

const event = (phase, provider, data = {}) => ({
  eventType: `providers/cloud.auth/eventTypes/user.${phase}:${provider}`,
  data: { providerId: provider, ...data }
});

test('beforeCreate rejects every client-side company signup provider; RTA auth is isolated in its own project', () => {
  for (const provider of ['password', 'anonymous', 'custom', 'facebook.com', 'unknown']) {
    const result = assertAccountPasswordProvisioning(event('beforeCreate', provider));
    assert.equal(result.allowed, false, provider);
    assert.equal(result.reason, 'company-provisioning-server-only');
  }
  assert.equal(assertAccountPasswordProvisioning(event('beforeCreate', 'google.com')).allowed, false);
  assert.equal(authProviderForEvent(event('beforeCreate', 'password')), 'password');
});

test('beforeSignIn allows existing company Google credentials while password requires a UID-bound server authorization record', () => {
  assert.equal(assertAccountPasswordSignIn(event('beforeSignIn', 'google.com', { uid: 'company-google-user' })).allowed, true);
  assert.equal(assertAccountPasswordSignIn(event('beforeSignIn', 'google.com', { uid: 'company-google-user' }), null).allowed, true);
  assert.equal(assertAccountPasswordSignIn(event('beforeSignIn', 'google.com', { uid: 'account-a' }), { uid: 'account-a', state: 'active' }).allowed, true);
  for (const state of ['active', 'pendingVerification', 'closing', 'deletionBlocked', 'deleted', 'disabled']) {
    assert.equal(assertAccountPasswordSignIn(event('beforeSignIn', 'google.com', { uid: 'account-a' }), { uid: 'account-a', state }).allowed, true, state);
  }
  assert.equal(assertAccountPasswordSignIn(event('beforeSignIn', 'password', { uid: 'rta-google-user' }), null).allowed, false);
  assert.equal(assertAccountPasswordSignIn(event('beforeSignIn', 'password', { uid: 'account-a' }), { uid: 'account-a', state: 'provisioned', expiresAt: 2000 }, 1000).allowed, true);
  assert.equal(assertAccountPasswordSignIn(event('beforeSignIn', 'password', { uid: 'account-a' }), { uid: 'account-a', state: 'provisioned', expiresAt: 999 }, 1000).allowed, false);
  for (const state of ['pendingVerification', 'active']) {
    assert.equal(assertAccountPasswordSignIn(event('beforeSignIn', 'password', { uid: 'account-a' }), { uid: 'account-a', state }).allowed, true, state);
  }
  for (const state of ['closing', 'deletionBlocked', 'deleted', 'disabled', 'unknown']) {
    assert.equal(assertAccountPasswordSignIn(event('beforeSignIn', 'password', { uid: 'account-a' }), { uid: 'account-a', state }).allowed, false, state);
  }
  assert.equal(assertAccountPasswordSignIn(event('beforeSignIn', 'password', { uid: 'account-a' }), { uid: 'other-account', state: 'active' }).allowed, false);
  assert.equal(assertAccountPasswordSignIn(event('beforeSignIn', 'unknown-provider', {}), null).allowed, false);
});

test('review database rules restrict authorization reads to the fixed guard identity and writes to account API identity', () => {
  const rules = JSON.parse(readFileSync(new URL('../firebase/account-database-staging.review.rules.json', import.meta.url), 'utf8')).rules.lovelySirenAccountsV1;
  assert.equal(rules['.read'], "auth != null && auth.uid === 'lovelysiren-account-service'");
  assert.equal(rules['.write'], "auth != null && auth.uid === 'lovelysiren-account-service'");
  assert.equal(rules.authAccess.$uid['.read'], "auth != null && auth.uid === 'lovelysiren-auth-guard'");
  assert.equal(rules.authAccess.$uid['.write'], "auth != null && auth.uid === 'lovelysiren-account-service'");
  assert.equal(JSON.stringify(rules).includes('lovelysiren-auth-guard'), true);
  const auth = readFileSync(new URL('../functions/src/auth-blocking.js', import.meta.url), 'utf8');
  assert.match(auth, /databaseAuthVariableOverride:\s*\{\s*uid:\s*guardUid\s*\}/);
  assert.match(auth, /authAccess\/\$\{uid\}/);
});
