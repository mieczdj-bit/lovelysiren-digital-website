// Build the Pass 019 local review artifact from current source and the Pass 018
// static allowlist. No Firebase resources are created or changed.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const baseBuilder = require('./prepare-account-activation-018.cjs');

function hashFile(file) {
  return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
}

function collectHashes(directory, prefix = '') {
  const hashes = {};
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    if (entry.name.startsWith('.env') || entry.name === 'node_modules' || entry.name === '.git') continue;
    const relative = path.posix.join(prefix, entry.name);
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) Object.assign(hashes, collectHashes(full, relative));
    else if (!entry.name.endsWith('.log')) hashes[relative] = hashFile(full);
  }
  return hashes;
}

function build() {
  const folder = baseBuilder.build();
  if (!folder.startsWith(path.resolve(__dirname, '..', 'work') + path.sep)) throw new Error('Review package escaped ignored work directory');
  const previousConfig = JSON.parse(fs.readFileSync(path.join(folder, 'firebase.account-018.json'), 'utf8'));
  const config = {
    ...previousConfig,
    functions: previousConfig.functions.map(entry => ({ ...entry, codebase: 'lovelysiren-account-security-019' }))
  };
  const configFile = path.join(folder, 'firebase.account-019.json');
  fs.writeFileSync(configFile, JSON.stringify(config, null, 2) + '\n');

  const sourceIndex = fs.readFileSync(path.join(folder, 'functions-account', 'src', 'index.js'), 'utf8');
  const exports = [...sourceIndex.matchAll(/export const (\w+)\s*=/g)].map(match => match[1]);
  for (const match of sourceIndex.matchAll(/export \{([^}]+)\} from ['"]\.\/auth-blocking\.js['"]/g)) {
    exports.push(...match[1].split(',').map(name => name.trim()).filter(Boolean));
  }
  const manifest = {
    status: 'REVIEW ONLY — NOT DEPLOYABLE UNTIL RESOURCE BINDING, LIVE PLATFORM VALIDATION AND SEPARATE APPROVAL',
    pass: 'LSD-ACCOUNT-019',
    branch: 'lsd-account-final-security-019',
    sourceCommit: 'db166ee9c2e6f4023490a56ee51e9b04a0a8d9ef',
    configuration: 'firebase.account-019.json',
    functions: {
      codebase: 'lovelysiren-account-security-019',
      node: JSON.parse(fs.readFileSync(path.join(folder, 'functions-account', 'package.json'), 'utf8')).engines.node,
      exports: [...new Set(exports)].sort(),
      beforeCreateAndBeforeSignInRequiredBeforeEmailPassword: true,
      apiEnvironmentGate: 'ACCOUNT_TEST_API_ENABLED=false',
      minInstances: 0,
      maxInstances: 1,
      proposedApiIdentity: 'lovelysiren-accounts-staging@road-trip-arcade.iam.gserviceaccount.com',
      proposedGuardIdentity: 'lovelysiren-auth-guard@road-trip-arcade.iam.gserviceaccount.com'
    },
    hosting: { siteId: null, channel: 'lovelysiren-account-test', expires: '7 days', noindex: true },
    database: { instanceId: null, isolated: true, rtaDefaultDatabaseTarget: false, rulesSha256: hashFile(path.join(folder, 'account-database-staging.review.rules.json')) },
    activation: { emailPasswordEnabled: false, googleEnrollmentEnabled: false, publicRegistrationEnabled: false, billingChanges: false, cloudWrites: false },
    iam: { authPermissions: ['firebaseauth.users.create', 'firebaseauth.users.get'], databaseRoles: [], unresolvedSharedProjectRisk: true },
    sourceFilesSha256: collectHashes(path.join(folder, 'functions-account'))
  };
  fs.writeFileSync(path.join(folder, 'account-activation-019-manifest.review.json'), JSON.stringify(manifest, null, 2) + '\n');
  console.log(JSON.stringify({ artifact: folder, config: 'firebase.account-019.json', functions: manifest.functions.exports, hosting: 'unbound account-staging', database: 'unbound account-staging', activation: 'off', cloudChanges: false }));
  return folder;
}

module.exports = { build };
if (require.main === module) build();
