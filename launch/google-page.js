import {observe,login,logout} from './google-auth-adapter.js';
const status=document.querySelector('#google-status');
const signIn=document.querySelector('#google-sign-in');
const signOut=document.querySelector('#google-sign-out');
const profile=document.querySelector('#google-profile');
const name=document.querySelector('#google-name');
const email=document.querySelector('#google-email');
const verification=document.querySelector('#google-verification');
let busy=false;
function render(state){
 profile.hidden=true;name.textContent='';email.textContent='';verification.textContent='';
 signIn.hidden=false;signOut.hidden=true;
 if(state.kind==='signed-in'){
  profile.hidden=false;name.textContent=state.user.displayName||'Google account';
  email.textContent=state.user.email||'Email unavailable';
  verification.textContent=state.user.email?state.user.emailVerified?'Verified email':'Email verification unavailable':'';
  status.textContent='Signed in with Google.';signIn.hidden=true;signOut.hidden=false;
 }else status.textContent=state.kind==='loading'?'Checking Google sign-in…':state.kind==='error'?'Google sign-in is unavailable. Check your connection and try again.':state.kind==='google-required'?'Continue with Google to sign in to this website.':'Sign in with your Google account.';
}
async function run(action){
 if(busy)return;busy=true;signIn.disabled=true;signOut.disabled=true;
 try{await action();}
 catch(error){
  const messages={'auth/popup-blocked':'Allow the Google sign-in popup and try again.','auth/popup-closed-by-user':'Google sign-in was closed. Try again when ready.','auth/network-request-failed':'Could not reach Google. Check your connection and try again.','auth/admin-restricted-operation':'Google sign-in is restricted by the account service. Contact support.'};
  status.textContent=Object.hasOwn(messages,error?.code)?messages[error.code]:'Could not complete Google sign-in. Please try again.';
 }finally{busy=false;signIn.disabled=false;signOut.disabled=false;}
}
render({kind:'loading'});
observe(render);
signIn.addEventListener('click',()=>void run(login));
signOut.addEventListener('click',()=>void run(logout));
