import test from 'node:test';
import assert from 'node:assert/strict';
import {resolveDeploymentConfig} from '../functions/src/deployment-config.js';

const good = {
  LOVELYSIREN_FIREBASE_PROJECT_ID: 'lovelysiren-test',
  GCLOUD_PROJECT: 'lovelysiren-test',
  ACCOUNT_DATABASE_URL: 'https://lovelysiren-test-default-rtdb.firebaseio.com',
  ACCOUNT_DATABASE_INSTANCE_ID: 'lovelysiren-test-default-rtdb',
  ACCOUNT_API_SERVICE_ACCOUNT: 'lovelysiren-account-api@lovelysiren-test.iam.gserviceaccount.com',
  ACCOUNT_AUTH_GUARD_SERVICE_ACCOUNT: 'lovelysiren-auth-guard@lovelysiren-test.iam.gserviceaccount.com'
};

test('company deployment requires an explicit non-RTA project and matching runtime project', () => {
  assert.deepEqual(resolveDeploymentConfig(good), {
    local: false, projectId: 'lovelysiren-test', databaseURL: good.ACCOUNT_DATABASE_URL,
    databaseInstanceId: good.ACCOUNT_DATABASE_INSTANCE_ID,
    apiServiceAccount: good.ACCOUNT_API_SERVICE_ACCOUNT,
    guardServiceAccount: good.ACCOUNT_AUTH_GUARD_SERVICE_ACCOUNT
  });
  for (const env of [
    {...good, LOVELYSIREN_FIREBASE_PROJECT_ID: undefined},
    {...good, LOVELYSIREN_FIREBASE_PROJECT_ID: 'road-trip-arcade', GCLOUD_PROJECT: 'road-trip-arcade'},
    {...good, GCLOUD_PROJECT: 'another-company-project'},
    {...good, FIREBASE_DATABASE_EMULATOR_HOST: '127.0.0.1:19000'}
  ]) assert.throws(() => resolveDeploymentConfig(env));
});

test('company database endpoint and instance reject RTA and mismatched default database bindings', () => {
  for (const env of [
    {...good, ACCOUNT_DATABASE_URL: 'https://road-trip-arcade-default-rtdb.firebaseio.com'},
    {...good, ACCOUNT_DATABASE_URL: 'http://lovelysiren-test-default-rtdb.firebaseio.com'},
    {...good, ACCOUNT_DATABASE_URL: 'https://lovelysiren-test-default-rtdb.firebaseio.com/path'},
    {...good, ACCOUNT_DATABASE_URL: 'https://different-instance.firebaseio.com'},
    {...good, ACCOUNT_DATABASE_INSTANCE_ID: 'road-trip-arcade-default-rtdb'},
    {...good, ACCOUNT_DATABASE_URL: 'https://other-default-rtdb.firebaseio.com'}
  ]) assert.throws(() => resolveDeploymentConfig(env));
});

test('runtime identities must be scoped to the dedicated company project', () => {
  assert.throws(() => resolveDeploymentConfig({...good, ACCOUNT_API_SERVICE_ACCOUNT: 'api@road-trip-arcade.iam.gserviceaccount.com'}));
  assert.throws(() => resolveDeploymentConfig({...good, ACCOUNT_AUTH_GUARD_SERVICE_ACCOUNT: undefined}));
  assert.throws(() => resolveDeploymentConfig({...good, ACCOUNT_API_SERVICE_ACCOUNT: 'api@another-company.iam.gserviceaccount.com'}));
});

test('emulator uses only the fixed local demo project and loopback database without cloud identities', () => {
  assert.deepEqual(resolveDeploymentConfig({FUNCTIONS_EMULATOR: 'true', GCLOUD_PROJECT: 'demo-road-trip-arcade'}), {
    local: true, projectId: 'demo-road-trip-arcade',
    databaseURL: 'https://demo-road-trip-arcade-default-rtdb.firebaseio.com',
    databaseInstanceId: 'demo-road-trip-arcade-default-rtdb',
    apiServiceAccount: undefined, guardServiceAccount: undefined
  });
  assert.throws(() => resolveDeploymentConfig({FUNCTIONS_EMULATOR: 'true', GCLOUD_PROJECT: 'road-trip-arcade'}));
});
