import {createUniversalClient} from '../company-009-client.js';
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
 if(el('google-details')){el('google-details').hidden=false;say('Complete the account details and policy acceptance.');}
 else await destination();
});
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
on('avatar','submit',async()=>{await client.updateAvatar(values(el('avatar')).avatarId);say('Avatar saved.');});
on('upgrade','submit',async()=>{
 const f=values(el('upgrade')),p=await client.prepareMembership({accepted:f.accepted==='on',...client.policyVersions});
 if(p.grant){await client.linkPassword(f.upgradeEmail,f.upgradePassword);await client.completePasswordUpgrade(p.grant,f.upgradeEmail,f.upgradePassword);}
 say('Full membership confirmed.');el('upgrade').reset();
});
if(el('identity'))void (async()=>{
 try{await client.restore();const p=await client.readProfile();el('identity').textContent=p.companyUsername+' · '+p.lovelySirenId+' · '+p.membership;
  el('display-name').textContent=p.displayName;el('profile').hidden=false;
 }catch{el('identity').textContent='Sign in to view your account.';}
})();
if(el('display'))void (async()=>{try{await client.restore();const p=await client.readProfile();el('display').elements.displayName.value=p.displayName;
 for(const id of p.avatarIds||[]){const option=document.createElement('option');option.value=id;option.textContent=id;el('avatar-id').append(option);}
 el('avatar-id').value=p.selectedAvatarId;el('avatar').hidden=!el('avatar-id').options.length;el('upgrade').hidden=p.membership==='full';
 }catch{el('avatar').hidden=true;say('Sign in to manage your account.');}})();
