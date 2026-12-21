import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
if(process.env.FIRESTORE_EMULATOR_HOST!=='127.0.0.1:18080'||process.env.FIREBASE_AUTH_EMULATOR_HOST!=='127.0.0.1:19109')throw Error('Isolated emulators required');
const require=createRequire(new URL('../functions/package.json',import.meta.url));
const {initializeApp,deleteApp}=require('firebase-admin/app'),{getFirestore}=require('firebase-admin/firestore');
const project='demo-lovelysiren-company',app=initializeApp({projectId:project},'rules-test'),db=getFirestore(app);
const auth='http://127.0.0.1:19109/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo';
const endpoint='http://127.0.0.1:18080/v1/projects/'+project+'/databases/(default)/documents/';
async function user(email){const r=await fetch(auth,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email,password:'synthetic-test-password-42',returnSecureToken:true})});assert.equal(r.status,200);return r.json();}
async function request(path,token,method='GET',body){return fetch(endpoint+path,{method,headers:{...(token?{Authorization:'Bearer '+token}:{}),'content-type':'application/json'},...(body?{body:JSON.stringify(body)}:{})});}
try{
 const a=await user('rules-a@example.test'),b=await user('rules-b@example.test');
 const paths=['lovelySirenIdentities/lsid-test-a','lovelySirenIdentities/lsid-test-b','companyRewards/lsid-test-a','companyAchievementRecords/test-a','purchaseLedger/test-a','companyAvatarInventory/lsid-test-a','adminPermissions/'+a.localId];
 for(const p of paths)await db.doc(p).set({owner:a.localId,available:7,enabled:false});
 for(const token of [null,a.idToken,b.idToken])for(const p of paths){
  assert.equal((await request(p,token)).status,403,'read '+p);
  assert.equal((await request(p,token,'PATCH',{fields:{available:{integerValue:'999'}}})).status,403,'write '+p);
 }
 for(const p of paths){const s=await db.doc(p).get();assert.equal(s.data().available,7);}
 console.log('PASS: unauthenticated and two customer identities denied all direct reads/writes; privileged SDK read/write succeeded ('+paths.length+' paths)');
}finally{await db.terminate();await deleteApp(app);}
