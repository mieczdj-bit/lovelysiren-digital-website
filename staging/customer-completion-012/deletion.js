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
  if(result.state==='completed'){
   await signOut(auth);
   sessionStorage.removeItem(storageKey);
   location.replace('/account/sign-in.html');
   return;
  }
  if(result.state==='partial')throw Error('Deletion needs recovery');
 }
 throw Error('Deletion needs recovery');
}

export function installDeletion(value){
 const card=document.querySelector('.lsd-settings .account-card'),main=document.querySelector('.lsd-settings');
 if(!card||!main)return;
 main.querySelector('#account-deletion')?.remove();
 const pending=!!sessionStorage.getItem(storageKey);
 if(!pending&&value?.profile?.deletionAllowed!==true)return;
 const section=el('section');section.id='account-deletion';section.append(el('h2','Delete account'));
 section.append(el('p','Deleting your account permanently removes your company account and associated data.'));
 const status=el('p');status.setAttribute('role','status');
 const action=el('button',pending?'Resume deletion':'Delete account');
 action.type='button';action.className='account-menu-signout';
 section.append(action,status);
 async function resumePending(){
  action.disabled=true;status.textContent='Processing account deletion…';
  try{await resume(JSON.parse(sessionStorage.getItem(storageKey)));}
  catch{status.textContent='Deletion could not finish. Select Resume deletion to retry.';action.textContent='Resume deletion';action.disabled=false;}
 }
 if(pending){action.onclick=()=>void resumePending();(main).append(section);return;}
 action.onclick=async()=>{
  const user=auth.currentUser;if(!user){status.textContent='Sign in to continue.';return;}
  action.disabled=true;status.textContent='Checking sign-in method…';
  try{
   const info=await user.getIdTokenResult();
   const form=el('form'),label=el('label'),check=el('input');
   check.type='checkbox';check.required=true;
   label.append(check,document.createTextNode(' I understand this permanently deletes my company account.'));
   let password;
   if(info.signInProvider==='password'){
    password=el('input');password.type='password';password.autocomplete='current-password';
    password.placeholder='Current password';password.setAttribute('aria-label','Current password');password.required=true;
    form.append(password);
   }else if(info.signInProvider!=='google.com')throw Error();
   const confirm=el('button','Permanently delete account'),cancel=el('button','Cancel');
   confirm.type='submit';confirm.className='account-menu-signout';cancel.type='button';
   form.append(label,confirm,cancel);section.insertBefore(form,status);
   action.hidden=true;status.textContent='Confirm the details below to continue.';
   cancel.onclick=()=>{form.remove();action.hidden=false;action.disabled=false;status.textContent='Deletion canceled.';};
   form.onsubmit=async event=>{
    event.preventDefault();confirm.disabled=true;cancel.disabled=true;status.textContent='Verifying sign-in…';
    try{
     if(auth.currentUser?.uid!==user.uid)throw Error();
     if(password)await reauthenticateWithCredential(user,EmailAuthProvider.credential(user.email,password.value));
     else await reauthenticateWithPopup(user,new GoogleAuthProvider());
    }catch{
     if(password)password.value='';status.textContent='Unable to verify sign-in. Please try again.';
     confirm.disabled=false;cancel.disabled=false;return;
    }
    try{
     if(password)password.value='';
     await user.getIdToken(true);
     const result=await request('account.delete.v1',{confirm:true});
     sessionStorage.setItem(storageKey,JSON.stringify({operationId:result.operationId,secret:result.secret}));
     form.remove();action.hidden=false;action.textContent='Resume deletion';action.disabled=false;
     await resumePending();
    }catch{
     status.textContent='Unable to start deletion. Please try again.';
     confirm.disabled=false;cancel.disabled=false;
    }
   };
   password?.focus();
  }catch{status.textContent='Unable to check sign-in. Please try again.';action.disabled=false;}
 };
 card.append(section);
}
