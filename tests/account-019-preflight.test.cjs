const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

test('Pass 019 review generator packages blocking functions, scoped rules and disabled gates without cloud writes', () => {
  const folder = require('../scripts/prepare-account-activation-019.cjs').build();
  const root = path.resolve(__dirname, '..');
  assert.ok(folder.startsWith(path.join(root, 'work') + path.sep));
  const config = JSON.parse(fs.readFileSync(path.join(folder, 'firebase.account-019.json'), 'utf8'));
  const manifest = JSON.parse(fs.readFileSync(path.join(folder, 'account-activation-019-manifest.review.json'), 'utf8'));
  const rules = JSON.parse(fs.readFileSync(path.join(folder, 'account-database-staging.review.rules.json'), 'utf8')).rules;
  const candidate = JSON.parse(fs.readFileSync(path.join(root, 'staging/account-activation-019.review.json'), 'utf8'));
  assert.equal(config.functions[0].codebase, 'lovelysiren-account-security-019');
  assert.ok(manifest.functions.exports.includes('lovelysirenBeforeUserCreated'));
  assert.ok(manifest.functions.exports.includes('lovelysirenBeforeUserSignedIn'));
  assert.equal(manifest.activation.cloudWrites, false);
  assert.equal(manifest.hosting.siteId, null);
  assert.equal(manifest.database.instanceId, null);
  assert.deepEqual(candidate.runtime.candidatePermissions, ['firebaseauth.users.create', 'firebaseauth.users.get']);
  assert.equal(candidate.runtime.unresolved, 'Auth create/get is project-wide across shared RTA and LovelySiren identities; no per-UID isolation established');
  assert.equal(rules.lovelySirenAccountsV1.authAccess.$uid['.read'], "auth != null && auth.uid === 'lovelysiren-auth-guard'");
  assert.equal(rules.lovelySirenAccountsV1.authAccess.$uid['.write'], "auth != null && auth.uid === 'lovelysiren-account-service'");
  assert.equal(JSON.stringify(rules).includes('road-trip-arcade-default-rtdb'), false);
  for (const [relative, expected] of Object.entries(manifest.sourceFilesSha256)) {
    const actual = crypto.createHash('sha256').update(fs.readFileSync(path.join(folder, 'functions-account', relative))).digest('hex');
    assert.equal(actual, expected, relative);
  }
  const envTemplate = fs.readFileSync(path.join(folder, 'functions-account', '.env.road-trip-arcade.example'), 'utf8');
  assert.match(envTemplate, /ACCOUNT_TEST_API_ENABLED=false/);
  assert.equal(fs.existsSync(path.join(folder, 'functions-account', '.env.road-trip-arcade')), false);
});
