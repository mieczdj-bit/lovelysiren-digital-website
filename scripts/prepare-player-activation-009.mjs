import {readFileSync,writeFileSync,realpathSync} from 'node:fs';
import {resolve,relative,isAbsolute,sep} from 'node:path';
import {GATES,validateRuntimeActivation} from '../functions/src/release-configuration.js';
import {verifyPublishedPolicies} from './preflight-release-003.mjs';

// Generate only a private player-identity environment after final approval.
if(process.versions.node.split('.')[0]!=='22')throw Error('Node 22 required');
const [file,output,...flags]=process.argv.slice(2);
if(!file||!output||flags.length>1||flags.some(f=>f!=='--preserve-admin'))throw Error('Supply private configuration and new private output path');
const root=realpathSync('.'),inside=p=>{const r=relative(root,p);return !r||(!r.startsWith('..'+sep)&&r!=='..'&&!isAbsolute(r));};
const out=resolve(output);
if(inside(realpathSync(file))||inside(realpathSync(resolve(out,'..'))))throw Error('Private files must remain outside Git');
const c=JSON.parse(readFileSync(file,'utf8'));
const required=['BASIC_IDENTITY_ENABLED','COMPANY_IDENTITY_ENABLED','COMPANY_LIFECYCLE_ENABLED'];
// Only a fresh approval covering the combined gates can preserve active admin access.
if(flags.includes('--preserve-admin'))required.push('COMPANY_ADMIN_ENABLED');
const gates=c.activationAuthorization?.gates;
if(!Array.isArray(gates)||gates.length!==required.length||required.some(g=>!gates.includes(g))||
 c.serviceAudience!==null||!Array.isArray(c.serviceCallers)||c.serviceCallers.length!==0)
 throw Error('Only the reviewed player identity scope without RTA callers is supported');
const env={LOVELYSIREN_FIREBASE_PROJECT_ID:c.projectId,
 ACCOUNT_API_SERVICE_ACCOUNT:c.serviceAccounts?.api,ACCOUNT_AUTH_GUARD_SERVICE_ACCOUNT:c.serviceAccounts?.authGuard,
 COMPANY_ADMIN_SERVICE_ACCOUNT:c.serviceAccounts?.admin,COMPANY_PUBLIC_SERVICE_ACCOUNT:c.serviceAccounts?.publicRead,
 COMPANY_ADMIN_ORIGIN:c.adminOrigin,BASIC_IDENTITY_ORIGINS:JSON.stringify(c.customerOrigins),
 COMPANY_PUBLIC_ORIGINS:JSON.stringify(c.publicOrigins),IDENTITY_SERVICE_CALLERS:'[]',COMPANY_RELEASE_CONFIG:JSON.stringify(c),
 ...Object.fromEntries(GATES.map(k=>[k,required.includes(k)?'true':'false']))};
const errors=[...validateRuntimeActivation(env),...verifyPublishedPolicies(c.policies)];
if(errors.length)throw Error(errors.join('; '));
if(Object.values(env).some(v=>typeof v!=='string'||/[\r\n']/.test(v)))throw Error('Unsafe environment value');
writeFileSync(out,Object.entries(env).map(([k,v])=>k+"='"+v+"'").join('\n')+'\n',{flag:'wx',mode:0o600});
console.log('Private player identity environment prepared. No cloud writes performed.');
