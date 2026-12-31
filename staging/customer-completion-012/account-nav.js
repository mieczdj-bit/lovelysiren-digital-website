import {renderSettingsIdentity} from './settings-identity.js';
import {watchAccount,auth} from './auth.js';
import {avatar,destinations,el,technicalName} from './shared.js';
import {installDeletion} from './deletion.js';
watchAccount(value=>{
 if(document.body.dataset.accountPage==='settings')installDeletion(value);
 document.querySelector('#settings-avatar')?.remove();
 const card=document.querySelector('.lsd-settings .account-card'),gate=document.querySelector('#settings-gate');
 if(card&&gate){
  const avatarForm=card.querySelector('#avatar');
  if(avatarForm){const parent=avatarForm.parentElement;if(parent?.hidden&&parent.childElementCount===1)parent.remove();else avatarForm.remove();}
  for(const link of card.querySelectorAll('a[href="/account/?view=avatars"]'))link.parentElement?.remove();

  const ready=!!value?.state&&!!value?.profile;
  card.hidden=!ready;gate.hidden=ready;
  const status=document.querySelector('#form-message');
  if(status)status.textContent='';
  if(!ready){
   card.querySelector('#saved-account-profile')?.remove();
   const previousName=card.querySelector('#displayName');if(previousName)previousName.value='';
   const text=gate.querySelector('p');
   if(text)text.textContent=value?.error?'Your account settings could not be loaded. Try again.':value?.phase==='loading'?'Loading your account settings…':'Sign in to manage your account.';
   const signIn=gate.querySelector('a');if(signIn)signIn.hidden=value?.phase==='loading'||!!value?.error;
   gate.querySelector('[data-settings-retry]')?.remove();
   if(value?.error){const retry=document.createElement('button');retry.type='button';retry.dataset.settingsRetry='true';retry.textContent='Try again';retry.onclick=()=>location.reload();gate.append(retry);}
   return;
  }
  const profile=value.profile;renderSettingsIdentity(card,profile);
  const form=document.querySelector('#display');
  if(form)form.elements.namedItem('displayName').value=profile.displayName||'';
  const upgrade=document.querySelector('#upgrade');
  if(upgrade)upgrade.hidden=profile.membership==='full';

 }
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
