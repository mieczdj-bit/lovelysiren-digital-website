import {configureGoogleLogin,adminConfig} from './login.js';
let token='',view='dashboard',editing=null,products=[],categories=[],google;
const content=document.querySelector('#content'),status=document.querySelector('#status');
async function api(path,body={}){const r=await fetch((adminConfig.enabled?'/admin/api':'')+path,{method:'POST',headers:{'content-type':'application/json',...(token?{authorization:'Bearer '+token}:{})},body:JSON.stringify(body)});const d=await r.json();if(!r.ok)throw Error(d.error||'Request failed');return d}
const el=(tag,text)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;return n};
function deny(){byId('login-panel').hidden=true;byId('workspace').hidden=true;byId('logout').hidden=true;byId('denied').hidden=false;history.replaceState(null,'',adminPath('denied/'))}
function adminPath(s=''){return location.pathname.startsWith('/admin')?'/admin/'+s:'/'+s}
const run=fn=>async()=>{try{status.textContent='';await fn()}catch(e){if(['access-denied','not-authorized'].includes(e.message)){deny();return}status.textContent=e.message||'Authentication failed.'}};
const byId=id=>document.querySelector('#'+id);
async function enter(){const p=await api('/products');products=p.products;categories=p.categories;byId('denied').hidden=true;byId('workspace').hidden=false;byId('login-panel').hidden=true;byId('logout').hidden=false;history.replaceState(null,'',adminPath('dashboard/'));await show('dashboard')}
async function getGoogle(){return google??=await configureGoogleLogin(async(path,{token,phoneNumber})=>{const target=adminConfig.enabled?'/admin/api/'+path.replace(/^\/admin\//,''):path;const r=await fetch(target,{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+token},body:JSON.stringify(phoneNumber?{phoneNumber}:{})});const v=await r.json();if(!r.ok)throw Error(v.error);return v})}
function sms(message){byId('phone-form').hidden=true;byId('sms-panel').hidden=false;byId('sms-destination').textContent=message;byId('mfa-form').hidden=true;byId('send-code').textContent='Send SMS code'}
document.querySelector('#login').onclick=run(async()=>{await api('/login');await enter()});
if(byId('test-customer'))byId('test-customer').onclick=run(async()=>{await api('/test-customer')});
if(adminConfig.enabled){byId('login').hidden=true;byId('google-login').hidden=false;byId('setup-mfa').hidden=false}
byId('google-login').onclick=run(async()=>{const r=await (await getGoogle()).signIn();sms('Verification phone '+r.masked)});
byId('setup-mfa').onclick=run(()=>{byId('phone-form').hidden=false;byId('sms-panel').hidden=true});
byId('phone-form').onsubmit=e=>{e.preventDefault();void run(async()=>{const phone=byId('phone').value.trim();await (await getGoogle()).enroll(phone);byId('phone').value='';sms('Approved phone ••• '+phone.slice(-4));})()};
byId('send-code').onclick=run(async()=>{await google.send('sms-recaptcha');byId('mfa-form').hidden=false;byId('send-code').textContent='Resend code';status.textContent='SMS requested. Code expires in five minutes.'});
byId('mfa-form').onsubmit=e=>{e.preventDefault();void run(async()=>{let r;try{r=await google.verify(byId('mfa-code').value)}catch(e){await api('/admin/auth-failed').catch(()=>{});throw Error('Verification failed. Check the code or request a new one.')}finally{byId('mfa-code').value=''}byId('sms-panel').hidden=true;if(r.enrolled){status.textContent='Phone enrolled. Sign in again to continue.';return}await enter()})()};
byId('logout').onclick=run(async()=>{await api('/logout');byId('workspace').hidden=true;byId('login-panel').hidden=false;byId('logout').hidden=true;history.replaceState(null,'',adminPath());status.textContent='Signed out.'});
void api('/session-status').then(()=>enter()).catch(()=>{history.replaceState(null,'',adminPath())});
document.querySelectorAll('[data-view]').forEach(b=>b.onclick=run(()=>show(b.dataset.view)));
function field(form,label,name,value='',type='text',options){const l=el('label',label),n=el(options?'select':type==='textarea'?'textarea':'input');n.name=name;if(!options&&type!=='textarea')n.type=type;if(options)for(const [v,t] of options){const o=el('option',t);o.value=v;n.append(o)}n.value=value;l.append(n);form.append(l);return n}
function button(parent,title,fn){
 const b=el('button',title);b.type='button';
 b.onclick=run(async()=>{
  if(parent.tagName!=='ARTICLE'||!['publish','schedule','archive','recall','cancel','withdraw'].includes(title))return fn();
  let note=parent.querySelector('[data-action-feedback]');
  if(!note){note=el('p');note.dataset.actionFeedback='';note.setAttribute('role','status');parent.append(note);}
  b.disabled=true;note.textContent='Working…';
  try{await fn();if(note.isConnected)note.textContent='Action canceled or completed.';}
  catch(e){note.textContent=['admin-session-expired','recent-login-required','sign-in-required','mfa-required'].includes(e.message)
   ?'Sign out and sign in again with SMS verification, then retry.'
   :'Action failed: '+e.message+'. Refresh and check the draft status before retrying.';}
  finally{b.disabled=false;}
 });
 parent.append(b);
}
async function show(next){view=next;editing=null;content.replaceChildren();if(view==='dashboard'){content.append(el('h2','Dashboard'),el('p','Manage products, in-game mail and release history using the navigation.'));return}
if(view==='catalog'){button(content,'Account restrictions',async()=>{const id=prompt('LovelySiren ID');if(!id)return;const scopes=prompt('Blocked scopes, comma separated (empty clears restrictions)');if(scopes===null)return;const reason=prompt('Audit reason code');if(!reason||!confirm('Confirm account restriction changes?'))return;await api('/account/restrict',{lovelySirenId:id,blockedScopes:scopes.split(',').map(s=>s.trim()).filter(Boolean),reason,confirmed:true});status.textContent='Restrictions updated.'});button(content,'Review consolidation',async()=>{const source=prompt('Source LSD ID'),target=prompt('Target LSD ID');if(!source||!target)return;const plan=await api('/account/consolidation-plan',{source,target});const out=el('pre',JSON.stringify(plan,null,2));content.append(out)});const r=await api('/catalog/list');content.append(el('h2','Achievement and Avatar Catalog'));for(const [id,a] of Object.entries(r.achievements)){const card=el('article');card.append(el('h3',a.title||id),el('p',id+' · '+a.points+' Pearls · version '+(a.version||1)+(a.retired?' · Retired':'')));content.append(card);button(card,'Update value',async()=>{const raw=prompt('New Pearl value',String(a.points));if(raw===null)return;if(confirm('Confirm new value for future awards?')){await api('/catalog/update',{id,action:'update',points:Number(raw),confirmed:true});await show('catalog')}});button(card,'Retire',async()=>{if(confirm('Retire this achievement?')){await api('/catalog/update',{id,action:'retire',confirmed:true});await show('catalog')}})}button(content,'Create achievement definition',async()=>{const raw=prompt('Definition JSON with id, title, description, origin, gameId, event, artwork and points');if(!raw)return;const d=JSON.parse(raw);if(confirm('Create this definition?')){await api('/catalog/update',{id:d.id,action:'create',definition:d,confirmed:true});await show('catalog')}});button(content,'Register approved artwork',async()=>{const name=prompt('Filename of reviewed artwork already bundled in the portal');if(name&&confirm('Register approved artwork?')){await api('/catalog/update',{id:'artwork',action:'artwork',artwork:name,confirmed:true});await show('catalog')}});button(content,'Register avatar collection',async()=>{const raw=prompt('Approved avatar entries as a JSON array');if(!raw)return;if(confirm('Register these approved assets?')){await api('/catalog/update',{id:'collection',action:'avatar-collection',avatars:JSON.parse(raw),confirmed:true});await show('catalog')}});content.append(el('h3','Approved avatar collections'));for(const a of r.avatars)content.append(el('p',a.collection+' · '+a.id));return}
if(view==='products'){content.append(el('h2','Product Registry'));for(const p of products){const card=el('article');card.append(el('h3',p.name),el('p',p.description),el('p','ID: '+p.id+' · '+p.publication+' · '+(p.active?'Active':'Retired')),el('p','Platforms: '+p.platforms.join(', ')));const link=el('a','Website page');link.href=p.website;card.append(link);for(const [platform,url] of Object.entries(p.storeLinks)){const a=el('a',platform+' store');a.href=url;card.append(a)}content.append(card)}return}
content.append(el('h2',view==='mail'?'Mail Center':'Version History'));const form=el('form');content.append(form);
const isMail=view==='mail';
if(isMail){
 field(form,'Internal title','title');field(form,'Player-facing subject','subject');field(form,'Message body','body','','textarea');
 const audience=field(form,'Audience','audience','all','text',[['all','All applicable players'],['products','Selected games'],['account','Individual account'],['entitlements','Purchase owners'],['created','Account creation dates']]);
 const audienceFields={
  account:[field(form,'LovelySiren ID','accountId')],
  products:[field(form,'Product IDs (comma separated)','products')],
  entitlements:[field(form,'Entitlements (product:sku, comma separated)','skus')],
  created:[field(form,'Created from','from','','date'),field(form,'Created through','to','','date')]
 };
 const updateAudience=()=>{for(const [kind,inputs] of Object.entries(audienceFields))for(const input of inputs){
  const visible=audience.value===kind;input.parentElement.style.display=visible?'':'none';input.required=visible;
 }};
 audience.addEventListener('change',updateAudience);updateAudience();
 field(form,'Accounts only','accountsOnly','', 'checkbox').checked=true;
 field(form,'Pearls attachment (optional)','pearls','','number');field(form,'Avatar ID (optional)','avatarId');
 field(form,'Category','category',categories[0],'text',categories.map(x=>[x,x]));field(form,'Publish at','publishAt','','datetime-local');
 field(form,'Expires at (required)','expiresAt','','datetime-local');field(form,'Approved action URL','actionUrl','','url');
}
else{field(form,'Product','product',products[0].id,'text',products.map(p=>[p.id,p.name]));field(form,'Platform','platform','android','text',['android','ios','web','windows'].map(x=>[x,x]));field(form,'Version','version');field(form,'Release date','date','','date');field(form,'Title','title');field(form,'Summary','summary','','textarea');for(const k of ['features','improvements','fixes','notes'])field(form,k+' (one per line)',k,'','textarea')}
const data=()=>{const f=Object.fromEntries(new FormData(form));if(isMail){const a=f.audience;return {title:f.title,subject:f.subject,body:f.body,category:f.category,accountsOnly:form.elements.accountsOnly.checked,attachments:[...(Number(f.pearls)>0?[{kind:'pearls',amount:Number(f.pearls)}]:[]),...(f.avatarId?[{kind:'avatar',avatarId:f.avatarId}]:[])],audience:a==='all'?{kind:a}:a==='account'?{kind:a,accountId:f.accountId}:a==='entitlements'?{kind:a,skus:f.skus.split(',').map(x=>x.trim()).filter(Boolean)}:a==='created'?{kind:a,from:Date.parse(f.from),to:Date.parse(f.to)+86399999}:{kind:a,products:f.products.split(',').map(x=>x.trim()).filter(Boolean)},publishAt:f.publishAt?Date.parse(f.publishAt):Date.now(),...(f.expiresAt?{expiresAt:Date.parse(f.expiresAt)}:{}),...(f.actionUrl?{actionUrl:f.actionUrl}:{})}}for(const k of ['features','improvements','fixes','notes'])f[k]=f[k].split('\n').filter(Boolean);return f};
const actions=el('div');actions.className='actions';form.append(actions);
const feedback=el('p');feedback.setAttribute('role','status');form.append(feedback);
const previewPanel=el('pre');previewPanel.hidden=true;form.append(previewPanel);
if(isMail)for(const name of ['title','subject','body','expiresAt'])form.elements[name].required=true;
let busy=false;
const messages={'invalid-message':'Check the title, subject, body and expiry. Expiry must be after publication.',
 'invalid-audience':'Complete the fields for the selected audience.',
 'account-unavailable':'The selected account could not be found or is inactive.',
 'admin-session-expired':'Your administrator session expired. Sign in again.',
 'sign-in-required':'Sign in again to continue.','recent-login-required':'Sign in again and complete SMS verification.'};
const perform=async(fn)=>{
 if(busy)return;
 if(!form.reportValidity()){feedback.textContent='Complete the required fields above.';return;}
 busy=true;feedback.textContent='Working…';
 try{await fn();}catch(e){feedback.textContent=messages[e.message]||'Request failed. Check your session and try again.';}
 finally{busy=false;}
};
button(actions,'Preview',()=>perform(async()=>{
 const result=isMail?await api('/mail/preview',{data:data()}):data();
 previewPanel.textContent=JSON.stringify(result,null,2);previewPanel.hidden=false;
 feedback.textContent='Preview ready.';
}));
button(actions,'Save draft',()=>perform(async()=>{
 const r=await api('/'+view+'/save',{...(editing?{id:editing}:{}),data:data()});
 editing=r.id;feedback.textContent='Draft saved.';
 try{await history();}catch{feedback.textContent='Draft saved. History could not be refreshed.';}
}));
const historyBox=el('section');content.append(historyBox);
function fill(item){editing=item.id;for(const [k,v] of Object.entries(item.data)){const n=form.elements[k];if(n&&typeof v==='string')n.value=v;else if(n&&Array.isArray(v))n.value=v.join('\n')}if(isMail){form.elements.accountsOnly.checked=item.data.accountsOnly!==false;form.elements.audience.value=item.data.audience.kind;form.elements.audience.dispatchEvent(new Event('change'));form.elements.products.value=(item.data.audience.products||[]).join(',');form.elements.accountId.value=item.data.audience.accountId||'';form.elements.skus.value=(item.data.audience.skus||[]).join(',');form.elements.pearls.value=item.data.attachments?.find(x=>x.kind==='pearls')?.amount||'';form.elements.avatarId.value=item.data.attachments?.find(x=>x.kind==='avatar')?.avatarId||'';for(const k of ['from','to'])if(item.data.audience[k])form.elements[k].value=new Date(item.data.audience[k]).toISOString().slice(0,10);for(const k of ['publishAt','expiresAt'])if(item.data[k]){const d=new Date(item.data[k]);form.elements[k].value=new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16)}}}
async function history(){const r=await api('/'+view+'/list');historyBox.replaceChildren(el('h3','History'));for(const item of r.items){const card=el('article', (item.data.title||item.id)+' · '+item.status);historyBox.append(card);if(item.status==='draft'){button(card,'Duplicate as draft',()=>{fill(item);editing=null;status.textContent='Copied into new draft'});button(card,'Edit draft',()=>{fill(item);status.textContent='Editing draft'});for(const action of isMail?['publish','schedule','archive']:['publish'])button(card,action,async()=>{if(action!=='archive'&&!confirm('Confirm '+action+' for '+(isMail?JSON.stringify(item.data.audience):item.data.product)+'?'))return;await api('/'+view+'/transition',{id:item.id,action,confirmed:true,announce:!isMail&&confirm('Prepare an in-game announcement draft?')});await history()})}else {button(card,'Duplicate as draft',()=>{fill(item);editing=null;status.textContent='Copied into new draft'});if(!isMail&&item.status==='published')button(card,'Correct published entry',async()=>{fill(item);button(actions,'Confirm correction',async()=>{if(confirm('Save this correction?')){await api('/release/transition',{id:item.id,action:'correct',confirmed:true,data:data()});await history()}});status.textContent='Edit the fields, then confirm correction'});for(const action of item.status==='scheduled'?['cancel']:item.status==='published'?[isMail?'recall':'withdraw']:[])button(card,action,async()=>{if(confirm('Confirm '+action+'?')){await api('/'+view+'/transition',{id:item.id,action,confirmed:true});await history()}})}}}
await history()}
