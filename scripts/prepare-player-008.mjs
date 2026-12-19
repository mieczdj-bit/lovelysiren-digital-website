import {readFileSync,writeFileSync,realpathSync} from 'node:fs';
import {resolve,relative,isAbsolute,sep} from 'node:path';
import {GATES,validateRuntimeActivation} from '../functions/src/release-configuration.js';
import {verifyPublishedPolicies} from './preflight-release-003.mjs';

// Generate a private review file only. This command never deploys or writes cloud data.
if(process.versions.node.split('.')[0]!=='22')throw Error('Node 22 required');
const [input,output]=process.argv.slice(2);
if(!input||!output)throw Error('Supply private reviewed config and new private output path');
const root=realpathSync('.'),inside=p=>{const r=relative(root,p);return !r||(!r.startsWith('..'+sep)&&r!=='..'&&!isAbsolute(r));};
if(inside(realpathSync(input)))throw Error('Input must be outside Git');
const out=resolve(output),parent=realpathSync(resolve(out,'..'));
if(inside(parent))throw Error('Output must be outside Git');
const c=JSON.parse(readFileSync(input,'utf8'));
const allowed=['BASIC_IDENTITY_ENABLED','COMPANY_IDENTITY_ENABLED','COMPANY_LIFECYCLE_ENABLED',
 'COMPANY_FEATURES_ENABLED','COMPANY_LINKS_ENABLED','PURCHASE_LINKS_ENABLED','COMPANY_PORTAL_ENABLED'];
const gates=c.activationAuthorization?.gates;
if(!Array.isArray(gates)||!gates.length||new Set(gates).size!==gates.length||gates.some(g=>!allowed.includes(g)))
 throw Error('Only explicitly approved player gates may be prepared');
const trusted=gates.some(g=>['COMPANY_FEATURES_ENABLED','COMPANY_LINKS_ENABLED','PURCHASE_LINKS_ENABLED'].includes(g));
const audience='https://us-central1-lovelysirendigital-4efeb.cloudfunctions.net/lovelysirenCompanyIdentityApi';
if(trusted&&(c.serviceAudience!==audience||!Array.isArray(c.serviceCallers)||
 c.serviceCallers.length!==1||c.serviceCallers[0]?.product!=='rta'))
 throw Error('Reviewed RTA caller and exact company function audience required');
const env={LOVELYSIREN_FIREBASE_PROJECT_ID:c.projectId,
 ACCOUNT_API_SERVICE_ACCOUNT:c.serviceAccounts?.api,ACCOUNT_AUTH_GUARD_SERVICE_ACCOUNT:c.serviceAccounts?.authGuard,
 COMPANY_ADMIN_SERVICE_ACCOUNT:c.serviceAccounts?.admin,COMPANY_PUBLIC_SERVICE_ACCOUNT:c.serviceAccounts?.publicRead,
 COMPANY_ADMIN_ORIGIN:c.adminOrigin,BASIC_IDENTITY_ORIGINS:JSON.stringify(c.customerOrigins),
 COMPANY_PUBLIC_ORIGINS:JSON.stringify(c.publicOrigins),IDENTITY_SERVICE_CALLERS:JSON.stringify(c.serviceCallers),
 ...(c.serviceAudience?{IDENTITY_SERVICE_AUDIENCE:c.serviceAudience}:{}),
 COMPANY_RELEASE_CONFIG:JSON.stringify(c),...Object.fromEntries(GATES.map(k=>[k,gates.includes(k)?'true':'false']))};
const errors=[...validateRuntimeActivation(env),...verifyPublishedPolicies(c.policies)];
if(errors.length)throw Error(errors.join('; '));
if(Object.values(env).some(v=>typeof v!=='string'||/[\r\n']/.test(v)))throw Error('Unsafe environment value');
writeFileSync(out,Object.entries(env).map(([k,v])=>k+"='"+v+"'").join('\n')+'\n',{flag:'wx',mode:0o600});
console.log('Private player configuration prepared for review. No deployment or cloud writes performed.');
