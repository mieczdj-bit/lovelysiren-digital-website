import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
const built=await build({entryPoints:['launch/google-auth-adapter.js'],bundle:true,write:false,format:'esm',platform:'node',define:{__GOOGLE_FIREBASE_CONFIG__:'{}'},plugins:[{name:'firebase-fixture',setup(b){
 b.onResolve({filter:/^firebase\/(app|auth)$/},a=>({path:a.path,namespace:'fixture'}));
 b.onLoad({filter:/.*/,namespace:'fixture'},a=>({contents:a.path==='firebase/app'?'export const getApps=()=>[{}];export const initializeApp=()=>({});':
 'const auth={currentUser:null};export const getAuth=()=>auth;export const onAuthStateChanged=(a,cb,err)=>{globalThis.emitAuth=async user=>{a.currentUser=user;await cb(user);};globalThis.failAuth=err;return ()=>{};};export const getIdTokenResult=async u=>{if(u.fail)throw Error();return {signInProvider:u.provider};};export class GoogleAuthProvider{setCustomParameters(p){globalThis.providerPrompt=p;}};export const signInWithPopup=async(a,p)=>({});export const signOut=async a=>{a.currentUser=null;};'}));
 }}]});
const adapter=await import('data:text/javascript;base64,'+Buffer.from(built.outputFiles[0].contents).toString('base64'));
test('Google-only adapter restores verified provider state and never accepts a cached password session',async()=>{
 const seen=[];adapter.observe(state=>seen.push(state));
 await globalThis.emitAuth(null);assert.equal(seen.at(-1).kind,'signed-out');
 await globalThis.emitAuth({uid:'synthetic',provider:'password',email:'own@example.test'});assert.equal(seen.at(-1).kind,'google-required');
 await globalThis.emitAuth({uid:'synthetic',provider:'google.com',email:'own@example.test',emailVerified:true,displayName:'Own User'});
 assert.deepEqual(seen.at(-1),{kind:'signed-in',user:{displayName:'Own User',email:'own@example.test',emailVerified:true}});
 assert.equal('uid' in seen.at(-1).user,false);
 await globalThis.emitAuth({uid:'synthetic',fail:true});assert.equal(seen.at(-1).kind,'error');
 globalThis.failAuth();assert.equal(seen.at(-1).kind,'error');
 await adapter.login();assert.deepEqual(globalThis.providerPrompt,{prompt:'select_account'});
});
