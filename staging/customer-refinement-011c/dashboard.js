import {watchAccount,request,notifyProfileChanged} from './auth.js';
import {avatar,customerName,destinations,el} from './shared.js';
import {renderAchievements,renderStatistics} from '../customer-ecosystem-011/view.js';
const root=document.querySelector('#customer-dashboard');
const titles={home:'My Account',achievements:'Achievements',pearls:'My Pearls',statistics:'Game Statistics',avatars:'My Avatars',mailbox:'Mailbox'};
const view=new URLSearchParams(location.search).get('view')||(document.body.hasAttribute('data-legacy-ecosystem')?'achievements':'home');
const current=Object.hasOwn(titles,view)?view:'home';
function link(label,href,cls=''){const a=el('a',label);a.href=href;a.className=cls;return a;}
function card(title,description,href){
 const c=el('article');c.className='lsd-card';c.append(el('h3',title),el('p',description),link('View '+title,href,'lsd-action'));return c;
}
function nav(){
 const n=el('nav');n.className='lsd-account-nav';n.setAttribute('aria-label','Account features');
 for(const [label,path] of destinations){
  const a=link(label,path);
  if((current==='home'&&label==='My Account')||path==='/account/?view='+current)a.setAttribute('aria-current','page');
  n.append(a);
 }return n;
}
async function pages(section,signal){
 const items=[],seen=new Set();let after;
 do{
  const p=await request('customer.ecosystem-read.v1',{section,...(after?{after}:{})},signal);
  items.push(...p.items);after=p.next;
  if(after&&(seen.has(after)||seen.size>100))throw Error('Invalid page');
  if(after)seen.add(after);
 }while(after);return items;
}
function failure(node){node.replaceChildren(el('p','This information is temporarily unavailable. Please try again.'));}
async function render(profile,signal){
 root.replaceChildren();const hero=el('section');hero.className='lsd-hero';
 const intro=el('div');intro.append(el('p','LOVELYSIREN ACCOUNT'),el('h1',current==='home'?customerName(profile):titles[current]));
 intro.firstChild.className='lsd-eyebrow';
 if(current==='home')intro.append(el('p','Welcome to your LovelySiren account.'));
 hero.append(avatar(profile.selectedAvatarId,'lsd-hero-avatar'),intro);root.append(hero,nav());
 const content=el('section');content.className='lsd-content';root.append(content);
 if(current==='mailbox'){
  content.append(el('h2','Mailbox'));const body=el('div');content.append(body);
  try{
   let after;const seen=new Set();
   do{
    const p=await request('portal.mail.v1',after?{after}:{},signal);
    for(const m of p.messages||[]){
     if(m.removed)continue;
     const c=el('article');c.className='lsd-card';c.append(el('h3',m.subject),el('p',m.body));
     if(m.attachments?.length&&!m.claimed){
      const b=el('button','Claim reward');b.type='button';b.onclick=async()=>{b.disabled=true;try{await request('portal.mail-action.v1',{id:m.id,kind:'claim'},signal);await render(profile,signal);}catch{b.disabled=false;c.append(el('p','Unable to claim this reward right now.'));}};c.append(b);
     }
     body.append(c);
    }
    after=p.cursor;if(!p.hasMore)after=null;
    if(after&&seen.has(after))throw Error('Invalid page');if(after)seen.add(after);
   }while(after&&!signal.aborted);
   if(!body.childNodes.length)body.append(el('p','Your mailbox is empty.'));
  }catch{if(!signal.aborted)failure(body);}return;
 }
 let summary;
 try{summary=await request('customer.ecosystem-read.v1',{section:'summary'},signal);}
 catch{if(!signal.aborted)failure(content);return;}
 if(signal.aborted)return;
 if(current==='pearls'){
  content.append(el('h2','Pearl balance'),el('p',summary.balance==null?'Balance unavailable':summary.balance+' Pearls'));return;
 }
 if(current==='avatars'){
  content.append(el('h2','My Avatars'),el('p','Choose an avatar to show on your account.'));
  const status=el('p');status.setAttribute('role','status');content.append(status);
  for(const kind of ['standard','game']){
   const list=(profile.avatars||[]).filter(a=>a.kind===kind);if(!list.length)continue;
   content.append(el('h3',kind==='standard'?'Standard avatars':'Road Trip Arcade'));
   const grid=el('div');grid.className='lsd-avatar-grid';content.append(grid);
   for(const a of list){
    const b=el('button');b.type='button';b.className='lsd-avatar-tile';
    const selected=a.id===profile.selectedAvatarId;b.setAttribute('aria-pressed',String(selected));
    b.append(avatar(a.id,'lsd-tile-avatar'),el('span',a.label),el('small',selected?'Selected':'Select avatar'));
    b.onclick=async()=>{
     if(selected)return;
     for(const button of content.querySelectorAll('button'))button.disabled=true;
     status.textContent='Saving avatar…';
     try{await request('profile.update.v1',{selectedAvatarId:a.id},signal);notifyProfileChanged();await session.reload();}
     catch{if(!signal.aborted){status.textContent='Unable to save this avatar. Please try again.';for(const button of content.querySelectorAll('button'))button.disabled=false;}}
    };grid.append(b);
   }
  }
  if(!profile.avatars?.length)content.append(el('p','No avatars are available for this account.'));
  return;
 }
 if(current==='achievements'||current==='statistics'){
  const holder=el('div');content.append(holder);
  try{const items=await pages(current,signal);if(!signal.aborted)(current==='achievements'?renderAchievements:renderStatistics)(holder,items,summary.products||[]);}
  catch{if(!signal.aborted)failure(holder);}return;
 }
 const grid=el('div');grid.className='lsd-grid';content.append(el('h2','Account overview'),grid);
 grid.append(card('My Pearls',summary.balance==null?'Balance unavailable':summary.balance+' Pearls','/account/?view=pearls'));
 const achievements=card('Achievements','Loading earned achievements…','/account/?view=achievements');
 const activity=card('Game Statistics','Loading game activity…','/account/?view=statistics');
 grid.append(achievements,activity,card('My Avatars','View your owned avatars and selection.','/account/?view=avatars'),
  card('Mailbox','Read messages and claim available rewards.','/account/?view=mailbox'));
 for(const [section,node,empty,label] of [
  ['achievements',achievements,'No achievements earned yet.','earned achievement'],
  ['statistics',activity,'No game activity recorded yet.','statistic']]){
  try{
   const items=await pages(section,signal);
   if(!signal.aborted)node.querySelector('p').textContent=items.length?items.length+' '+label+(items.length===1?'':'s')+' to view.':empty;
  }catch{if(!signal.aborted)node.querySelector('p').textContent='Information unavailable.';}
 }
}
const session=watchAccount(value=>{
 if(!root)return;
 root.replaceChildren();
 if(value?.state){void render(value.profile,value.signal);return;}
 const box=el('section');box.className='lsd-content';
 box.append(el('h1','My Account'),el('p',value?.error?'Account information is temporarily unavailable.':'Sign in to view your account.'),
  link('Sign In','/account/sign-in.html','lsd-action'));root.append(box);
});
