import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {verifyPublishedPolicies} from '../scripts/preflight-release-003.mjs';

test('controlled hosting targets only the isolated company sites',()=>{
 const read=f=>JSON.parse(readFileSync(new URL('../'+f,import.meta.url),'utf8'));
 const sites=read('firebase.release-007.hosting.json').hosting;
 assert.deepEqual(sites.map(s=>s.site),['lovelysiren-account','lovelysiren-admin']);
 for(const site of sites)assert.ok(site.headers.some(h=>h.headers.some(v=>v.key==='X-Robots-Tag'&&v.value.includes('noindex'))));
 const config=read('firebase.release-007.functions.json');
 assert.equal(config.functions[0].source,'work/company-024/functions');
 assert.equal(config.firestore.rules,'deployment/company-024/firestore.rules');
});
test('portal policy records match approved source hashes',()=>{
 const registry=JSON.parse(readFileSync(new URL('../legal/policy-versions.json',import.meta.url),'utf8'));
 const doc=(r,kind)=>({version:r.documentId,kind,sha256:r.contentSha256,effectiveDate:r.effectiveDate,url:r.publishedUrl||r.url});
 const terms=doc(registry.websiteTerms,'website-terms');
 const privacy=doc(registry.publishedVersions.find(r=>r.documentId.startsWith('website-privacy-')&&r.status==='published-current'),'website-privacy');
 const p={documents:{terms,privacy}};
 assert.deepEqual(verifyPublishedPolicies(p),[]);
 assert.ok(verifyPublishedPolicies({documents:{terms:{...terms,sha256:'0'.repeat(64)},privacy}}).length);
});
