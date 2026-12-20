import {watchAccount} from './auth.js';
import {publicOrigin,validBridgeEvent} from './shared.js';
import {auth,request} from './auth.js';
import {signOut} from 'firebase/auth';
let nonce=null,latest=null,received=false;
function send(){
 if(!nonce||!received)return;
 const state=latest?.state;
 parent.postMessage({channel:'lsd-account-v1',nonce,type:'state',
  signedIn:!!state,name:state?.name||'',avatarId:state?.avatarId||null},publicOrigin);
}
const session=watchAccount(value=>{latest=value;send();});
window.addEventListener('message',async event=>{
 if(event.source!==parent||event.origin!==publicOrigin||event.data?.channel!=='lsd-account-v1')return;
 const n=event.data.nonce;
 if(typeof n!=='string'||!/^[a-f0-9-]{36}$/.test(n))return;
 if(event.data.type==='hello'){nonce=n;received=true;send();void session.refresh();return;}
 if(validBridgeEvent(event,parent,publicOrigin,nonce)&&event.data.type==='signout'){
  try{await signOut(auth);}finally{send();}
 }
 if(validBridgeEvent(event,parent,publicOrigin,nonce)&&event.data.type==='road-trip-page'&&latest?.state){
  // The server independently checks the award permission and deduplicates it.
  try{const summary=await request('customer.ecosystem-read.v1',{section:'summary'},latest.signal);
   if(summary.capabilities?.websiteAchievements)await request('customer.website-visit.v1',
    {event:'game-page',product:'road-trip-arcade'},latest.signal);
  }catch{/* Public navigation remains available when account services are unavailable. */}
 }
});
