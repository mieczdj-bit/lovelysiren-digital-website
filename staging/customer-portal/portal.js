import {companyClient} from './client.js';
const sections=['Account Overview','My Games','My Purchases','Achievements','Game Statistics','Mailbox','My Avatars','Rewards Shop','Account Settings','Security and Privacy'];
const panel=document.querySelector('#panel'),status=document.querySelector('#status'),nav=document.querySelector('#nav');
let state=null,current=sections[0],mail=[],cursor,reads;
const el=(tag,text)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;return n};
async function call(route,body={}){if(companyClient){
 const c=companyClient,handlers={account:()=>c.portalAccount(),mail:()=>c.portalMail(body.after),releases:()=>c.portalReleases(body.product,body.after),'mail-read':()=>c.portalMarkRead(body.id),profile:()=>c.updateProfile(body.displayName),select:()=>c.selectAvatar(body.avatarId),standard:()=>c.claimStandardAvatar(body.avatarId),redeem:()=>c.redeemAvatar(body.avatarId,body.requestId),delete:()=>c.deleteAccount(),resume:()=>c.resumeDeletion(body)};
 if(!handlers[route])throw Error('Unsupported operation');return handlers[route]();
 }const r=await fetch('/local/'+route,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});const data=await r.json();if(!r.ok)throw Error(data.error||'Request failed');return data}
const run=fn=>async()=>{try{status.textContent='';await fn()}catch(e){status.textContent=e.message}};
function button(parent,label,fn){const b=el('button',label);b.type='button';b.onclick=run(fn);parent.append(b);return b}
function card(title,lines=[]){const a=el('article');a.append(el('h3',title));for(const l of lines)a.append(el('p',l));panel.append(a);return a}
async function refresh(){state=await call('account');let page=await call('mail');mail=page.messages.filter(m=>!m.removed);cursor=page.cursor;while(page.hasMore){page=await call('mail',{after:cursor});mail.push(...page.messages.filter(m=>!m.removed));cursor=page.cursor;}reads=mail.filter(m=>!m.readAt).length;}
async function show(section){
 current=section;panel.replaceChildren(el('h2',section));for(const b of nav.children)b.setAttribute('aria-current',b.textContent===section?'page':'false');
 const empty=()=>panel.append(el('p','Nothing to display yet.'));
 if(section==='Account Overview'){panel.append(el('p',(state.displayName||'LovelySiren player')+' · '+state.membership),el('p',state.lovelySirenId));}
 if(section==='My Games'){if(!state.products.length)empty();for(const p of state.products){const a=card(p.name,[p.publication]);const l=el('a','Product website');l.href=p.website;a.append(l);for(const [name,url] of Object.entries(p.storeLinks||{})){const link=el('a',name+' store');link.href=url;a.append(link)}button(a,'Public versions',async()=>{const r=await call('releases',{product:p.id});for(const v of r.items)a.append(el('p','Version '+v.version+' · '+v.date));if(!r.items.length)a.append(el('p','No public releases yet.'));});}}
 if(section==='My Purchases'){if(!state.purchases.length)empty();for(const p of state.purchases)card(p.sku,[p.product+' · '+p.state]);}
 if(section==='Achievements'){if(!state.achievements.length)empty();for(const a of state.achievements){const c=card(a.title,[a.completedAt?'Completed '+new Date(a.completedAt).toLocaleDateString()+' · '+a.points+' points':'Locked']);const progress=el('progress');progress.max=1;progress.value=a.progress;progress.setAttribute('aria-label',a.title+' progress');c.append(progress);}}
 if(section==='Game Statistics'){const stats=Object.entries(state.statistics);if(!stats.length)empty();for(const [k,v] of stats)card(k,[String(v)]);}
 if(section==='Mailbox'){panel.append(el('p',reads+' unread'));if(!mail.length)empty();for(const m of mail){const a=card(m.subject,[m.category+' · '+new Date(m.publishedAt).toLocaleDateString(),m.body,m.readAt?'Read':'Unread']);if(m.actionUrl){const l=el('a','Open approved link');l.href=m.actionUrl;l.rel='noopener';a.append(l)}if(!m.readAt)button(a,'Mark as read',async()=>{await call('mail-read',{id:m.id});await refresh();await show(section)});}}
 if(section==='My Avatars'||section==='Rewards Shop'){panel.append(el('p','Available points · '+state.balance));
  const owned=state.ownedAvatars.map(a=>a.id);
  for(const id of [...new Set([...state.catalog.standard,...Object.keys(state.catalog.premium),...owned])]){
   const a=card(id,[owned.includes(id)?'Owned':state.catalog.standard.includes(id)?'Standard':state.catalog.premium[id]+' points']);
   if(owned.includes(id)){if(state.selectedAvatarId===id)a.append(el('p','Selected'));else button(a,'Select avatar',async()=>{await call('select',{avatarId:id});await refresh();await show(section)});}
   else if(state.catalog.standard.includes(id))button(a,'Claim standard avatar',async()=>{await call('standard',{avatarId:id});await refresh();await show(section)});
   else button(a,'Redeem points',async()=>{if(!confirm('Redeem '+state.catalog.premium[id]+' points for '+id+'?'))return;await call('redeem',{avatarId:id,requestId:crypto.randomUUID().toLowerCase()});await refresh();await show(section)});
  }
  if(section==='Rewards Shop'){panel.append(el('h3','Transaction history'));for(const t of state.transactions)panel.append(el('p',t.kind+' · '+t.delta+' points'));}
 }
 if(section==='Account Settings'){const label=el('label','Display name'),input=el('input');input.value=state.displayName||'';input.maxLength=40;label.append(input);panel.append(label);button(panel,'Save name',async()=>{await call('profile',{displayName:input.value});await refresh();await show(section)});panel.append(el('p','Full Membership is optional. Basic accounts retain verified purchases.'));
  if(state.membership==='basic')button(panel,'Review membership upgrade',async()=>{
   const consent=el('label'),check=el('input');check.type='checkbox';consent.append(check,document.createTextNode(' I accept the current membership terms and privacy policy.'));panel.append(consent);
   if(!companyClient){button(panel,'Confirm test upgrade',async()=>{if(!check.checked)throw Error('Consent is required.');const grant=await call('upgrade-prepare',{accepted:true});await call('upgrade-complete',{grant:grant.grant});await refresh();await show(section);status.textContent='Synthetic membership upgraded.';});return;}
   const email=el('input'),password=el('input');email.type='email';email.autocomplete='username';password.type='password';password.autocomplete='new-password';password.minLength=15;
   const elabel=el('label','Google account email'),plabel=el('label','New password');elabel.append(email);plabel.append(password);panel.append(elabel,plabel);let grant;
   button(panel,'Link password',async()=>{if(!check.checked||!email.reportValidity()||!password.reportValidity()||password.value.length<15)throw Error('Consent and valid credentials are required.');
    const prepared=await companyClient.prepareMembership({accepted:true,termsVersion:companyClient.policyVersions.termsVersion,privacyVersion:companyClient.policyVersions.privacyVersion});grant=prepared.grant;if(!grant){await refresh();await show(section);return;}
    await companyClient.linkPassword(email.value,password.value);password.value='';status.textContent='Verify your email, then enter your password to complete the upgrade.';
   });
   button(panel,'Complete verified upgrade',async()=>{if(!grant)throw Error('Link your password first.');await companyClient.completeMembership(grant,email.value,password.value);password.value='';grant=null;await refresh();await show(section);});
  });}
 if(section==='Security and Privacy'){panel.append(el('p','Manage sign-in and policy acceptance through the controlled account flow.'));button(panel,'Delete account',async()=>{if(!confirm('Permanently close this account?'))return;const op=await call('delete',{confirm:true});
  // Keep recovery authority on this device until the durable operation completes.
  sessionStorage.setItem('pending-account-deletion',JSON.stringify(op));await finishDeletion(op);});}
}
async function finishDeletion(op){
 for(let i=0;i<100;i++){const result=await call('resume',op);if(result.state==='completed'){sessionStorage.removeItem('pending-account-deletion');location.reload();return;}
  if(result.state==='partial')throw Error('Deletion paused. Retry when the service is available.');
 }
 throw Error('Deletion is still processing. Resume to continue.');
}
const pending=sessionStorage.getItem('pending-account-deletion');
if(pending){const resume=button(document.querySelector('#signin'),'Resume account deletion',()=>finishDeletion(JSON.parse(pending)));resume.hidden=false;}
for(const s of sections)button(nav,s,()=>show(s));
document.querySelector('#login').onclick=run(async()=>{await call('login');await refresh();document.querySelector('#signin').hidden=true;document.querySelector('#app').hidden=false;await show(sections[0]);});
document.querySelector('#logout').onclick=run(async()=>{if(companyClient)await companyClient.signOut();else await call('logout');state=null;mail=[];document.querySelector('#app').hidden=true;document.querySelector('#signin').hidden=false;});
if(companyClient){
 document.querySelector('#login').hidden=true;document.querySelector('#real-login').hidden=false;
 const enter=async()=>{await refresh();document.querySelector('#signin').hidden=true;document.querySelector('#app').hidden=false;await show(sections[0]);};
 document.querySelector('#google').onclick=run(async()=>{await companyClient.signInGoogle();await enter();});
 document.querySelector('#password-login').onsubmit=e=>{e.preventDefault();void run(async()=>{const f=new FormData(e.target);await companyClient.signInPassword(f.get('email'),f.get('password'));e.target.reset();await enter();})();};
 document.querySelector('#reset').onsubmit=e=>{e.preventDefault();void run(async()=>{await companyClient.resetPassword(new FormData(e.target).get('email'));e.target.reset();status.textContent='If the account exists, recovery instructions have been requested.';})();};
}
