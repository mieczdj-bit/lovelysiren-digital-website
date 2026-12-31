import {initializeApp,getApps} from 'firebase/app';
import {getAuth,onIdTokenChanged,signOut} from 'firebase/auth';
import {customerName,renderNavigation} from './shared.js';
const app=getApps().find(a=>a.name==='lovelysiren-company')||initializeApp(__FIREBASE_PUBLIC__,'lovelysiren-company');
export const auth=getAuth(app);
const changes=typeof BroadcastChannel==='function'?new BroadcastChannel('lsd-account-profile-v1'):null;
export function notifyProfileChanged(){changes?.postMessage({type:'changed'});}
export async function request(route,body={},signal) {
 const user=auth.currentUser;if(!user)throw Error('Sign in required');
 const token=await user.getIdToken();
 if(auth.currentUser?.uid!==user.uid||signal?.aborted)throw Error('Account changed');
 const response=await fetch('/api/company/'+route,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},
  body:JSON.stringify(body),credentials:'omit',cache:'no-store',redirect:'error',signal});
 if(response.status===401&&auth.currentUser?.uid===user.uid){await signOut(auth);throw Error('Session expired');}
 if(!response.ok)throw Error('Account request unavailable');
 const result=await response.json();
 if(auth.currentUser?.uid!==user.uid)throw Error('Account changed');
 return result;
}
export function watchAccount(onChange=()=>{}) {
 let generation=0,controller,lastCheck=0;
 const clear=(phase='loading')=>{generation++;controller?.abort();controller=new AbortController();
  renderNavigation(null,logout);
  const summary=document.querySelector('.header-controls .account summary'),list=document.querySelector('.header-controls .account .account-list');
  if(phase!=='signed-out'&&summary&&list){summary.textContent=phase==='loading'?'Loading account…':'Account unavailable';summary.setAttribute('aria-label',summary.textContent);list.replaceChildren();}
  onChange({phase});return generation;};
 const logout=async()=>{clear('signed-out');await signOut(auth);};
 const load=async user=>{
  const current=clear(user?'loading':'signed-out');
  if(!user)return;
  try{
   const profile=await request('profile.read.v1',{},controller.signal);
   if(current!==generation||auth.currentUser?.uid!==user.uid)return;
   const state={signedIn:true,name:customerName(profile),avatarId:profile.selectedAvatarId};
   renderNavigation(state,logout);onChange({state,profile,signal:controller.signal});
  }catch{if(current===generation){clear('error');onChange({error:true,phase:'error'});}}
 };
 const refresh=async()=>{
  const user=auth.currentUser;
  if(!user||Date.now()-lastCheck<60000)return;
  lastCheck=Date.now();
  try{await user.getIdToken(true);if(auth.currentUser?.uid===user.uid)await load(user);}
  catch(error){
   if(auth.currentUser?.uid!==user.uid)return;
   if(['auth/user-token-expired','auth/invalid-user-token','auth/user-disabled'].includes(error?.code)){
    clear('signed-out');await signOut(auth);
   }else{clear('error');onChange({error:true,phase:'error'});}
  }
 };
 onIdTokenChanged(auth,user=>{void load(user);});
 const reload=()=>load(auth.currentUser);
 if(changes)changes.addEventListener('message',event=>{if(event.data?.type==='changed')void reload();});
 window.addEventListener('pagehide',()=>clear('loading'));
 window.addEventListener('pageshow',event=>{if(event.persisted){lastCheck=0;void refresh();}});
 window.addEventListener('focus',()=>{void refresh();});
 return {logout,clear,refresh,reload};
}
