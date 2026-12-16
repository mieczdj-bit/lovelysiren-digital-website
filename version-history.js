/** Render published history from a trusted public adapter. No endpoint is enabled here. */
export function renderVersionHistory(root, entries = [], {loadPage, next = null} = {}) {
  root.replaceChildren();
  const details=document.createElement('details'),heading=document.createElement('summary');
  heading.textContent='Version History';details.append(heading);details.open=true;
  const list=document.createElement('div');list.className='version-history-list';list.tabIndex=0;
  list.setAttribute('aria-label','Release history');
  const seen=new Set();let first=true, cursor=next, loading=false, controls=null;
  function append(items){
    for(const e of items.filter(e=>e.status==='published').sort((a,b)=>b.date.localeCompare(a.date))){
      const key=e.id||[e.platform,e.version,e.date].join(':');if(seen.has(key))continue;seen.add(key);
      const item=document.createElement('details'),label=document.createElement('summary');
      item.open=first;first=false;label.textContent='Version '+e.version+' · '+e.date+' · '+e.platform;item.append(label);
      for(const line of [e.title,e.summary,...(e.features||[]),...(e.improvements||[]),...(e.fixes||[]),...(e.notes||[])]){
        if(!line)continue;const p=document.createElement('p');p.textContent=line;item.append(p);
      }
      list.insertBefore(item,controls);
    }
  }
  append(entries);
  if(!seen.size&&!cursor){const p=document.createElement('p');p.textContent='No public releases yet.';list.append(p);}
  if(loadPage&&cursor){
    const button=document.createElement('button');button.type='button';button.textContent='Load older releases';
    const message=document.createElement('p');message.setAttribute('role','status');
    button.onclick=async()=>{if(loading||!cursor)return;loading=true;button.disabled=true;
      try{const page=await loadPage(cursor);append(page.items);cursor=page.next;button.hidden=!cursor;message.textContent=cursor?'':'All releases loaded.';}
      catch{message.textContent='Could not load older releases. Try again.';}
      finally{loading=false;button.disabled=false;}
    };controls=button;list.append(button,message);
  }
  details.append(list);root.append(details);
}
const root=typeof document!=='undefined'&&document.querySelector('[data-version-history]');
if(root){
 renderVersionHistory(root);
 // A separately approved public endpoint can be configured per product.
 const endpoint=root.dataset.historyEndpoint,product=root.dataset.product;
 if(endpoint&&product){
  const loadPage=async cursor=>{const url=new URL(endpoint,location.href);url.searchParams.set('product',product);
   if(cursor)url.searchParams.set('cursor',JSON.stringify(cursor));
   const response=await fetch(url,{credentials:'omit'});if(!response.ok)throw Error('History unavailable');return response.json();};
  loadPage().then(page=>renderVersionHistory(root,page.items,{loadPage,next:page.next})).catch(()=>{});
 }
}
