export function renderSettingsIdentity(card,profile) {
 let section=card.querySelector('#saved-account-profile');
 if(!section){
  section=document.createElement('section');section.id='saved-account-profile';
  section.setAttribute('aria-labelledby','saved-profile-title');
  card.prepend(section);
 }
 section.replaceChildren();
 const heading=document.createElement('h2');heading.id='saved-profile-title';heading.textContent='Your saved profile';section.append(heading);
 const list=document.createElement('dl');list.style.overflowWrap='anywhere';section.append(list);
 const row=(label,value)=>{
  const term=document.createElement('dt'),description=document.createElement('dd');
  term.textContent=label;description.textContent=value;list.append(term,description);
 };
 const text=value=>typeof value==='string'&&value.trim()?value:'Unavailable';
 row('Company username',text(profile.companyUsername));
 row('Display name',text(profile.displayName));
 row('Membership',profile.membership==='full'?'Full':profile.membership==='basic'?'Basic':'Unavailable');
 row('Account email',text(profile.signIn?.email));
 row('Email verification',!profile.signIn?.email?'Unavailable':profile.signIn.emailVerified===true?'Verified':'Verification required');
 const labels={'google.com':'Google','password':'Email and password'};
 const methods=Array.isArray(profile.signIn?.methods)?profile.signIn.methods.filter(m=>Object.hasOwn(labels,m)):[];
 row('Linked sign-in methods',methods.length?methods.map(m=>labels[m]).join(', '):'Unavailable');
 row('Current sign-in method',Object.hasOwn(labels,profile.signIn?.currentMethod)?labels[profile.signIn.currentMethod]:'Unavailable');
 row('Linked games',Array.isArray(profile.linkedProducts)?profile.linkedProducts.map(p=>text(p.name)).join(', ')||'No linked games':'Unavailable');
 const note=document.createElement('p');note.textContent='Google sign-in and email/password sign-in are separate methods. Only linked methods shown above are available for this account.';section.append(note);
 const edits=document.createElement('p');edits.textContent='Use the settings below to change your display name, avatar or sign-in options.';section.append(edits);
 return section;
}
