import {watchAccount,auth} from './auth.js';
import {avatar,destinations,el,technicalName} from './shared.js';
import {renderAvatarGallery} from '../customer-009c/avatar-gallery.js';
import {request,notifyProfileChanged} from './auth.js';
import {installDeletion} from './deletion.js';
watchAccount(value=>{
 if(document.body.dataset.accountPage==='settings')installDeletion(value);
 const host=document.querySelector('#settings-avatar');
 if(host){host.replaceChildren();if(value?.state)host.append(avatar(value.state.avatarId,'lsd-hero-avatar'));}
 const card=document.querySelector('.lsd-settings .account-card'),gate=document.querySelector('#settings-gate');
 if(card&&gate){
  const ready=!!value?.state&&!!value?.profile;
  card.hidden=!ready;gate.hidden=ready;
  const status=document.querySelector('#form-message');
  if(status)status.textContent='';
  if(!ready){
   const text=gate.querySelector('p');
   if(text)text.textContent=value?.error?'Your account settings could not be loaded. Try again.':'Sign in to manage your account.';
   return;
  }
  const profile=value.profile,form=document.querySelector('#display');
  if(form)form.elements.namedItem('displayName').value=profile.displayName||'';
  const upgrade=document.querySelector('#upgrade');
  if(upgrade)upgrade.hidden=profile.membership==='full';
  const root=document.querySelector('#avatar'),grid=document.querySelector('#avatar-options'),avatarStatus=document.querySelector('#avatar-status');
  if(root&&grid&&avatarStatus)renderAvatarGallery({root,grid,status:avatarStatus,
   avatars:profile.avatars||[],selected:profile.selectedAvatarId,
   save:async selectedAvatarId=>{await request('profile.update.v1',{selectedAvatarId},value.signal);notifyProfileChanged();}});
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
