import {watchAccount,auth} from './auth.js';
import {avatar,destinations,el,technicalName} from './shared.js';
import {installDeletion} from './deletion.js';
watchAccount(value=>{
 if(document.body.dataset.accountPage==='settings')installDeletion(value);
 const host=document.querySelector('#settings-avatar');
 if(host){host.replaceChildren();if(value?.state)host.append(avatar(value.state.avatarId,'lsd-hero-avatar'));}
 const card=document.querySelector('.lsd-settings .account-card'),gate=document.querySelector('#settings-gate');
 if(card&&gate){card.hidden=!value?.state;gate.hidden=!!value?.state;}
});
if(document.body.dataset.accountPage==='settings'){
 const nav=el('nav');nav.className='lsd-account-nav';nav.setAttribute('aria-label','Account features');
 for(const [label,path] of destinations){
  const a=el('a',label);a.href=path;if(label==='Account Settings')a.setAttribute('aria-current','page');nav.append(a);
 }
 document.querySelector('#main .lsd-hero')?.after(nav);
}
const nameInput=document.querySelector('#displayName');
if(nameInput){
 const timer=setInterval(()=>{if(technicalName(nameInput.value)){nameInput.value='';nameInput.placeholder='Choose a display name';clearInterval(timer);}},200);
 setTimeout(()=>clearInterval(timer),15000);nameInput.addEventListener('input',()=>clearInterval(timer),{once:true});
}
const upgrade=document.querySelector('#upgrade');
if(upgrade){
 for(const label of upgrade.querySelectorAll('label')){
  if(!label.textContent.includes('Accept the current membership policies'))continue;
  const terms=el('a','Terms of Service'),privacy=el('a','Privacy Policy');
  terms.href='https://lovelysirendigital.com/terms.html';privacy.href='https://lovelysirendigital.com/privacy.html';
  label.append(document.createTextNode(' · '),terms,document.createTextNode(' · '),privacy);
 }
}
