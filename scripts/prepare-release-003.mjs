import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {validateReleaseConfig,GATES} from '../functions/src/release-configuration.js';
if(process.versions.node.split('.')[0]!=='22')throw Error('Node 22 required');
const file=process.argv[2];if(!file)throw Error('Supply a reviewed private configuration path');
const c=JSON.parse(readFileSync(file,'utf8')),errors=validateReleaseConfig(c);
if(errors.length)throw Error(errors.join('; '));
// Write review artifacts only. No CLI, network calls, credentials or activation.
const out=resolve('work/release-003');mkdirSync(out,{recursive:true});
// Firebase resolves source paths relative to its config. The combined config
// is written at the project root so all sources stay inside the project.
const env={LOVELYSIREN_FIREBASE_PROJECT_ID:c.projectId,
 ACCOUNT_API_SERVICE_ACCOUNT:c.serviceAccounts.api,ACCOUNT_AUTH_GUARD_SERVICE_ACCOUNT:c.serviceAccounts.authGuard,
 COMPANY_ADMIN_SERVICE_ACCOUNT:c.serviceAccounts.admin,COMPANY_PUBLIC_SERVICE_ACCOUNT:c.serviceAccounts.publicRead,
 COMPANY_ADMIN_ORIGIN:c.adminOrigin,BASIC_IDENTITY_ORIGINS:JSON.stringify(c.customerOrigins),
 COMPANY_PUBLIC_ORIGINS:JSON.stringify(c.publicOrigins),IDENTITY_SERVICE_AUDIENCE:c.serviceAudience,
 IDENTITY_SERVICE_CALLERS:JSON.stringify(c.serviceCallers),
 ...Object.fromEntries(GATES.map(k=>[k,'false']))};
// Single-quoted dotenv values preserve the JSON quotes in arrays.
if(Object.values(env).some(v=>typeof v!=='string'||/[\r\n']/.test(v)))throw Error('Unsafe environment value');
writeFileSync(resolve(out,'runtime.env.review'),Object.entries(env).map(([k,v])=>k+"='"+v+"'").join('\n')+'\n');
writeFileSync(resolve(out,'controls.disabled.review.json'),JSON.stringify({
 'accountControls/basicIdentity':{enabled:false,mode:'disabled',policy:c.policies,enrollmentApproved:false,agePrivacyApproved:false},
 'accountControls/features':{enabled:false,mode:'disabled'},
 'accountControls/productLinks':{enabled:false,mode:'disabled',products:[]},
 'accountControls/purchaseLinks':{enabled:false,mode:'disabled',products:{}}
},null,2));
const hosting=[
 {target:'company-customer',public:'work/release-003-web/customer',rewrites:[{source:'/api/company/**',function:{functionId:'lovelysirenCompanyIdentityApi',region:c.region}}]},
 {target:'company-admin',public:'work/release-003-web/admin',redirects:[{source:'/',destination:'/admin/',type:302}],headers:[{source:'/admin/**',headers:[{key:'X-Robots-Tag',value:'noindex, nofollow'},{key:'Cache-Control',value:'no-store'}]}],rewrites:[{source:'/admin/api/**',function:{functionId:'lovelysirenCompanyAdminApi',region:c.region}},{source:'/admin/dashboard/**',destination:'/admin/index.html'},{source:'/admin/denied/**',destination:'/admin/index.html'}]}
];
writeFileSync(resolve(out,'hosting.review.json'),JSON.stringify({hosting},null,2));
writeFileSync(resolve('firebase.release-003.review.json'),JSON.stringify({
 functions:[{source:'work/company-024/functions',codebase:'company-024',runtime:c.runtime,ignore:['node_modules','.git','.env*','*.log','source-manifest.json']}],
 firestore:{rules:'deployment/company-024/firestore.rules',indexes:'deployment/release-003/firestore.indexes.json'},hosting
},null,2));
console.log('Prepared local disabled environment and Hosting review templates in work/release-003. No cloud calls.');
