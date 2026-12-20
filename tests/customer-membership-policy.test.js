import test from 'node:test';import assert from 'node:assert/strict';
import {pages} from '../staging/customer-009c/pages.mjs';
test('membership acceptance links to the published policies without losing the form',()=>{
 const upgrade=pages['settings.html'].match(/<form id="upgrade"[\s\S]*?<\/form>/)?.[0];
 assert.ok(upgrade);assert.match(upgrade,/aria-describedby="membership-policy-links"/);
 for(const page of ['terms','privacy'])assert.ok(upgrade.includes(`href="https://lovelysirendigital.com/${page}.html" target="_blank" rel="noopener noreferrer"`));
});
