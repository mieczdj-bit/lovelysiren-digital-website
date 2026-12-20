 // Generate only after Executive Producer approval. This script never deploys.
 import {readFileSync,writeFileSync,realpathSync} from 'node:fs';
 import {resolve,relative,isAbsolute,sep} from 'node:path';
 import {GATES,CONTROLLED_PLAYER_GATES,permanentAdminReference,controlledPlayerReference,validateRuntimeActivation} from '../functions/src/release-configuration.js';
 import {verifyPublishedPolicies} from './preflight-release-003.mjs';
 if(process.versions.node.split('.')[0]!=='22')throw Error('Node 22 required');
 const [input,output]=process.argv.slice(2);
 if(!input||!output)throw Error('Private approved input and new output required');
 const root=realpathSync('.'),inside=p=>{const r=relative(root,realpathSync(p));return !r||(!r.startsWith('..'+sep)&&r!=='..'&&!isAbsolute(r));};
 const out=resolve(output);
 if(inside(input)||inside(resolve(out,'..')))throw Error('Private paths must remain outside Git');
 const c=JSON.parse(readFileSync(input,'utf8'));
 if(!permanentAdminReference(c)||!controlledPlayerReference(c)||c.activationAuthorization!==null||
  c.serviceAudience!==null||!Array.isArray(c.serviceCallers)||c.serviceCallers.length!==0)
  throw Error('Separate permanent administrator and controlled player approvals required; RTA must remain disconnected');
 const gates=['COMPANY_ADMIN_ENABLED',...CONTROLLED_PLAYER_GATES];
 const env={LOVELYSIREN_FIREBASE_PROJECT_ID:c.projectId,ACCOUNT_API_SERVICE_ACCOUNT:c.serviceAccounts?.api,
  ACCOUNT_AUTH_GUARD_SERVICE_ACCOUNT:c.serviceAccounts?.authGuard,COMPANY_ADMIN_SERVICE_ACCOUNT:c.serviceAccounts?.admin,
  COMPANY_PUBLIC_SERVICE_ACCOUNT:c.serviceAccounts?.publicRead,COMPANY_ADMIN_ORIGIN:c.adminOrigin,
  BASIC_IDENTITY_ORIGINS:JSON.stringify(c.customerOrigins),COMPANY_PUBLIC_ORIGINS:JSON.stringify(c.publicOrigins),
  IDENTITY_SERVICE_CALLERS:'[]',COMPANY_RELEASE_CONFIG:JSON.stringify(c),
  ...Object.fromEntries(GATES.map(k=>[k,gates.includes(k)?'true':'false']))};
 const errors=[...validateRuntimeActivation(env),...verifyPublishedPolicies(c.policies)];
 if(errors.length)throw Error(errors.join('; '));
 if(Object.values(env).some(v=>typeof v!=='string'||/[\r\n']/.test(v)))throw Error('Unsafe environment value');
 writeFileSync(out,Object.entries(env).map(([k,v])=>k+"='"+v+"'").join('\n')+'\n',{flag:'wx',mode:0o600});
 console.log('Private combined environment generated. No cloud changes made.');
