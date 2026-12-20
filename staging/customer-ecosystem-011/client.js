import {initializeApp,getApps} from 'firebase/app';
import {getAuth,onAuthStateChanged} from 'firebase/auth';
import {createDashboard} from './controller.js';
const config=__FIREBASE_PUBLIC__;
const app=getApps().find(a=>a.name==='lovelysiren-company')||initializeApp(config,'lovelysiren-company');
const auth=getAuth(app),root=document.querySelector('#ecosystem'),status=document.querySelector('#status');
async function call(route,body,signal){
 const user=auth.currentUser;if(!user)throw Error('Sign in required');
 const token=await user.getIdToken();
 if(signal.aborted||auth.currentUser?.uid!==user.uid)throw Error('Account changed');
 const response=await fetch('/api/company/'+route,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},
  body:JSON.stringify(body),credentials:'omit',cache:'no-store',redirect:'error',signal});
 if(!response.ok)throw Error('Service unavailable');
 return response.json();
}
const dashboard=createDashboard(root,status,call);
const refresh=document.querySelector('#refresh'),signin=document.querySelector('#signin');
onAuthStateChanged(auth,user=>{
 dashboard.clear();refresh.hidden=!user;signin.hidden=!!user;
 if(user)void dashboard.load();else status.textContent='Sign in to view your ecosystem.';
});
refresh.onclick=()=>{if(auth.currentUser)void dashboard.load();};
