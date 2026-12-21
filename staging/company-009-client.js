import {createCompanyClient} from './company-021c-client.js';
import {getApps} from 'firebase/app';
import {getAuth,EmailAuthProvider,GoogleAuthProvider,signInWithEmailAndPassword,sendEmailVerification,
 reload,linkWithPopup,reauthenticateWithPopup,reauthenticateWithCredential,getAdditionalUserInfo,getIdTokenResult} from 'firebase/auth';

export function createUniversalClient(config){
 const base=createCompanyClient(config),auth=getAuth(getApps().find(a=>a.name==='lovelysiren-company'));
 async function call(path,body={},authenticated=true){
  const headers={'Content-Type':'application/json'};
  if(authenticated){if(!auth.currentUser)throw Error('Sign in first');headers.Authorization='Bearer '+await auth.currentUser.getIdToken(true);}
  const r=await (config.fetchImpl||fetch)(config.endpoint.replace(/\/$/,'')+'/'+path,{
   method:'POST',headers,body:JSON.stringify(body),credentials:'omit',cache:'no-store',redirect:'error'});
  const data=await r.json();if(!r.ok)throw Object.assign(Error(data.error||'temporarily-unavailable'),{code:data.error,status:r.status});return data;
 }
 return {...base,
  async deletionMethod(){
   const user=auth.currentUser;if(!user)throw Error('Sign in first');
   const provider=(await getIdTokenResult(user)).signInProvider;
   if(!['google.com','password'].includes(provider))throw Error('Unsupported sign-in method');
   return provider;
  },
  async reauthenticateForDeletion(method,password){
   const user=auth.currentUser;if(!user)throw Error('Sign in first');
   const uid=user.uid;
   if(method==='google.com'){
    const provider=new GoogleAuthProvider();provider.setCustomParameters({prompt:'select_account'});
    await reauthenticateWithPopup(user,provider);
   }else if(method==='password'&&user.email&&password){
    await reauthenticateWithCredential(user,EmailAuthProvider.credential(user.email,password));
   }else throw Error('Reauthentication required');
   if(auth.currentUser?.uid!==uid)throw Error('Account mismatch');
   await user.getIdToken(true);
  },
  async linkPassword(email,password){
   const user=auth.currentUser;if(!user||user.email?.toLowerCase()!==String(email).toLowerCase())throw Error('Use the current account email.');
   if(user.providerData.some(p=>p.providerId==='password'))
    return reauthenticateWithCredential(user,EmailAuthProvider.credential(email,password));
   const token=await user.getIdToken(true);
   // Identity Platform supports this linking endpoint with email enumeration
   // protection enabled. Keep the returned tokens out of logs and storage.
   const response=await fetch('https://identitytoolkit.googleapis.com/v1/accounts:signUp?key='+encodeURIComponent(config.firebase.apiKey),{
    method:'POST',headers:{'Content-Type':'application/json'},credentials:'omit',redirect:'error',
    body:JSON.stringify({idToken:token,email,password,returnSecureToken:true})
   });
   const result=await response.json();
   if(!response.ok||result.localId!==user.uid)throw Error('Password linking could not be confirmed.');
   const signed=await signInWithEmailAndPassword(auth,email,password);
   if(signed.user.uid!==user.uid)throw Error('Account mismatch.');
   if(!signed.user.emailVerified)await sendEmailVerification(signed.user);
  },
  async signInGoogle(){const result=await base.signInGoogle();const profile=getAdditionalUserInfo(result)?.profile;
   return {firstName:typeof profile?.given_name==='string'?profile.given_name:'',lastName:typeof profile?.family_name==='string'?profile.family_name:''};},
  async restore(){await auth.authStateReady();return auth.currentUser;},
  async registerPassword(fields){
   await call('registration.password.v1',fields,false);
   const {user}=await signInWithEmailAndPassword(auth,fields.email,fields.password);
   await call('registration.resend.v1');await sendEmailVerification(user);
   return {state:'verification-pending'};
  },
  async verification(resend=false){
   const user=auth.currentUser;if(!user)throw Error('Sign in first');
   await reload(user);await user.getIdToken(true);
   const result=await call(resend?'registration.resend.v1':'registration.status.v1');
   if(resend&&result.state==='verification-pending'&&!user.emailVerified)await sendEmailVerification(user);
   return result;
  },
  async linkGoogle(password){
   const user=auth.currentUser;if(!user||!user.email)throw Error('Sign in first');
   const uid=user.uid;
   await reauthenticateWithCredential(user,EmailAuthProvider.credential(user.email,password));
   const {grant}=await call('provider.google-prepare.v1');
   if(!user.providerData.some(p=>p.providerId==='google.com'))await linkWithPopup(user,new GoogleAuthProvider());
   await reauthenticateWithPopup(user,new GoogleAuthProvider());
   if(auth.currentUser?.uid!==uid)throw Error('Account mismatch');
   return call('provider.google-complete.v1',{grant});
  },
  async completePasswordUpgrade(grant,email,password){
   const user=auth.currentUser;if(!user)throw Error('Sign in first');
   await reauthenticateWithCredential(user,EmailAuthProvider.credential(email,password));
   return call('membership.complete.v1',{grant});
  }
 };
}
