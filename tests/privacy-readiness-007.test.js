import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const require = createRequire(import.meta.url);
const read = file => readFileSync(path.join(root, file), 'utf8').replace(/\r\n/g, '\n');
const json = file => JSON.parse(read(file));
const sha = value => createHash('sha256').update(value).digest('hex');
const { safePublicPath, build } = require('../scripts/prepare-staging-007.cjs');
const baseline = 'db166ee9c2e6f4023490a56ee51e9b04a0a8d9ef';

test('current Website Privacy v1.2 source, live HTML and publication registry match', () => {
  const meta = json('legal/policy-versions.json');
  const record = meta.websitePrivacy;
  const source = read(record.source);
  const html = read('privacy.html');
  assert.equal(record.documentId, 'website-privacy-v1.2');
  assert.equal(record.version, '1.2');
  assert.equal(record.status, 'published');
  assert.equal(record.publicationApproved, true);
  assert.equal(record.effectiveDate, '2026-12-10');
  assert.equal(sha(source), record.contentSha256);
  assert.equal(html.includes('privacy-v1.2'), true);
  assert.equal(html.includes('December 10, 2026'), true);
  for (const phrase of ['Virginia sole proprietorship', 'privacy@lovelysirendigital.com', 'support@lovelysirendigital.com', '18 or older', 'email/password', 'Google', 'permanent LovelySiren ID', 'GitHub Pages', 'Firebase Realtime Database', 'children', 'guest identity']) assert.ok(source.toLowerCase().includes(phrase.toLowerCase()), phrase);
  assert.ok(!source.includes('lovelysirenstudios@gmail.com'), 'active website policy uses the configured company contacts');
  assert.ok(!/approval draft|NOT PUBLISHED OR EFFECTIVE|Executive Producer/i.test(html));
  for (const heading of source.matchAll(/^## (.+)$/gm)) assert.ok(html.includes(heading[1].replace(/&/g, '&amp;')), heading[1]);
});

function updateAccountNavigation(expected) {
  return expected.replace(/<div class="dropdown-list account-list"><a href="(?:\.\.\/)?account\/index\.html">Account Management<\/a><p(?: class="account-unavailable-note")?>Sign-in and registration are unavailable while account services are being prepared\.<\/p><\/div>/g,
    '<div class="dropdown-list account-list"><a href="https://lovelysiren-account.web.app/account/sign-in.html">Sign In</a><a href="https://lovelysiren-account.web.app/account/">Account Management</a><p>New accounts require an approved invitation.</p></div>')
    .replace(/<a href="(?:\.\.\/)?account\/index\.html">Account Management<\/a>/g, '<a href="https://lovelysiren-account.web.app/account/">Account Management</a>');
}
test('published pages preserve approved legal content and RTA integration baselines', () => {
  for (const file of ['privacy.html', 'terms.html', 'games/road-trip-arcade-privacy.html', 'delete-account.html', 'CNAME', 'company.html', 'support.html', 'functions/src/identity-service-auth.js', 'functions/src/identity.js', 'functions/src/lifecycle.js']) {
    let expected = execFileSync('git', ['show', `${baseline}:${file}`], { cwd: root, encoding: 'utf8' }).replace(/\r\n/g, '\n');
    // The approved developer contact correction followed the historical baseline.
    if (file === 'company.html') expected = expected.replaceAll('developers@lovelysirendigital.com', 'developer@lovelysirendigital.com');
    if (file.endsWith('.html')) expected = updateAccountNavigation(expected);
    if (file === 'support.html') expected = expected.replace('      <a href="support.html">Support</a>', '      <a href="support.html">Support</a>\n      <a href="https://lovelysiren-account.web.app/account/">Account Management</a>');
    if (file === 'delete-account.html') expected = expected.replace('</article></main>', '</article><aside class="legal-version-note"><h2>Company account settings</h2><p>For an eligible company account, sign in and open <a href="https://lovelysiren-account.web.app/account/settings.html">Account Settings</a> to check whether self-service deletion is available. For help or if you cannot sign in, contact <a href="mailto:privacy@lovelysirendigital.com">privacy@lovelysirendigital.com</a>.</p></aside></main>');
    assert.equal(read(file), expected, file);
  }
  assert.equal(read('index.html'), updateAccountNavigation(execFileSync('git', ['show', 'f057c65d4e1baaf33475e987d043857d41b1f265:index.html'], { cwd: root, encoding: 'utf8' }).replace(/\r\n/g, '\n')));
  assert.equal(existsSync(path.join(root, 'games/road-trip-arcade-privacy.html')), true);
  const controls = json('staging/accounts-controls.review.json');
  for (const key of ['serviceEnabled', 'registrationEnabled', 'googleEnrollmentEnabled', 'googleLinkingEnabled']) assert.equal(controls[key], false, key);
  assert.equal(controls.policy.termsVersion, json('legal/policy-versions.json').websiteTerms.documentId);
  assert.equal(controls.policy.privacyVersion, json('legal/policy-versions.json').websitePrivacy.documentId);
  const account = read('account/config.js');
  assert.ok(account.includes('registrationEnabled: false'));
  assert.ok(account.includes('googleEnabled: false'));
});

test('older Pass 007 policy transition draft points to current publications but keeps activation unauthorized', () => {
  const plan = json('staging/account-007-policy-transition.review.json');
  const meta = json('legal/policy-versions.json');
  const controls = json('staging/accounts-controls.review.json');
  assert.equal(plan.publicationAuthorized, false);
  assert.equal(plan.activationAuthorized, false);
  assert.equal(plan.publishedTerms.version, meta.websiteTerms.documentId);
  assert.equal(plan.publishedTerms.effectiveDate, meta.websiteTerms.effectiveDate);
  assert.equal(plan.publishedTerms.sha256, meta.websiteTerms.contentSha256);
  assert.equal(plan.privacyAfterApprovedPublication.version, meta.websitePrivacy.documentId);
  assert.equal(plan.privacyAfterApprovedPublication.status, 'published');
  assert.equal(plan.privacyAfterApprovedPublication.effectiveDate, meta.websitePrivacy.effectiveDate);
  assert.equal(plan.privacyAfterApprovedPublication.sha256, meta.websitePrivacy.contentSha256);
  assert.equal(plan.currentControls.serviceEnabled, false);
  assert.equal(plan.currentControls.registrationEnabled, false);
  assert.equal(controls.policy.approved, false);
  assert.equal(plan.draftHashMustNotAuthorizeConsent, true);
});

test('static staging bundle excludes private files and packages only the account API with an unbound company identity', () => {
  for (const bad of ['../secret', '.git/config', 'work/backup.json', 'audit/report.md', 'drafts/privacy.html', 'functions/src/index.js', 'node_modules/x.js', 'tests/fixture.js', 'scripts/x.js', 'legal/policy-versions.json', 'account/.env', 'x\\..\\secret']) assert.equal(safePublicPath(bad), false, bad);
  const dest = build();
  const manifest = JSON.parse(readFileSync(path.join(dest, 'manifest.json')));
  const spec = json('staging/account-007-static-allowlist.json');
  assert.deepEqual(manifest.publicFiles.map(file => file.file), [...spec.files, ...spec.aliases.map(alias => alias.file)]);
  const actual = [];
  function walk(folder, prefix = '') { for (const entry of readdirSync(folder, { withFileTypes: true })) { const relative = prefix + entry.name; if (entry.isDirectory()) walk(path.join(folder, entry.name), relative + '/'); else actual.push(relative); } }
  walk(path.join(dest, 'public'));
  assert.deepEqual(actual.sort(), [...spec.files, ...spec.aliases.map(alias => alias.file)].sort());
  for (const entry of manifest.publicFiles) assert.equal(sha(readFileSync(path.join(dest, 'public', entry.file))), entry.sha256);
  const code = readFileSync(path.join(dest, 'functions-account/src/index.js'), 'utf8');
  assert.deepEqual([...code.matchAll(/export const (\w+)/g)].map(match => match[1]), ['lovelysirenAccountsApi']);
  assert.ok(!code.includes('lovelysirenBeforeUserCreated'));
  assert.ok(code.includes('serviceAccount:apiServiceAccount'));
  for (const file of ['auth-blocking-policy.js', 'lifecycle.js', 'deployment-config.js']) assert.ok(existsSync(path.join(dest, 'functions-account/src', file)));
});

test('static review bundle contains complete current-page navigation and its account controls remain off', () => {
  const dest = build();
  const spec = json('staging/account-007-static-allowlist.json');
  const files = spec.files, set = new Set([...files, ...spec.aliases.map(alias => alias.file)]);
  for (const file of files.filter(name => name.endsWith('.html'))) {
    const html = read(file);
    const page = new URL('https://preview.example/' + file);
    const baseHref = html.match(/<base href="([^"]+)"/);
    const resolutionBase = baseHref ? new URL(baseHref[1], page) : page;
    for (const match of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
      const href = match[1];
      if (/^(https?:|mailto:|tel:|data:|#)/.test(href)) continue;
      const url = new URL(href, resolutionBase);
      let target = decodeURIComponent(url.pathname.slice(1));
      if (!target || target.endsWith('/')) target += 'index.html';
      assert.ok(set.has(target), `${file}: ${href} -> ${target}`);
    }
  }
  for (const link of ['studio.html', 'company.html', 'games/road-trip-arcade-privacy.html', 'privacy.html', 'terms.html', 'styles.css', 'legal.css']) assert.ok(set.has(link), link);
  const controls = json('staging/accounts-controls.review.json');
  for (const key of ['serviceEnabled', 'registrationEnabled', 'googleEnrollmentEnabled', 'googleLinkingEnabled']) assert.equal(controls[key], false, key);
  const account = readFileSync(path.join(dest, 'public/account/config.js'), 'utf8');
  assert.ok(account.includes('registrationEnabled: false'));
  assert.ok(account.includes('googleEnabled: false'));
});

test('runtime contract targets Node 22 and module discovery includes the prepared auth guard exports', () => {
  assert.equal(json('functions/package.json').engines.node, '22');
  const code = "const m=await import('./functions/src/index.js');const expected='lovelysirenAccountsApi,lovelysirenBasicIdentityApi,lovelysirenBeforeUserCreated,lovelysirenBeforeUserSignedIn,lovelysirenIdentityApi';if(Object.keys(m).sort().join(',')!==expected)throw Error('Unexpected exports: '+Object.keys(m).sort().join(','));console.log('Account functions and blocking guards load on '+process.version);";
  const result = execFileSync(process.execPath, ['--input-type=module', '-e', code], { cwd: root, encoding: 'utf8', env: { ...process.env, GCLOUD_PROJECT: 'demo-road-trip-arcade', GOOGLE_CLOUD_PROJECT: 'demo-road-trip-arcade', FUNCTIONS_EMULATOR: 'true', FIREBASE_AUTH_EMULATOR_HOST: '127.0.0.1:19099', FIREBASE_DATABASE_EMULATOR_HOST: '127.0.0.1:19000', ACCOUNT_TEST_API_ENABLED: 'false', IDENTITY_RESOLVER_ENABLED: 'false', IDENTITY_SERVICE_CALLERS: '[]' } });
  assert.ok(result.includes('Account functions and blocking guards load on '+process.version));
});
