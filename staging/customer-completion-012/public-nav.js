import {accountOrigin,renderNavigation,validBridgeEvent} from './shared.js';
const nonce=crypto.randomUUID(),frame=document.createElement('iframe');
frame.hidden=true;frame.title='Account session';frame.src=accountOrigin+'/account/session-bridge.html';
function send(type){frame.contentWindow?.postMessage({channel:'lsd-account-v1',nonce,type},accountOrigin);}
renderNavigation(null,()=>{});
window.addEventListener('message',event=>{
 if(!validBridgeEvent(event,frame.contentWindow,accountOrigin,nonce)||event.data.type!=='state')return;
 const d=event.data,signedIn=d.signedIn===true&&typeof d.name==='string'&&d.name.length>0&&d.name.length<=40;
 renderNavigation(signedIn?{signedIn:true,name:d.name,avatarId:d.avatarId}:null,async()=>{
  renderNavigation(null,()=>{});send('signout');
 });
 if(signedIn&&location.pathname==='/games/road-trip-arcade.html')send('road-trip-page');
});
frame.onload=()=>send('hello');document.body.append(frame);
window.addEventListener('pageshow',()=>send('hello'));
document.addEventListener('visibilitychange',()=>{if(!document.hidden)send('hello');});
