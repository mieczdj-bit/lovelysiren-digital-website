import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(new URL('../functions/package.json',import.meta.url));
const {initializeApp:initAdmin,deleteApp:deleteAdmin}=require('firebase-admin/app');
const {getAuth:adminAuth}=require('firebase-admin/auth');
import {initializeApp,deleteApp} from 'firebase/app';
import {getAuth,connectAuthEmulator,signInWithEmailAndPassword,sendEmailVerification,applyActionCode,
 sendPasswordResetEmail,confirmPasswordReset,signInWithCredential,GoogleAuthProvider,EmailAuthProvider,
 linkWithCredential,signOut,reload} from 'firebase/auth';

const project='demo-lsd-company-009',host='127.0.0.1:19109';
if(process.env.FIREBASE_AUTH_EMULATOR_HOST!==host||!process.env.GCLOUD_PROJECT?.startsWith('demo-'))
 throw Error('Isolated Auth emulator required');
const admin=initAdmin({projectId:project});
const apps=[];
function client(name){
 const app=initializeApp({projectId:project,apiKey:'demo-key',authDomain:project+'.firebaseapp.com'},name);
 apps.push(app);const auth=getAuth(app);connectAuthEmulator(auth,'http://'+host,{disableWarnings:true});return auth;
}
async function code(email,type){
 const r=await fetch('http://'+host+'/emulator/v1/projects/'+project+'/oobCodes');
 const result=await r.json();const item=result.oobCodes.findLast(v=>v.email===email&&v.requestType===type);
 assert.ok(item,'emulator action code required');return item.oobCode;
}
function google(sub,email){
 const b=v=>Buffer.from(JSON.stringify(v)).toString('base64url');
 const jwt=b({alg:'none',typ:'JWT'})+'.'+b({sub,email,email_verified:true,name:'Test Player'})+'.';
 return GoogleAuthProvider.credential(jwt);
}
test('password registration, verification, recovery, cross-device and provider linking',async()=>{
 const email='password-player@example.test',password='long initial password';
 const created=await adminAuth(admin).createUser({email,password,emailVerified:false});
 const a=client('device-a'),b=client('device-b');
 const signed=await signInWithEmailAndPassword(a,email,password);
 assert.equal(signed.user.uid,created.uid);assert.equal(signed.user.emailVerified,false);
 await sendEmailVerification(signed.user);await applyActionCode(a,await code(email,'VERIFY_EMAIL'));
 await reload(signed.user);assert.equal(signed.user.emailVerified,true);
 await sendPasswordResetEmail(a,email);await confirmPasswordReset(a,await code(email,'PASSWORD_RESET'),'long replacement password');
 await signOut(a);
 const again=await signInWithEmailAndPassword(b,email,'long replacement password');assert.equal(again.user.uid,created.uid);
 await linkWithCredential(again.user,google('12345678901234567890',email));
 await signOut(b);
 const linked=await signInWithCredential(b,google('12345678901234567890',email));
 assert.equal(linked.user.uid,created.uid);
});
test('Google-first password linking preserves the Firebase UID',async t=>{
 const a=client('google-device'),email='google-player@example.test';
 const first=await signInWithCredential(a,google('22345678901234567890',email));
 const response=await fetch('http://'+host+'/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo-key',{
  method:'POST',headers:{'Content-Type':'application/json'},
  body:JSON.stringify({idToken:await first.user.getIdToken(),email,password:'long linked password',returnSecureToken:true})
 });
 const result=await response.json();
 // The Auth emulator currently rejects its own user's existing email in
 // signUp before processing idToken. Production acceptance must verify this
 // documented Identity Platform linking flow.
 if(response.status===400&&result.error?.message==='EMAIL_EXISTS'){
  assert.equal((await adminAuth(admin).getUser(first.user.uid)).email,email);
  t.skip('Auth emulator rejects same-email signUp linking; live controlled verification required');return;
 }
 assert.equal(response.status,200);assert.equal(result.localId,first.user.uid);
 await signOut(a);
 const next=await signInWithEmailAndPassword(a,email,'long linked password');assert.equal(next.user.uid,first.user.uid);
});
test.after(async()=>{for(const app of apps)await deleteApp(app);await deleteAdmin(admin);});
