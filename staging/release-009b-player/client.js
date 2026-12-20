import {createUniversalClient} from '../company-009-client.js';

const client=createUniversalClient(__PLAYER_CONFIG__);
const el=id=>document.getElementById(id);
let grant=null,email=null;
const status=message=>{el('status').textContent=message;};
const run=fn=>async event=>{event?.preventDefault();try{await fn(event);}catch(e){status(e.code==='not-authorized'?'This identity has no active permit.':'Request failed. Check the permit and sign in again if needed.');}};
async function refresh(){
 el('enroll').hidden=true;el('profile').hidden=true;
 try{
  await client.resolve();const p=await client.readProfile();
  el('identity').textContent=[p.lovelySirenId,p.companyUsername,p.membership].join(' · ');
  el('profile').hidden=false;status('Company identity resolved.');
 }catch(e){if(e.code==='missing-company-account'){el('enroll').hidden=false;status('Complete the identity form.');return;}throw e;}
}
el('login').onclick=run(async()=>{await client.signInGoogle();await refresh();});
el('logout').onclick=run(async()=>{await client.signOut();grant=null;email=null;el('complete').hidden=true;el('profile').hidden=true;el('enroll').hidden=true;status('Signed out.');});
el('enroll').onsubmit=run(async()=>{const f=new FormData(el('enroll'));
 await client.enroll({firstName:f.get('firstName'),lastName:f.get('lastName'),birthDate:f.get('birthDate'),accepted:f.has('accepted'),...client.policyVersions});
 el('enroll').reset();await refresh();});
el('display').onsubmit=run(async()=>{await client.updateProfile(new FormData(el('display')).get('displayName'));status('Display name saved.');});
el('upgrade').onsubmit=run(async()=>{const f=new FormData(el('upgrade')),password=f.get('password');
 try{const prepared=await client.prepareMembership({accepted:f.has('accepted'),...client.policyVersions});
  if(!prepared.grant){await refresh();return;}
  await client.linkPassword(f.get('email'),password);grant=prepared.grant;email=f.get('email');el('complete').hidden=false;
  status('Complete any requested email verification, then confirm your password.');
 }finally{el('upgrade').reset();}});
el('complete').onsubmit=run(async()=>{try{if(!grant||!email)throw Error('Grant unavailable');
 await client.completePasswordUpgrade(grant,email,new FormData(el('complete')).get('password'));
 grant=null;email=null;el('complete').hidden=true;await refresh();
 }finally{el('complete').reset();}});
