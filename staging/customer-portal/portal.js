import {companyClient} from './client.js';
const sections=['Account Overview','My Games','My Purchases','Achievements','Game Statistics','Mailbox','My Avatars','Account Settings','Security and Privacy'];
const panel=document.querySelector('#panel'),status=document.querySelector('#status'),nav=document.querySelector('#nav');
let state=null,current=sections[0],mail=[],cursor,reads;
function shareControls(parent,title,path='/',achievementKey=null){
 const share=async()=>{
  if(!achievementKey)return new URL(path,'https://lovelysirendigital.com').href;
  return (await call('share-achievement',{key:achievementKey})).url;
 };
 button(parent,'Copy share link',async()=>navigator.clipboard.writeText(await share()));
 if(navigator.share)button(parent,'Share',async()=>navigator.share({title:title+' · LovelySiren Digital',url:await share()}));
 for(const [label,base] of [['Facebook','https://www.facebook.com/sharer/sharer.php?u='],['X','https://twitter.com/intent/tweet?url=']]){
  button(parent,label,async()=>{const url=await share();window.open(base+encodeURIComponent(url),'_blank','noopener,noreferrer');});
 }
}
const notifications=[];let notifying=false;
function notify(n){if(!n)return;notifications.push(n);if(notifying)return;notifying=true;const next=()=>{const item=notifications.shift();if(!item){notifying=false;return;}const box=el('aside',item.title+' · +'+item.points+' Siren’s Pearls');box.className='achievement-toast';box.setAttribute('role','status');if(item.artwork){const img=el('img');img.src='/art/'+item.artwork;img.alt='';img.width=40;box.prepend(img)}document.body.append(box);if(localStorage.getItem('achievement-sound')==='on')void new Audio('/art/achievement.wav').play().catch(()=>{});setTimeout(()=>{box.remove();next()},5000)};next();}
const el=(tag,text)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;return n};
async function call(route,body={}){if(companyClient){
 const c=companyClient,handlers={'share-achievement':()=>c.shareAchievement(body.key),'website-event':()=>c.websiteEvent(body.event,body.product),account:()=>c.portalAccount(), 'features-page':()=>c.portalFeaturePage(body.kind,body.after), 'mail-action':()=>c.portalMailAction(body.id,body.kind), 'mail-page-action':()=>c.portalMailPageAction(body.kind,body.after),'mail-bulk':()=>c.portalMailBulk(body.ids,body.kind),mail:()=>c.portalMail(body.after),releases:()=>c.portalReleases(body.product,body.after),'mail-read':()=>c.portalMarkRead(body.id),profile:()=>c.updateProfile(body.displayName),select:()=>c.selectAvatar(body.avatarId),standard:()=>c.claimStandardAvatar(body.avatarId),delete:()=>c.deleteAccount(),resume:()=>c.resumeDeletion(body)};
 if(!handlers[route])throw Error('Unsupported operation');return handlers[route]();
 }const r=await fetch('/local/'+route,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});const data=await r.json();if(!r.ok)throw Error(data.error||'Request failed');return data}
const run=fn=>async()=>{try{status.textContent='';await fn()}catch(e){status.textContent=e.message}};
function button(parent,label,fn){const b=el('button',label);b.type='button';b.onclick=run(fn);parent.append(b);return b}
function card(title,lines=[]){const a=el('article');a.append(el('h3',title));for(const l of lines)a.append(el('p',l));panel.append(a);return a}
async function websiteEvent(event,product){const r=await call('website-event',{event,product});notify(r.notification);}
async function refresh(){state=await call('account');let page=await call('mail');mail=page.messages.filter(m=>!m.removed);cursor=page.cursor;while(page.hasMore){page=await call('mail',{after:cursor});mail.push(...page.messages.filter(m=>!m.removed));cursor=page.cursor;}reads=mail.filter(m=>!m.readAt).length;}
async function show(section){
 current=section;if(section==='Achievements')await websiteEvent('achievements-page');state=await call('account');panel.replaceChildren(el('h2',section));for(const b of nav.children)b.setAttribute('aria-current',b.textContent===section?'page':'false');
 const empty=()=>panel.append(el('p','Nothing to display yet.'));
 if(section==='Account Overview'){panel.append(el('p',(state.displayName||state.companyUsername||'LovelySiren player')+' · '+state.membership),el('p',state.lovelySirenId));}
 if(section==='My Games'){if(!state.products.length)empty();for(const p of state.products){const a=card(p.name,[p.publication]);shareControls(a,p.name,p.website);const l=el('a','Product website');l.href=p.website;l.onclick=e=>{e.preventDefault();void run(async()=>{await websiteEvent('game-page',p.id);status.textContent='Product page visited. Open the link to continue.';location.href=p.website;})()};a.append(l);for(const [name,url] of Object.entries(p.storeLinks||{})){const link=el('a',name+' store');link.href=url;a.append(link)}button(a,'Public versions',async()=>{const r=await call('releases',{product:p.id});for(const v of r.items)a.append(el('p','Version '+v.version+' · '+v.date));if(!r.items.length)a.append(el('p','No public releases yet.'));});}}
 if(section==='My Purchases'){if(!state.purchases.length)empty();for(const p of state.purchases)card(p.sku,[p.product+' · '+p.state]);}
 if(section==='Achievements'){panel.append(el('p',state.achievementTotal+' achievements earned'));const filter=el('select');filter.setAttribute('aria-label','Filter by origin');for(const origin of ['all',...new Set(state.achievements.map(a=>a.origin))]){const o=el('option',origin);o.value=origin;filter.append(o)}panel.append(filter);let earned=state.achievements;const render=()=>{for(const node of panel.querySelectorAll('article'))node.remove();for(const a of earned.filter(a=>filter.value==='all'||a.origin===filter.value)){const c=card(a.title,[a.completedAt?'Completed '+new Date(a.completedAt).toLocaleDateString()+' · '+a.points+' Siren’s Pearls':'Locked']);shareControls(c,a.title,'/',a.id||a.key);if(a.artwork){const img=el('img');img.src='/art/'+a.artwork;img.alt='';img.width=64;c.prepend(img)} }};filter.onchange=render;button(panel,'All earned achievements',async()=>{let after=null;earned=[];do{const p=await call('features-page',{kind:'achievements',after});earned.push(...p.items.map(v=>({...v,id:v.key})));after=p.next}while(after);for(const a of earned){if(![...filter.options].some(o=>o.value===a.origin)){const o=el('option',a.origin);o.value=a.origin;filter.append(o)}}render()});render();}
 if(section==='Game Statistics'){const stats=Object.entries(state.statistics);if(!stats.length)empty();for(const [k,v] of stats)card(k,[String(v)]);}
 if(section==='Mailbox'){for(const [label,kind] of [['Claim All & Mark Read','claim'],['Delete All','delete']])button(panel,label,async()=>{if(kind==='delete'&&!confirm('Delete all eligible messages? Unclaimed rewards will be kept.'))return;
 let after=null,failed=0,protectedCount=0;do{const page=await call('mail-page-action',{kind,after});failed+=page.results.filter(r=>r.error).length;protectedCount+=page.results.filter(r=>r.protected).length;after=page.next;}while(after);
 await refresh();await show(section);status.textContent=failed+' failed, '+protectedCount+' protected. Retry any failed messages.';});panel.append(el('p',reads+' unread'));if(!mail.length)empty();for(const m of mail){const a=card(m.subject,[m.category+' · '+new Date(m.publishedAt).toLocaleDateString(),m.body,m.readAt?'Read':'Unread']);if(m.actionUrl){const l=el('a','Open approved link');l.href=m.actionUrl;l.rel='noopener';a.append(l)}if(m.attachments?.length&&!m.claimed)button(a,'Claim Reward',async()=>{await call('mail-action',{id:m.id,kind:'claim'});await refresh();await show(section)});if(!m.attachments?.length||m.claimed)button(a,'Delete',async()=>{await call('mail-action',{id:m.id,kind:'delete'});await refresh();await show(section)});if(!m.readAt)button(a,'Mark as read',async()=>{await call('mail-read',{id:m.id});await refresh();await show(section)});}}
 if(section==='My Avatars'){const owned=state.ownedAvatars.map(a=>a.id);for(const group of [...new Set(state.catalog.avatars.map(a=>a.collection))]){panel.append(el('h3',group));for(const av of state.catalog.avatars.filter(a=>a.collection===group)){const a=card(av.id);const img=el('img');img.src='/art/'+av.artwork;img.alt='';img.width=80;a.prepend(img);if(!owned.includes(av.id))button(a,'Select avatar',async()=>{await call(av.kind==='standard'?'select':'standard',{avatarId:av.id});await refresh();await show(section)});else if(owned.includes(av.id))button(a,state.selectedAvatarId===av.id?'Selected':'Select avatar',async()=>{await call('select',{avatarId:av.id});await refresh();await show(section)});}}}
 if(section==='Account Settings'){const sound=el('label','Achievement sound '),toggle=el('input');toggle.type='checkbox';toggle.checked=localStorage.getItem('achievement-sound')==='on';toggle.onchange=()=>localStorage.setItem('achievement-sound',toggle.checked?'on':'off');sound.append(toggle);panel.append(sound);const label=el('label','Display name'),input=el('input');input.value=state.displayName||'';input.maxLength=40;label.append(input);panel.append(label);button(panel,'Save name',async()=>{await call('profile',{displayName:input.value});await refresh();await show(section)});panel.append(el('p','Full Membership is optional. Basic accounts retain verified purchases.'));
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
 if(section==='Security and Privacy'){panel.append(el('p','Manage sign-in and policy acceptance through the controlled account flow.'));
  if(companyClient){const label=el('label','Current password to link Google'),password=el('input');password.type='password';password.autocomplete='current-password';label.append(password);panel.append(label);
   button(panel,'Link Google account',async()=>{try{await companyClient.linkGoogle(password.value);status.textContent='Google account linked.';}finally{password.value='';}});}
  button(panel,'Delete account',async()=>{if(!confirm('Permanently close this account?'))return;const op=await call('delete',{confirm:true});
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
document.querySelector('#login').onclick=run(async()=>{await call('login');await websiteEvent('sign-in');await refresh();document.querySelector('#signin').hidden=true;document.querySelector('#app').hidden=false;await show(sections[0]);});
document.querySelector('#logout').onclick=run(async()=>{if(companyClient)await companyClient.signOut();else await call('logout');state=null;mail=[];document.querySelector('#app').hidden=true;document.querySelector('#signin').hidden=false;});
if(companyClient){
 const host=document.querySelector('#signin');
 document.querySelector('#login').hidden=true;document.querySelector('#real-login').hidden=false;
 const enroll=document.querySelector('#enroll');
 const enter=async()=>{
  const user=await companyClient.restore();
  if(!user)return;
  if(!user.emailVerified){
   const result=await companyClient.verification();
   status.textContent=result.state==='verification-expired'?'Verification expired. Contact support for a new authorized invitation.':'Verify your email, then check verification.';
   pendingPanel.hidden=false;return;
  }
  try{await companyClient.resolve();}catch(e){
   if(e.code==='missing-company-account'){
    const token=await user.getIdTokenResult(true);
    if(token.claims.firebase?.sign_in_provider==='password'){
     await companyClient.enroll({});
    }else{enroll.hidden=false;status.textContent='Complete your personal information and policy acceptance.';return;}
   }else if(e.code==='consent-required'){
    const form=el('form'),label=el('label','Accept current Terms and Privacy Policy '),check=el('input');
    check.type='checkbox';check.required=true;label.append(check);form.append(label,el('button','Accept policies'));host.append(form);
    form.onsubmit=e=>{e.preventDefault();void run(async()=>{await companyClient.acceptPolicies({accepted:true,...companyClient.policyVersions});form.remove();await enter();})();};
    return;
   }else throw e;
  }
  pendingPanel.hidden=true;enroll.hidden=true;
  await refresh();document.querySelector('#signin').hidden=true;document.querySelector('#app').hidden=false;await show(sections[0]);
 };
 const pendingPanel=el('section');pendingPanel.hidden=true;host.append(pendingPanel);
 button(pendingPanel,'Check email verification',enter);
 button(pendingPanel,'Resend verification email',async()=>{await companyClient.verification(true);status.textContent='Verification email requested.';});
 const form=el('form');form.hidden=true;host.append(form);
 const fields=[['email','Email','email','email'],['firstName','First name','text','given-name'],
  ['lastName','Last name','text','family-name'],['birthDate','Date of birth','date','bday'],
  ['password','Password','password','new-password'],['confirm','Confirm password','password','new-password'],
  ['invitation','Controlled invitation','text','off']];
 for(const [name,title,type,autocomplete] of fields){
  const label=el('label',title),input=el('input');input.name=name;input.type=type;input.autocomplete=autocomplete;input.required=true;
  if(type==='password'){input.minLength=15;input.maxLength=128;}label.append(input);form.append(label);
 }
 const consent=el('label','I accept the Website Terms and Privacy Policy and am at least 18. '),check=el('input');
 check.type='checkbox';check.name='accepted';check.required=true;consent.append(check);
 const terms=el('a','Website Terms'),privacy=el('a','Privacy Policy');
 terms.href='https://lovelysirendigital.com/terms.html';privacy.href='https://lovelysirendigital.com/privacy.html';
 form.append(consent,terms,document.createTextNode(' · '),privacy,el('button','Register with email'));
 button(host,'Register with email',async()=>{form.hidden=!form.hidden;});
 form.onsubmit=e=>{e.preventDefault();void run(async()=>{
  const f=new FormData(form);if(f.get('password')!==f.get('confirm'))throw Error('Passwords must match.');
  try{await companyClient.registerPassword({email:f.get('email'),firstName:f.get('firstName'),lastName:f.get('lastName'),
   birthDate:f.get('birthDate'),password:f.get('password'),invitation:f.get('invitation'),accepted:f.has('accepted'),...companyClient.policyVersions});
   form.reset();form.hidden=true;await enter();
  }finally{form.querySelectorAll('[type=password]').forEach(p=>p.value='');}
 })();};
 document.querySelector('#google').onclick=run(async()=>{const profile=await companyClient.signInGoogle();
  if(enroll)for(const key of ['firstName','lastName'])if(profile[key]&&!enroll.elements[key].value)enroll.elements[key].value=profile[key];
  await enter();});
 if(enroll)enroll.onsubmit=e=>{e.preventDefault();void run(async()=>{
  const f=new FormData(enroll);await companyClient.enroll({firstName:f.get('firstName'),lastName:f.get('lastName'),
   birthDate:f.get('birthDate'),accepted:f.has('accepted'),...companyClient.policyVersions});enroll.reset();await enter();
 })();};
 document.querySelector('#password-login').onsubmit=e=>{e.preventDefault();void run(async()=>{
  const f=new FormData(e.target);try{await companyClient.signInPassword(f.get('email'),f.get('password'));await enter();}
  finally{e.target.reset();}
 })();};
 document.querySelector('#reset').onsubmit=e=>{e.preventDefault();void run(async()=>{
  await companyClient.resetPassword(new FormData(e.target).get('email'));e.target.reset();
  status.textContent='If the account exists, recovery instructions have been requested.';
 })();};
 void run(enter)();
}
