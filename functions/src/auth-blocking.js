import { beforeUserCreated, beforeUserSignedIn } from 'firebase-functions/v2/identity';
import { HttpsError } from 'firebase-functions/v2/https';
import { initializeApp } from 'firebase-admin/app';
import { getDatabase } from 'firebase-admin/database';
import { assertAccountPasswordProvisioning, assertAccountPasswordSignIn } from './auth-blocking-policy.js';

const options = {
  region: 'us-central1',
  serviceAccount: 'lovelysiren-auth-guard@road-trip-arcade.iam.gserviceaccount.com',
  minInstances: 0,
  maxInstances: 1,
  timeoutSeconds: 7,
  memory: '256MiB'
};

const projectId = process.env.GCLOUD_PROJECT || process.env.GOOGLE_CLOUD_PROJECT || 'road-trip-arcade';
const guardUid = 'lovelysiren-auth-guard';
const local = process.env.FUNCTIONS_EMULATOR === 'true';
const databaseURL = local
  ? `https://${projectId}-default-rtdb.firebaseio.com`
  : process.env.ACCOUNT_DATABASE_URL;
if (!databaseURL) throw new Error('Dedicated account database URL is required for the auth guard');
const guardApp = initializeApp({ projectId, databaseURL, databaseAuthVariableOverride: { uid: guardUid } }, 'lovelysiren-auth-guard');
async function readPasswordAuthorization(uid) {
  if (!/^[A-Za-z0-9_-]{1,128}$/.test(uid || '')) return null;
  // Use a non-user identity. This prevents the ordinary guard request from
  // presenting as an RTA user to the RTA default database's UID-based rules.
  // It is only a code-level safeguard: any credential capable of choosing a
  // rules override is not independently isolated from a shared RTDB project.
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
