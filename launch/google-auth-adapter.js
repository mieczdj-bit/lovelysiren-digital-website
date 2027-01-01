import {initializeApp,getApps} from 'firebase/app';
import {getAuth,onAuthStateChanged,GoogleAuthProvider,signInWithPopup,signOut,getIdTokenResult} from 'firebase/auth';
const app=getApps().find(value=>value.name==='lovelysiren-company')||initializeApp(__GOOGLE_FIREBASE_CONFIG__,'lovelysiren-company');
const auth=getAuth(app);
export function observe(callback){
 let generation=0;
 return onAuthStateChanged(auth,async user=>{
  const current=++generation;
  if(!user){callback({kind:'signed-out'});return;}
  try{
   const token=await getIdTokenResult(user);
   if(current!==generation||auth.currentUser?.uid!==user.uid)return;
   if(token.signInProvider!=='google.com'){callback({kind:'google-required'});return;}
   callback({kind:'signed-in',user:{displayName:user.displayName||'',email:user.email||'',emailVerified:user.emailVerified===true}});
  }catch{if(current===generation)callback({kind:'error'});}
 },()=>callback({kind:'error'}));
}
export function login(){
 const provider=new GoogleAuthProvider();
 provider.setCustomParameters({prompt:'select_account'});
 return signInWithPopup(auth,provider);
}
export function logout(){return signOut(auth);}
