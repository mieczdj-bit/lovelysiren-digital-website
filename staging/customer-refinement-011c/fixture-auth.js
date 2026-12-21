// Browser test adapter only. Never included in a production build.
import {renderNavigation} from './shared.js';
let listener,controller,selected='cartoon-1';
export const auth={currentUser:null};
export function watchAccount(fn){listener=fn;switchAccount(window.__fixtureSignedIn===false?null:'A');return {logout:async()=>switchAccount(null),reload:async()=>switchAccount(auth.currentUser?.uid)};}
export function notifyProfileChanged(){}
function switchAccount(id){
 controller?.abort();controller=new AbortController();auth.currentUser=id?{uid:id}:null;
 const profile=id?{companyUsername:id==='A'?'HarborFinch':'MoonOtter',displayName:'Chosen name',selectedAvatarId:selected,
  avatars:Array.from({length:16},(_,i)=>({id:'cartoon-'+(i+1),kind:'standard',label:'Cartoon portrait '+(i+1)}))}:null;
 renderNavigation(id?{signedIn:true,name:profile.companyUsername,avatarId:profile.selectedAvatarId}:null,async()=>switchAccount(null));
 listener(id?{profile,state:{signedIn:true,name:profile.companyUsername,avatarId:profile.selectedAvatarId},signal:controller.signal}:null);
}
window.__switchAccount=switchAccount;
export async function request(route,body,signal){
 const id=auth.currentUser?.uid;if(!id)throw Error('Signed out');
 if(route==='profile.update.v1'){selected=body.selectedAvatarId;return {selectedAvatarId:selected};}
 if(route==='customer.ecosystem-read.v1'){
  if(body.section==='summary')return {balance:0,ownedAvatars:[{id:selected}],selectedAvatarId:selected,products:[]};
  if(window.__fixtureDelay)await new Promise(r=>setTimeout(r,350));
  if(signal.aborted)throw Error('Account changed');
  return {items:[],next:null};
 }
 if(route==='portal.mail.v1')return {messages:[],hasMore:false};
 throw Error('Unexpected request');
}
