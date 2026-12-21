import {createUniversalClient} from '../company-009-client.js';
import {renderAvatarGallery} from './avatar-gallery.js';
import {DELETION_STORAGE_KEY,validDeletionOperation,finishDeletion} from './deletion-flow.js';
import {getApps} from 'firebase/app';
import {getAuth,GoogleAuthProvider,signInWithPopup,createUserWithEmailAndPassword,sendEmailVerification,reload} from 'firebase/auth';
const config=__CUSTOMER_CONFIG__,client=createUniversalClient(config);
const auth=getAuth(getApps().find(a=>a.name==='lovelysiren-company'));
const el=id=>document.getElementById(id),say=s=>{if(el('form-message'))el('form-message').textContent=s};
const go=page=>location.assign(page),values=form=>Object.fromEntries(new FormData(form));
const details=f=>({firstName:f.firstName,lastName:f.lastName,birthDate:f.birthDate,accepted:f.accepted==='on',...client.policyVersions});
const run=fn=>async e=>{e?.preventDefault();try{say('');await fn(e);}catch(error){
 say(error.code==='auth/email-already-in-use'?'An account already uses this email. Sign in or use password recovery.':
  'Unable to continue. Check your invitation, account and current enrollment approval.');}};
const on=(id,event,fn)=>{if(el(id))el(id).addEventListener(event,run(fn));};
async function google(){const provider=new GoogleAuthProvider();provider.setCustomParameters({prompt:'select_account'});await signInWithPopup(auth,provider);}
async function destination(){
 try{await client.resolve();go('index.html');}catch{go('verify-email.html');}
}
on('google','click',async()=>{
 await google();
 try{await client.resolve();go('index.html');}
 catch(error){
  if(error.code==='not-authorized'||error.code==='missing-company-account'){
   go('create.html?google-setup=1');return;
  }
  throw error;
 }
});
if(el('google-details')&&new URLSearchParams(location.search).get('google-setup')==='1')void (async()=>{
 try{
  const user=await client.restore();
  if(!user||!user.emailVerified||!user.providerData.some(p=>p.providerId==='google.com'))return;
  el('google-details').hidden=false;
  el('google').hidden=true;
  if(el('password-register'))el('password-register').hidden=true;
  document.querySelectorAll('.account-or').forEach(node=>node.hidden=true);
  say('Complete your account details and review the policies to continue.');
 }catch{say('Please sign in with Google again to continue.');}
})();
on('google-details','submit',async()=>{await client.enroll(details(values(el('google-details'))));go('index.html');});
on('password-register','submit',async()=>{
 const f=values(el('password-register'));
 if(f.password!==f.confirmPassword||f.password.length<15||f.password.length>128)throw Error('Invalid password');
 const r=await fetch(config.endpoint+'/registration.prepare.v1',{method:'POST',headers:{'Content-Type':'application/json'},
  body:JSON.stringify({email:f.email,invitation:f.invitation,...details(f)}),credentials:'omit',cache:'no-store',redirect:'error'});
 if(!r.ok)throw Error('Registration denied');
 const {user}=await createUserWithEmailAndPassword(auth,f.email,f.password);
 await sendEmailVerification(user);el('password-register').reset();go('verify-email.html');
});
on('password-login','submit',async()=>{const f=values(el('password-login'));await client.signInPassword(f.email,f.password);await destination();});
on('check','click',async()=>{
 await client.restore();
 const user=auth.currentUser;if(!user){say('Sign in first to check verification.');return;}
 await reload(user);await user.getIdToken(true);
 if(!user.emailVerified){say('Email verification is still pending.');return;}
 try{await client.enroll({});go('index.html');}
 catch{el('verification-details').hidden=false;say('Complete your account details.');}
});
on('verification-details','submit',async()=>{await client.enroll(details(values(el('verification-details'))));go('index.html');});
on('resend','click',async()=>{if(!auth.currentUser)throw Error();await sendEmailVerification(auth.currentUser);say('Verification email requested.');});
on('reset','submit',async()=>{await client.resetPassword(values(el('reset')).email);say('If the account exists, a reset email was requested.');});
on('logout','click',async()=>{await client.signOut();go('sign-in.html');});
on('display','submit',async()=>{await client.updateProfile(values(el('display')).displayName);say('Profile saved.');});
on('upgrade','submit',async()=>{
 const f=values(el('upgrade')),p=await client.prepareMembership({accepted:f.accepted==='on',...client.policyVersions});
 if(p.grant){await client.linkPassword(f.upgradeEmail,f.upgradePassword);await client.completePasswordUpgrade(p.grant,f.upgradeEmail,f.upgradePassword);}
 say('Full membership confirmed.');el('upgrade').reset();
});
let pendingDeletion=null,deletionMethod=null,deletionBusy=false;
if(el('delete-recovery')){
 try{const saved=JSON.parse(sessionStorage.getItem(DELETION_STORAGE_KEY)||'null');if(validDeletionOperation(saved))pendingDeletion=saved;}catch{}
 const showRecovery=()=>{el('delete-recovery').hidden=!pendingDeletion;};
 const saveRecovery=operation=>{
  if(!validDeletionOperation(operation))throw Error('Invalid deletion response');
  pendingDeletion={operationId:operation.operationId,secret:operation.secret};
  try{sessionStorage.setItem(DELETION_STORAGE_KEY,JSON.stringify(pendingDeletion));}catch{}
  showRecovery();
 };
 const finish=async()=>{
  if(!pendingDeletion||deletionBusy)return;
  deletionBusy=true;el('delete-retry').disabled=true;
  try{
   const state=await finishDeletion(pendingDeletion,operation=>client.resumeDeletion(operation));
   if(state==='completed'){
    pendingDeletion=null;try{sessionStorage.removeItem(DELETION_STORAGE_KEY);}catch{}
    showRecovery();el('delete-section').hidden=true;
    try{await client.signOut();}catch{}
    say('Your company account deletion is complete.');
   }else say('Deletion is still in progress. Keep this tab open and continue when ready.');
  }catch{say('Deletion could not finish. Keep this tab open and try again.');}
  finally{deletionBusy=false;el('delete-retry').disabled=false;}
 };
 showRecovery();
 on('delete-retry','click',finish);
 on('delete-form','submit',async()=>{
  if(!deletionMethod||!el('delete-confirm').checked||pendingDeletion)return;
  el('delete-form').querySelector('button').disabled=true;
  try{
   await client.reauthenticateForDeletion(deletionMethod,el('deletePassword').value);
   const operation=await client.deleteAccount();saveRecovery(operation);el('delete-form').reset();
   el('delete-section').hidden=true;await finish();
  }catch(error){say(error.code==='controlled-player-protected'?'This account is protected from deletion.':'Deletion could not start. Confirm your sign-in and try again.');}
  finally{el('deletePassword').value='';el('delete-form').querySelector('button').disabled=false;}
 });
}
if(el('identity'))void (async()=>{
 try{await client.restore();const p=await client.readProfile();el('identity').textContent=p.companyUsername+' · '+p.lovelySirenId+' · '+p.membership;
  el('display-name').textContent=p.displayName;el('profile').hidden=false;
 }catch{el('identity').textContent='Sign in to view your account.';}
})();
if(el('display'))void (async()=>{try{await client.restore();const p=await client.readProfile();el('display').elements.displayName.value=p.displayName;
 renderAvatarGallery({root:el('avatar'),grid:el('avatar-options'),status:el('avatar-status'),avatars:p.avatars||[],selected:p.selectedAvatarId,save:id=>client.updateAvatar(id)});
 el('upgrade').hidden=p.membership==='full';
 if(p.deletionAllowed===true){
  deletionMethod=await client.deletionMethod();
  el('delete-password-field').hidden=deletionMethod!=='password';
  el('deletePassword').disabled=deletionMethod!=='password';
  el('delete-section').hidden=!!pendingDeletion;
 }
 }catch{el('avatar').hidden=true;say('Sign in to manage your account.');}})();
