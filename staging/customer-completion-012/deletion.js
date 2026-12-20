import {GoogleAuthProvider,EmailAuthProvider,reauthenticateWithPopup,reauthenticateWithCredential,signOut} from 'firebase/auth';
import {auth,request} from './auth.js';
import {el} from './shared.js';
const storageKey='lsd-deletion-resume-v1';

async function resume(operation){
 for(let i=0;i<100;i++){
  const response=await fetch('/api/company/account.delete-resume.v1',{method:'POST',credentials:'omit',
   headers:{'Content-Type':'application/json'},body:JSON.stringify(operation),cache:'no-store',redirect:'error'});
  if(!response.ok)throw Error('Deletion needs recovery');
  const result=await response.json();
  if(result.state==='completed'){sessionStorage.removeItem(storageKey);await signOut(auth);return;}
  if(result.state==='partial')throw Error('Deletion needs recovery');
 }
 throw Error('Deletion needs recovery');
}
export function installDeletion(value){
 const card=document.querySelector('.lsd-settings .account-card'),main=document.querySelector('.lsd-settings');if(!card||!main)return;
 main.querySelector('#account-deletion')?.remove();
 const pending=!!sessionStorage.getItem(storageKey);
 if(!pending&&value?.profile?.deletionAllowed!==true)return;
 const section=el('section');section.id='account-deletion';section.append(el('h2','Delete account'));
 const status=el('p');status.setAttribute('role','status');
 const run=async button=>{
  button.disabled=true;status.textContent='Processing account deletion…';
  try{
   let operation=JSON.parse(sessionStorage.getItem(storageKey)||'null');
   if(!operation){
    const user=auth.currentUser;if(!user)throw Error();
    const info=await user.getIdTokenResult();
    if(info.signInProvider==='google.com')await reauthenticateWithPopup(user,new GoogleAuthProvider());
    else if(info.signInProvider==='password'){
     const password=el('input');password.type='password';password.autocomplete='current-password';
     password.setAttribute('aria-label','Current password');password.placeholder='Current password';
     section.insertBefore(password,status);password.focus();status.textContent='Enter your current password, then select Delete account again.';
     button.onclick=async()=>{
      if(!password.value)return;
      button.disabled=true;
      try{await reauthenticateWithCredential(user,EmailAuthProvider.credential(user.email,password.value));password.remove();await finish(user);}
      catch{password.value='';status.textContent='Unable to verify your sign-in. Please try again.';button.disabled=false;}
     };button.disabled=false;return;
    }else throw Error();
    await finish(user);return;
   }
   await resume(operation);location.replace('/account/sign-in.html');
  }catch{status.textContent='Unable to finish deletion. Please try again or contact support.';button.disabled=false;}
 };
 async function finish(user){
  await user.getIdToken(true);
  const result=await request('account.delete.v1',{confirm:true});
  const operation={operationId:result.operationId,secret:result.secret};
  sessionStorage.setItem(storageKey,JSON.stringify(operation));
  await resume(operation);location.replace('/account/sign-in.html');
 }
 const button=el('button',sessionStorage.getItem(storageKey)?'Resume deletion':'Delete account');
 button.type='button';button.className='account-menu-signout';
 button.onclick=()=>{if(sessionStorage.getItem(storageKey)||confirm('Permanently delete this account and its associated data? This cannot be undone.'))void run(button);};
 section.append(el('p','Deleting your account permanently removes your company account and associated data.'),button,status);
 (pending?main:card).append(section);
}
