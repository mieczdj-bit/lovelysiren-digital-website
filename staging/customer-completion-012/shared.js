export const accountOrigin = 'https://account.lovelysirendigital.com';
export const publicOrigin = 'https://lovelysirendigital.com';
export const destinations = [
 ['My Account','/account/'], ['Achievements','/account/?view=achievements'],
 ['My Pearls','/account/?view=pearls'], ['Game Statistics','/account/?view=statistics'],
 ['My Avatars','/account/?view=avatars'], ['Mailbox','/account/?view=mailbox'],
 ['Account Settings','/account/settings.html']
];
export function customerName(profile) {
 for(const value of [profile?.displayName,profile?.companyUsername]){
  const name=typeof value==='string'?value.trim():'';
  if(name&&name.length<=40&&!/^(?:Player_[a-f0-9]+|Siren_[a-f0-9]+|lsid_.*)$/i.test(name))return name;
 }
 return null;
}
export const technicalName=name=>typeof name==='string'&&/^(?:Player_[a-f0-9]+|Siren_[a-f0-9]+|lsid_.*)$/i.test(name);
export function avatarPath(id) {
 return typeof id==='string' && /^(?:cartoon-(?:[1-9]|1[0-6])|road-(?:[1-9]|10))$/.test(id)
  ? accountOrigin+'/account/ecosystem-art/'+id+'.webp' : null;
}
export function el(tag,text) {
 const n=document.createElement(tag);if(text!=null)n.textContent=String(text);return n;
}
export function avatar(id,cls='lsd-avatar') {
 const n=el('span');n.className=cls;n.setAttribute('aria-hidden','true');
 const path=avatarPath(id);
 if(path){const img=el('img');img.src=path;img.alt='';img.onerror=()=>{img.remove();n.textContent='◉';};n.append(img);}
 else n.textContent='◉';
 return n;
}
export function renderNavigation(state,signOut) {
 const details=document.querySelector('.header-controls .account');if(!details)return;
 const summary=details.querySelector('summary'),list=details.querySelector('.account-list');
 if(!summary||!list)return;
 summary.replaceChildren();list.replaceChildren();
 const link=(label,path)=>{const a=el('a',label);a.href=accountOrigin+path;list.append(a);};
 if(state?.signedIn){
  const name=state.name||'My Account';
  summary.setAttribute('aria-label','Account menu for '+name);
  summary.append(avatar(state.avatarId),el('span',name),el('span','⌄'));
  for(const [label,path] of destinations)link(label,path);
  const b=el('button','Sign Out');b.type='button';b.className='account-menu-signout';b.onclick=async()=>{b.disabled=true;try{await signOut();details.open=false;}finally{b.disabled=false;}};list.append(b);
 }else{
  summary.setAttribute('aria-label','Sign in options');
  summary.append(avatar(null),el('span','Sign In'),el('span','⌄'));
  link('Sign In','/account/sign-in.html');link('Create Account','/account/create.html');
 }
}
export function validBridgeEvent(event,source,origin,nonce) {
 return event.source===source && event.origin===origin && event.data?.channel==='lsd-account-v1' &&
  event.data?.nonce===nonce;
}
