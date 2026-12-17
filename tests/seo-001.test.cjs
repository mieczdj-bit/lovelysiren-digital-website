const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const origin = 'https://lovelysirendigital.com';

test('homepage and support declare their primary canonicals', () => {
  assert.match(read('index.html'), /rel="canonical" href="https:\/\/lovelysirendigital\.com\/"/);
  assert.match(read('support.html'), /rel="canonical" href="https:\/\/lovelysirendigital\.com\/support\.html"/);
  assert.match(read('support.html'), /mailto:support@lovelysirendigital\.com/);
  assert.doesNotMatch(read('support.html'), /noindex/i);
});

test('sitemap contains only existing public pages on the primary host', () => {
  const xml = read('sitemap.xml');
  const urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
  assert.ok(urls.length > 0);
  assert.equal(new Set(urls).size, urls.length);
  assert.ok(urls.includes(origin + '/support.html'));
  for (const url of urls) {
    const parsed = new URL(url);
    assert.equal(parsed.origin, origin);
    assert.doesNotMatch(parsed.pathname, /^\/(account|admin|legal|work|drafts|staging)\//);
    const file = parsed.pathname === '/' ? 'index.html' : parsed.pathname.slice(1);
    assert.ok(fs.existsSync(path.join(root, file)), file);
    assert.doesNotMatch(read(file), /name="robots"[^>]*noindex/i, file);
  }
});

test('private and archived pages remain excluded', () => {
  for (const file of ['account/index.html', 'account/sign-in.html', 'legal/archive/privacy-2026-10-05.html']) {
    assert.match(read(file), /name="robots"[^>]*noindex/i, file);
  }
  assert.match(read('robots.txt'), /Sitemap: https:\/\/lovelysirendigital\.com\/sitemap\.xml/);
  assert.match(read('robots.txt'), /Disallow: \/admin\//);
});
