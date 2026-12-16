import {readFileSync,existsSync,readdirSync} from 'node:fs';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
const cfg=JSON.parse(readFileSync(process.argv[2]||'deployment/company-024/config.example.json','utf8'));
assert.equal(cfg.projectId,'lovelysirendigital-4efeb');
assert.equal(cfg.runtime,'nodejs22');assert.equal(cfg.minInstances,0);assert.equal(cfg.maxInstances,1);
assert.equal(cfg.database,'(default)');
const required=['BASIC_IDENTITY_ENABLED','COMPANY_PUBLIC_ENROLLMENT_ENABLED','COMPANY_IDENTITY_ENABLED','COMPANY_LIFECYCLE_ENABLED','COMPANY_FEATURES_ENABLED','COMPANY_LINKS_ENABLED','PURCHASE_LINKS_ENABLED','COMPANY_PORTAL_ENABLED','COMPANY_ADMIN_ENABLED','COMPANY_PUBLIC_READ_ENABLED'];
for(const gate of required)assert.equal(cfg.gates?.[gate],false,'Unsafe gate '+gate);
assert.deepEqual(Object.keys(cfg.gates).sort(),required.sort());
const accounts=Object.values(cfg.serviceAccounts||{});
assert.equal(accounts.length,4);assert.equal(new Set(accounts).size,4);
for(const a of accounts)assert.match(a,/^[a-z][a-z0-9-]{4,28}[a-z0-9]@lovelysirendigital-4efeb\.iam\.gserviceaccount\.com$/,'Replace service accounts');
for(const origin of [cfg.adminOrigin,...cfg.customerOrigins]){
 const u=new URL(origin);assert.equal(u.protocol,'https:');assert.equal(u.origin,origin);
}
assert.ok(cfg.customerOrigins.length>0&&!cfg.customerOrigins.includes(cfg.adminOrigin));
assert.ok(existsSync('work/company-024/functions/source-manifest.json'),'Build package first');
const base='work/company-024/functions',manifest=JSON.parse(readFileSync(base+'/source-manifest.json','utf8'));
assert.deepEqual(readdirSync(base+'/src').sort(),manifest.sort());
for(const name of manifest)assert.ok(!/test|fixture|local|preview/i.test(name),'Unsafe package source');
assert.equal(JSON.parse(readFileSync(base+'/package.json','utf8')).main,'src/company-entry.js');
assert.ok(existsSync(base+'/package-lock.json'));
for(const name of ['api','authGuard','admin','publicRead'])assert.ok(cfg.serviceAccounts[name],'Missing '+name);
console.log('PASS: configuration validation only; no deployment');
