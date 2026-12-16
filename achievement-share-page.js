const status=document.querySelector('#share-status'),content=document.querySelector('#share-content');
const share=new URL(location.href).searchParams.get('share');
// Remove the capability from the visible URL after reading it.
if(share)history.replaceState(null,'',location.pathname);
// Deployment must supply the approved public read endpoint. No endpoint is enabled here.
const endpoint=document.querySelector('meta[name="achievement-share-endpoint"]')?.content;
if(!share||!/^[-A-Za-z0-9_]{43}$/.test(share)||!endpoint){status.textContent='This shared achievement is unavailable.';}
else{
 try{
  const url=new URL(endpoint);if(url.protocol!=='https:')throw Error();
  url.pathname=url.pathname.replace(/\/$/,'')+'/achievement-share.v1';url.searchParams.set('share',share);
  const r=await fetch(url,{credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store'});if(!r.ok)throw Error();
  const v=await r.json();document.querySelector('#share-title').textContent=v.title;
  document.querySelector('#share-origin').textContent='Origin: '+v.origin;document.querySelector('#share-description').textContent=v.description;
  if(v.artwork&&/^[a-z0-9-]+\.(svg|webp)$/.test(v.artwork))document.querySelector('#share-art').src=(document.querySelector('meta[name="achievement-art-base"]')?.content||'staging/customer-portal/art/')+v.artwork;
  else document.querySelector('#share-art').hidden=true;
  content.hidden=false;status.textContent='Shared by a LovelySiren player.';
 }catch{status.textContent='This shared achievement is unavailable.';}
}
