import {watchAccount,auth} from './auth.js';
import {avatarPath,el,technicalName} from './shared.js';
watchAccount();
const select=document.querySelector('#avatar-id');
if(select){
 const gallery=el('fieldset');gallery.className='lsd-avatar-gallery';gallery.append(el('legend','Choose your avatar'));
 const choices=el('div');choices.className='lsd-grid';gallery.append(choices);select.before(gallery);select.hidden=true;
 function update(){
  choices.replaceChildren();
  for(const option of select.options){
   const path=avatarPath(option.value);if(!path)continue;
   const label=el('label');label.className='lsd-avatar-choice';
   const input=el('input');input.type='radio';input.name='avatar-choice';input.value=option.value;input.checked=select.value===option.value;
   const img=el('img');img.src=path;img.alt='';label.append(input,img,el('span',option.textContent));choices.append(label);
   input.onchange=()=>{select.value=input.value;select.dispatchEvent(new Event('change',{bubbles:true}));};
  }
 }
 new MutationObserver(update).observe(select,{childList:true,subtree:true});select.addEventListener('change',update);update();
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
