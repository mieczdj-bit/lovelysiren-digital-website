import {readFileSync,writeFileSync,realpathSync} from 'node:fs';
import {resolve,relative,isAbsolute,sep} from 'node:path';
import {randomBytes} from 'node:crypto';
import {identityHash} from '../functions/src/company-principal.js';
const [input,output]=process.argv.slice(2);
if(!input||!output)throw Error('Supply private input and new private output paths');
const root=realpathSync('.'),inside=p=>{const r=relative(root,p);return !r||(!r.startsWith('..'+sep)&&r!=='..'&&!isAbsolute(r));};
const out=resolve(output);
if(inside(realpathSync(input))||inside(realpathSync(resolve(out,'..'))))throw Error('Private files must be outside Git');
const c=JSON.parse(readFileSync(input,'utf8')),email=String(c.expectedEmail||'').trim().toLowerCase();
if(email.length>254||!/^\S+@[^\s@]+\.[^\s@]+$/.test(email)||!['controlled-test','permanent-player','play-reviewer'].includes(c.purpose)||
 !Number.isSafeInteger(c.expiresAt)||c.expiresAt<=Date.now()||c.expiresAt>Date.now()+86400000||
 c.purpose==='play-reviewer'&&(!Number.isSafeInteger(c.permitExpiresAt)||c.permitExpiresAt<c.expiresAt||c.permitExpiresAt>Date.now()+90*86400000))
 throw Error('Valid email, purpose and bounded expiry required');
const invitation=randomBytes(32).toString('base64url');
writeFileSync(out,JSON.stringify({status:'review-only',invitation,
 documentPath:'registrationInvitations/'+identityHash(invitation),
 document:{enabled:true,state:'available',purpose:c.purpose,emailHash:identityHash(email),expiresAt:c.expiresAt,
  ...(c.purpose==='play-reviewer'?{permitExpiresAt:c.permitExpiresAt}:{})}},null,2),
 {flag:'wx',mode:0o600});
console.log('Private invitation review prepared. No cloud changes made.');
