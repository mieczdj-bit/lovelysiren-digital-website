import {createCompanyClient} from './company-021c-client.js';
const config=await fetch('./company-022-config.json').then(r=>r.json());
const status=document.querySelector('#status'),identity=document.querySelector('#identity');
const show=s=>status.textContent=s;
let client,grant=null;
function result(r){if(r?.lovelySirenId)identity.textContent=r.lovelySirenId;show(r?.membership?'Account: '+r.membership:'Ready.');}
function action(fn){return async e=>{e?.preventDefault();try{show('Working…');await fn(e);}catch(error){show('Unable to complete: '+(error.code||'check sign-in and test permissions'));}};}
function bind(id,fn){document.querySelector(id).addEventListener('submit',action(fn));}
const policy=()=>({termsVersion:config.termsVersion,privacyVersion:config.privacyVersion});
try{
 client=createCompanyClient(config);
 document.querySelectorAll('button').forEach(b=>b.disabled=false);
 show('Ready for controlled testing.');
 document.querySelector('#google').onclick=action(async()=>{await client.signInGoogle();try{result(await client.resolve());}catch(e){if(e.code==='missing-company-account')show('Signed in. Complete Basic Identity eligibility.');else throw e;}});
 document.querySelector('#resolve').onclick=action(async()=>result(await client.resolve()));
 document.querySelector('#logout').onclick=action(async()=>{await client.signOut();grant=null;identity.textContent='—';show('Signed out.');});
 bind('#enroll',async e=>{const f=new FormData(e.target);result(await client.enroll({...policy(),birthDate:f.get('birthDate'),accepted:f.has('accepted')}));e.target.reset();});
 bind('#password-login',async e=>{const f=new FormData(e.target);await client.signInPassword(f.get('email'),f.get('password'));e.target.reset();result(await client.resolve());});
 bind('#reset',async e=>{await client.resetPassword(new FormData(e.target).get('email'));e.target.reset();show('If the account exists, recovery instructions have been requested.');});
 bind('#upgrade',async e=>{const f=new FormData(e.target);const p=await client.prepareMembership({...policy(),accepted:f.has('accepted')});grant=p.grant;if(!grant){result(p);return;}await client.linkPassword(f.get('email'),f.get('password'));e.target.reset();show('Password linked. Verify your email, then complete the upgrade within five minutes.');});
 bind('#complete',async e=>{if(!grant)throw Error('Missing grant');const f=new FormData(e.target);result(await client.completeMembership(grant,f.get('email'),f.get('password')));grant=null;e.target.reset();});
}catch{show('Private staging configuration is not provisioned.');}
