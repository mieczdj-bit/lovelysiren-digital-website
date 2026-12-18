import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {GATES,validateRuntimeActivation} from '../functions/src/release-configuration.js';
import {verifyPublishedPolicies} from './preflight-release-003.mjs';

// Generates local, private deployment inputs only. No network or deployment.
if(process.versions.node.split('.')[0]!=='22')throw Error('Node 22 required');
const file=process.argv[2];if(!file)throw Error('Supply private reviewed activation configuration');
const c=JSON.parse(readFileSync(file,'utf8'));
if(!['https://admin.lovelysirendigital.com','https://lovelysiren-admin.web.app'].includes(c.adminOrigin)||
 c.serviceAudience!==null||!Array.isArray(c.serviceCallers)||c.serviceCallers.length!==0||
 c.activationAuthorization?.gates?.length!==1||c.activationAuthorization.gates[0]!=='COMPANY_ADMIN_ENABLED')
 throw Error('Only scoped administrator activation is supported');
const env={LOVELYSIREN_FIREBASE_PROJECT_ID:c.projectId,
 ACCOUNT_API_SERVICE_ACCOUNT:c.serviceAccounts?.api,ACCOUNT_AUTH_GUARD_SERVICE_ACCOUNT:c.serviceAccounts?.authGuard,
 COMPANY_ADMIN_SERVICE_ACCOUNT:c.serviceAccounts?.admin,COMPANY_PUBLIC_SERVICE_ACCOUNT:c.serviceAccounts?.publicRead,
 COMPANY_ADMIN_ORIGIN:c.adminOrigin,BASIC_IDENTITY_ORIGINS:JSON.stringify(c.customerOrigins),
 COMPANY_PUBLIC_ORIGINS:JSON.stringify(c.publicOrigins),IDENTITY_SERVICE_CALLERS:'[]',
 COMPANY_RELEASE_CONFIG:JSON.stringify(c),...Object.fromEntries(GATES.map(k=>[k,k==='COMPANY_ADMIN_ENABLED'?'true':'false']))};
const errors=[...validateRuntimeActivation(env),...verifyPublishedPolicies(c.policies)];
if(errors.length)throw Error(errors.join('; '));
if(Object.values(env).some(v=>typeof v!=='string'||/[\r\n']/.test(v)))throw Error('Unsafe environment value');
mkdirSync('work/release-007/admin-activation',{recursive:true});
writeFileSync('work/release-007/admin-activation/runtime.env',Object.entries(env).map(([k,v])=>k+"='"+v+"'").join('\n')+'\n');
console.log('Private admin-only environment prepared. Review before deploying; no cloud changes made.');
