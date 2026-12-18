import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs';
import {resolve} from 'node:path';
import {GATES} from '../functions/src/release-configuration.js';
import {verifyPublishedPolicies} from './preflight-release-003.mjs';

// Local preparation only. Supply the registered Firebase web SDK configuration
// obtained from the company project. No credentials or activation flags are read.
if(process.versions.node.split('.')[0]!=='22')throw Error('Node 22 required');
const file=process.argv[2];if(!file)throw Error('Supply the company web SDK configuration JSON path');
const f=JSON.parse(readFileSync(file,'utf8')),projectId='lovelysirendigital-4efeb';
if(f.projectId!==projectId||f.authDomain!==projectId+'.firebaseapp.com'||
 !['apiKey','appId'].every(k=>typeof f[k]==='string'&&f[k].length>8&&!/replace|example/i.test(f[k])))
 throw Error('Verified company web configuration required');
const registry=JSON.parse(readFileSync('legal/policy-versions.json','utf8'));
const doc=(r,kind)=>({status:'published',kind,version:r.documentId,effectiveDate:r.effectiveDate,sha256:r.contentSha256,url:r.publishedUrl||r.url});
const terms=doc(registry.websiteTerms,'website-terms'),privacy=doc(registry.publishedVersions.find(r=>r.documentId.startsWith('website-privacy-')&&r.status==='published-current'),'website-privacy');
const policies={approved:true,minimumAge:18,termsVersion:terms.version,privacyVersion:privacy.version,documents:{terms,privacy}};
const errors=verifyPublishedPolicies(policies);if(errors.length)throw Error(errors.join('; '));
const config={projectId,region:'us-central1',runtime:'nodejs22',database:'(default)',minInstances:0,maxInstances:1,
 firebasePublic:f,policies,customerOrigins:['https://lovelysiren-account.web.app','https://account.lovelysirendigital.com'],
 adminOrigin:'https://lovelysiren-admin.web.app',publicOrigins:['https://lovelysirendigital.com']};
mkdirSync(resolve('work/release-007'),{recursive:true});
writeFileSync('work/release-007/portal-config.json',JSON.stringify(config,null,2));
const out='work/company-024/functions';if(!existsSync(out+'/src/company-entry.js'))throw Error('Build company package first');
const env={LOVELYSIREN_FIREBASE_PROJECT_ID:projectId,
 ACCOUNT_API_SERVICE_ACCOUNT:'lsd-company-api@'+projectId+'.iam.gserviceaccount.com',
 ACCOUNT_AUTH_GUARD_SERVICE_ACCOUNT:'lsd-auth-guard@'+projectId+'.iam.gserviceaccount.com',
 COMPANY_ADMIN_SERVICE_ACCOUNT:'lsd-admin-api@'+projectId+'.iam.gserviceaccount.com',
 COMPANY_PUBLIC_SERVICE_ACCOUNT:'lsd-public-read@'+projectId+'.iam.gserviceaccount.com',
 ...Object.fromEntries(GATES.map(k=>[k,'false']))};
writeFileSync(out+'/.env.'+projectId,Object.entries(env).map(([k,v])=>k+'='+v).join('\n')+'\n');
console.log('Prepared gated local configuration. No cloud changes performed.');
