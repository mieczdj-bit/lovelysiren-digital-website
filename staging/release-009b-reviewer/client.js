import {createUniversalClient} from '../company-009-client.js';
const client=createUniversalClient(__PLAYER_CONFIG__),el=id=>document.getElementById(id);
const status=s=>{el('status').textContent=s;};
const run=fn=>async event=>{event?.preventDefault();try{await fn();}catch{status('Request failed. Check the invitation, verification or current approval.');}};
el('login').onsubmit=run(async()=>{const f=new FormData(el('login'));try{
 await client.signInPassword(f.get('email'),f.get('password'));status('Signed in.');
}finally{el('login').reset();}});
el('register').onsubmit=run(async()=>{const f=new FormData(el('register'));try{
 await client.registerPassword({invitation:f.get('invitation'),email:f.get('email'),password:f.get('password'),
  firstName:f.get('firstName'),lastName:f.get('lastName'),birthDate:f.get('birthDate'),accepted:f.has('accepted'),...client.policyVersions});
 status('Open the verification email once, then check verification.');
}finally{el('register').reset();}});
el('verify').onclick=run(async()=>{const result=await client.verification();
 if(!['verified','active'].includes(result.state)){status('Email verification is pending or expired.');return;}
 await client.enroll({});status('Verified company identity initialized.');});
el('resend').onclick=run(async()=>{await client.verification(true);status('Verification email requested.');});
el('upgrade').onsubmit=run(async()=>{const f=new FormData(el('upgrade'));try{
 const p=await client.prepareMembership({accepted:f.has('accepted'),...client.policyVersions});
 if(p.grant)await client.completePasswordUpgrade(p.grant,f.get('email'),f.get('password'));
 status('Full membership confirmed.');
}finally{el('upgrade').reset();}});
el('resolve').onclick=run(async()=>{const r=await client.resolve();status('Company identity: '+r.lovelySirenId+' · '+r.membership);});
el('logout').onclick=run(async()=>{await client.signOut();status('Signed out.');});
