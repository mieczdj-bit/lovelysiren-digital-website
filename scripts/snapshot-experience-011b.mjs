// Capture public HTML only, before deployment. The deploy script compares it with live HTML.
import {mkdirSync,writeFileSync,existsSync} from 'node:fs';
import {resolve} from 'node:path';
const out=resolve('staging/customer-experience-011b/baseline');
if(existsSync(out))throw Error('Baseline already exists');
mkdirSync(out,{recursive:true});
for(const name of ['index.html','sign-in.html','create.html','settings.html','forgot-password.html','verify-email.html','ecosystem.html']){
 const r=await fetch('https://account.lovelysirendigital.com/account/'+name,{signal:AbortSignal.timeout(30000)});
 if(!r.ok)throw Error('Cannot capture '+name+' '+r.status);
 writeFileSync(resolve(out,name),await r.text());
}
