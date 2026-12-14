import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdirSync, cpSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { eligibleAdult, publishedPolicies, validatePreparation } from '../functions/src/accounts.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const require = createRequire(import.meta.url);
const read = file => readFileSync(path.join(root, file), 'utf8').replace(/\r\n/g, '\n');
const json = file => JSON.parse(read(file));
const sha = value => createHash('sha256').update(value).digest('hex');
const now = Date.parse('2026-12-14T12:00:00Z');

const fixturePolicy = () => ({
  approved: true,
  minimumAge: 18,
  termsVersion: 'website-terms-v1.1',
  privacyVersion: 'website-privacy-v1.2',
  documents: {
    terms: { kind: 'website-terms', status: 'published', version: 'website-terms-v1.1', effectiveDate: '2026-12-10', sha256: 'a'.repeat(64), url: 'https://lovelysirendigital.com/terms.html' },
    privacy: { kind: 'website-privacy', status: 'published', version: 'website-privacy-v1.2', effectiveDate: '2026-12-10', sha256: 'b'.repeat(64), url: 'https://lovelysirendigital.com/privacy.html' }
  }
});

test('trusted age screen handles exact birthday, leap dates, minors and neutral historical dates', () => {
  assert.equal(eligibleAdult('2008-12-14', now), true);
  assert.equal(eligibleAdult('2008-12-15', now), false);
  assert.equal(eligibleAdult('2020-02-29', now), false);
  assert.equal(eligibleAdult('1899-01-01', now), true);
  for (const dob of ['2020-02-30', '2027-01-01', '0000-01-01', 'not a date']) assert.throws(() => eligibleAdult(dob, now));
});

test('account consent accepts only the current published website documents and rejects stale/game/fixture records', () => {
  assert.deepEqual(Object.keys(publishedPolicies(fixturePolicy(), now, { emulator: false })), ['terms', 'privacy']);
  for (const change of [{ status: 'review' }, { status: 'test-fixture' }, { kind: 'rta-terms' }, { effectiveDate: '2027-01-01' }, { effectiveDate: '2026-02-31' }, { version: 'old' }, { sha256: 'missing' }, { url: 'https://example.com/terms.html' }, { url: 'https://lovelysirendigital.com/games/road-trip-arcade-terms.html' }]) {
    const policy = fixturePolicy();
    Object.assign(policy.documents.terms, change);
    assert.throws(() => publishedPolicies(policy, now, { emulator: false }), { code: 'policy-pending' });
  }
  const missing = fixturePolicy();
  delete missing.documents;
  assert.throws(() => publishedPolicies(missing, now), { code: 'policy-pending' });
});

test('registration rechecks age and records current policy hashes/time without retaining birth date or RTA consent', () => {
  const policy = fixturePolicy();
  const input = { displayName: 'Captain', email: 'test@example.test', birthDate: '2000-01-01', accepted: true, termsVersion: policy.termsVersion, privacyVersion: policy.privacyVersion };
  const result = validatePreparation({ ...input, acceptedAt: 'fake', ageCategory: 'child' }, policy, now);
  assert.equal(result.policyAcceptance.acceptedAt, now);
  assert.equal(result.policyAcceptance.termsSha256, policy.documents.terms.sha256);
  assert.equal('birthDate' in result, false);
  assert.equal('rtaTermsVersion' in result.policyAcceptance, false);
  assert.throws(() => validatePreparation({ ...input, birthDate: '2020-01-01' }, policy, now), { code: 'not-authorized' });
});

test('historical Website and RTA Terms sources retain supplied clauses and approved substitutions', () => {
  for (const kind of ['website', 'rta']) {
    const supplied = read(`legal/sources/${kind}-terms-v1.0-supplied.md`);
    const source = read(`legal/${kind}-terms/v1.0/source.md`);
    const effectiveDate = kind === 'website' ? '2026-10-28' : '[To be assigned upon publication]';
    assert.equal(source, supplied
      .replace('[To be assigned upon publication]', effectiveDate)
      .replace('**LovelySiren Digital**  \nVirginia, United States', '**LovelySiren Digital**  \n5600 Whitmell School Rd  \nDry Fork, VA 24549  \nUnited States'));
    for (const heading of source.matchAll(/^## (.+)$/gm)) assert.ok(read(kind === 'website' ? 'terms.html' : 'drafts/road-trip-arcade-terms-review.html').includes(heading[1].replace(/&/g, '&amp;')), heading[1]);
  }
  assert.ok(read('terms.html').includes('December 10, 2026'), 'the live Website Terms render the current v1.1 date');
  assert.ok(read('drafts/road-trip-arcade-terms-review.html').includes('not yet effective'));
});

test('published Website Terms v1.1 and Privacy v1.2 remain the account policy pins while activation stays closed', () => {
  const meta = json('legal/policy-versions.json');
  assert.equal(meta.websiteTerms.documentId, 'website-terms-v1.1');
  assert.equal(meta.websiteTerms.status, 'published');
  assert.equal(meta.websiteTerms.publicationApproved, true);
  assert.equal(meta.websiteTerms.effectiveDate, '2026-12-10');
  assert.equal(meta.websitePrivacy.documentId, 'website-privacy-v1.2');
  assert.equal(meta.websitePrivacy.status, 'published');
  assert.equal(meta.websitePrivacy.effectiveDate, '2026-12-10');
  assert.ok(meta.publishedVersions.some(record => record.documentId === 'website-terms-v1.1' && record.effectiveDate === '2026-12-10'));
  assert.equal(sha(read(meta.websiteTerms.source)), meta.websiteTerms.contentSha256);
  assert.ok(read('terms.html').includes('website-terms-v1.1'));
  const config = read('account/config.js');
  for (const fragment of ['enabled: false', 'registrationEnabled: false', "registrationMode: 'closed'", 'approved: false', 'website-terms-v1.1', 'website-privacy-v1.2']) assert.ok(config.includes(fragment));
});

test('isolated publication workflow generates the current version and rejects edits after publication', async () => {
  const temp = path.join(root, 'work', `legal-publication-test-${process.pid}-${Date.now()}`);
  mkdirSync(path.join(temp, 'scripts'), { recursive: true });
  mkdirSync(path.join(temp, 'drafts'), { recursive: true });
  cpSync(path.join(root, 'legal'), path.join(temp, 'legal'), { recursive: true });
  for (const file of ['index.html', 'scripts/build-legal-pages.cjs', 'scripts/prepare-website-terms-publication.cjs']) cpSync(path.join(root, file), path.join(temp, file));

  const metadata = json('legal/policy-versions.json');
  const canonical = path.join(temp, metadata.websiteTerms.source);
  const draft = readFileSync(canonical, 'utf8').replace(metadata.websiteTerms.effectiveDate, '[To be assigned upon publication]');
  writeFileSync(canonical, draft);
  Object.assign(metadata.websiteTerms, { status: 'review', publicationApproved: false, effectiveDate: null, contentSha256: sha(draft.replace(/\r\n/g, '\n')) });
  for (const key of ['websitePrivacy', 'rtaPrivacy']) Object.assign(metadata[key], { status: 'review', publicationApproved: false, effectiveDate: null });
  metadata.publishedVersions = [];
  writeFileSync(path.join(temp, 'legal/policy-versions.json'), JSON.stringify(metadata));

  execFileSync(process.execPath, [path.join(temp, 'scripts/prepare-website-terms-publication.cjs'), '--effective-date', '2026-12-11', '--approved-review-sha256', metadata.websiteTerms.contentSha256], { cwd: temp });
  const published = JSON.parse(readFileSync(path.join(temp, 'legal/policy-versions.json'), 'utf8'));
  assert.equal(published.websiteTerms.status, 'published');
  assert.equal(published.publishedVersions[0].effectiveDate, '2026-12-11');
  const html = readFileSync(path.join(temp, 'terms.html'), 'utf8');
  assert.ok(html.includes('<dd>2026-12-11</dd>'));
  assert.ok(!html.includes('not yet effective'));
  writeFileSync(path.join(temp, published.websiteTerms.source), readFileSync(path.join(temp, published.websiteTerms.source), 'utf8') + '\nChanged policy');
  assert.throws(() => execFileSync(process.execPath, [path.join(temp, 'scripts/build-legal-pages.cjs')], { cwd: temp, stdio: 'pipe' }));
});
