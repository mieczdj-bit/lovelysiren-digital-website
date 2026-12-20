export const element=(tag,text)=>{const n=document.createElement(tag);if(text!=null)n.textContent=String(text);return n;};
const pretty=s=>String(s||'').replace(/[-_]/g,' ').replace(/^./,c=>c.toUpperCase());
export function gameName(item,products=[]){
 if(item.productName)return item.gameId?item.productName+' · '+pretty(item.gameId):item.productName;
 const key=item.productId||item.origin||'';
 const fromKey=products.find(p=>item.key?.startsWith((p.serviceId||p.id)+'.'));
 if(fromKey)return fromKey.name;
 const product=products.find(p=>[p.id,p.serviceId].includes(key));
 return product?.name||(key==='company'?'LovelySiren Digital':key?pretty(key):'Game details unavailable');
}
export function artworkPath(name){
 return typeof name==='string'&&/^[a-z0-9][a-z0-9_-]{0,95}\.(?:webp|png|svg)$/.test(name)?'/account/ecosystem-art/'+name:null;
}
export function dateLabel(value){
 const date=new Date(value);return value!=null&&Number.isFinite(date.getTime())?date.toLocaleDateString(): 'Date unavailable';
}
export function groupItems(items,products){
 const groups=new Map();for(const item of items){const name=gameName(item,products);if(!groups.has(name))groups.set(name,[]);groups.get(name).push(item);}return groups;
}
function picture(parent,name){const path=artworkPath(name);if(!path)return;const img=element('img');img.src=path;img.alt='';img.loading='lazy';img.onerror=()=>img.remove();parent.append(img);}
function section(root,title){const s=element('section');s.append(element('h2',title));root.append(s);return s;}
function card(parent,title,art){const c=element('article');c.className='ecosystem-card';picture(c,art);c.append(element('h3',title));parent.append(c);return c;}
export function renderOverview(root,state){
 if(state.displayName||state.companyUsername){const p=section(root,'Account');p.append(element('p',state.displayName||state.companyUsername));}
 const s=section(root,'Siren’s Pearls');s.append(element('p',state.balance==null?'Balance unavailable':`${state.balance} Pearls`));
 const a=section(root,state.availableStandardAvatars?'Standard avatars':'Owned avatars'),catalog=new Map((state.catalog?.avatars||[]).map(v=>[v.id,v]));
 if(!state.availableStandardAvatars&&!state.ownedAvatars?.length)a.append(element('p','No owned avatars to display yet.'));
 const grid=element('div');grid.className='ecosystem-grid';a.append(grid);
 for(const owned of state.ownedAvatars||[]){const v=catalog.get(owned.id);const c=card(grid,v?.name||pretty(owned.id),v?.artwork);if(state.selectedAvatarId===owned.id)c.append(element('p','Currently selected'));}
 if(state.availableStandardAvatars){
  a.append(element('p','Standard avatars available to select'));
  for(const v of state.availableStandardAvatars){const c=card(grid,v.label||pretty(v.id),'cartoon-'+v.id.replace(/^cartoon-/,'')+'.webp');
   if(state.selectedAvatarId===v.id)c.append(element('p','Currently selected'));}
 }
 if(state.selectedAvatarId&&!state.availableStandardAvatars&&!state.ownedAvatars?.some(a=>a.id===state.selectedAvatarId))
  a.append(element('p','Selected avatar: '+pretty(state.selectedAvatarId)));
 const link=element('a','Manage avatar in account settings');link.href='/account/settings.html';a.append(link);
}
export function renderAchievements(root,items,products){
 root.replaceChildren();const s=section(root,'Earned achievements');
 if(!items.length){s.append(element('p','No earned achievements yet.'));return;}
 for(const [name,entries] of groupItems(items,products)){s.append(element('h3',name));const grid=element('div');grid.className='ecosystem-grid';s.append(grid);
  for(const a of entries){const c=card(grid,a.title||a.key,a.artwork);c.append(element('p',a.description||''),element('p','Completed '+dateLabel(a.completedAt)),element('p',a.points==null?'Pearl reward unavailable':`${a.points} Pearls`));}}
}
export function renderStatistics(root,items,products){
 root.replaceChildren();const s=section(root,'Game statistics');if(!items.length){s.append(element('p','No game statistics yet.'));return;}
 for(const [name,entries] of groupItems(items,products)){s.append(element('h3',name));const list=element('dl');s.append(list);for(const v of entries){list.append(element('dt',v.title||pretty(v.statId||v.key)),element('dd',v.value));}}
}
