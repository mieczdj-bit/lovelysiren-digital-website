import { beforeUserCreated, beforeUserSignedIn } from 'firebase-functions/v2/identity';
import { HttpsError } from 'firebase-functions/v2/https';
import { initializeApp } from 'firebase-admin/app';
import { getDatabase } from 'firebase-admin/database';
import { assertAccountPasswordProvisioning, assertAccountPasswordSignIn } from './auth-blocking-policy.js';
import { resolveDeploymentConfig } from './deployment-config.js';

const deployment = resolveDeploymentConfig();

const options = {
  region: 'us-central1',
  serviceAccount: deployment.guardServiceAccount,
  minInstances: 0,
  maxInstances: 1,
  timeoutSeconds: 7,
  memory: '256MiB'
};

const {projectId,local,databaseURL}=deployment;
const guardUid = 'lovelysiren-auth-guard';
const guardApp = initializeApp({ projectId, databaseURL, databaseAuthVariableOverride: { uid: guardUid } }, 'lovelysiren-auth-guard');
async function readPasswordAuthorization(uid) {
  if (!/^[A-Za-z0-9_-]{1,128}$/.test(uid || '')) return null;
  // The fixed override narrows this app's requests under the company RTDB
  // rules. It is not a cross-project security boundary; project IAM separation
  // and a live test of direct/caller-selected access are also required.
  try {
    const snapshot = await getDatabase(guardApp).ref(`lovelySirenAccountsV1/authAccess/${uid}`).get();
    return snapshot.exists() ? snapshot.val() : null;
  } catch {
    // Fail closed if the narrowly-scoped account authorization record is unavailable.
    throw new HttpsError('unavailable', 'Account authorization could not be verified.');
  }
}

export const lovelysirenBeforeUserCreated = beforeUserCreated(options, async event => {
  const decision = assertAccountPasswordProvisioning(event);
  if (!decision.allowed) {
    throw new HttpsError('permission-denied', 'Use the approved invitation registration flow.');
  }
});

export const lovelysirenBeforeUserSignedIn = beforeUserSignedIn(options, async event => {
  const authorization = await readPasswordAuthorization(event?.data?.uid);
  const decision = assertAccountPasswordSignIn(event, authorization);
  if (!decision.allowed) {
    throw new HttpsError('permission-denied', 'This sign-in is not authorized for a LovelySiren Account.');
  }
});
