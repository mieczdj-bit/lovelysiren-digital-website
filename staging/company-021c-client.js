import {initializeApp,getApps} from 'firebase/app';
import {getAuth,GoogleAuthProvider,EmailAuthProvider,signInWithPopup,linkWithCredential,signInWithEmailAndPassword,sendEmailVerification,sendPasswordResetEmail,signOut} from 'firebase/auth';
// Staging adapter only. Configuration must come from the registered company app.
// A separate named Firebase app prevents accidental reuse of an RTA Auth instance.
export function createCompanyClient({firebase,endpoint,fetchImpl=fetch}){
 if(firebase?.projectId!=='lovelysirendigital-4efeb'||!firebase.apiKey||!firebase.appId||!endpoint||new URL(endpoint).protocol!=='https:')throw Error('Company staging configuration required');
 const app=getApps().find(a=>a.name==='lovelysiren-company')||initializeApp(firebase,'lovelysiren-company'),auth=getAuth(app);
 async function call(route,body){
  if(!auth.currentUser)throw Error('Sign in first');
  const token=await auth.currentUser.getIdToken();
  const response=await fetchImpl(endpoint.replace(/\/$/,'')+'/'+route,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify(body)});
  const result=await response.json();if(!response.ok)throw Object.assign(Error(result.error||'temporarily-unavailable'),{code:result.error,status:response.status});return result;
 }
 return {
  signInGoogle:()=>signInWithPopup(auth,new GoogleAuthProvider()),
  enroll:policy=>call('identity.basic.v1',policy),
  resolve:()=>call('identity.resolve.v1',{}),
  prepareMembership:policy=>call('membership.prepare.v1',policy),
  async linkPassword(email,password){
   const user=auth.currentUser;if(!user||!user.providerData.some(p=>p.providerId==='google.com'))throw Error('Google sign-in required');
   await linkWithCredential(user,EmailAuthProvider.credential(email,password));
   if(!user.emailVerified)await sendEmailVerification(user);
  },
  async completeMembership(grant,email,password){
   const prior=auth.currentUser?.uid;
   const {user}=await signInWithEmailAndPassword(auth,email,password);
   if(!prior||user.uid!==prior){await signOut(auth);throw Error('Account mismatch');}
   return call('membership.complete.v1',{grant});
  },
  signInPassword:(email,password)=>signInWithEmailAndPassword(auth,email,password),
  resetPassword:email=>sendPasswordResetEmail(auth,email),
  signOut:()=>signOut(auth)
 };
}
