import test from 'node:test';
import assert from 'node:assert/strict';
import {createGoogleAdminLogin,authenticatorRecoveryEnabled} from '../admin-local/google-auth.js';

function fixture(){
 let time=1000,requests=[],sent=[],signedOut=0,verified=0;
 const user={getIdToken:async()=> 'verified-token'};
 const resolver={hints:[{uid:'phone-1',factorId:'phone',phoneNumber:'+12025550123'}],session:{},resolveSignIn:async assertion=>{verified++;return {user}}};
 const sdk={
  GoogleAuthProvider:class{},signInWithPopup:async()=>{throw {code:'auth/multi-factor-auth-required'}},
  getMultiFactorResolver:()=>resolver,signOut:async()=>{signedOut++},
  RecaptchaVerifier:class{clear(){}},
  PhoneAuthProvider:class{async verifyPhoneNumber(options){sent.push(options);return 'verification-id'}static credential(id,code){return {id,code}}},
  PhoneMultiFactorGenerator:{assertion:credential=>credential}
 };
 const login=createGoogleAdminLogin(sdk,{},async(path,body)=>{requests.push({path,body});return {ok:true}},{now:()=>time});
 return {login,sdk,user,requests,sent,advance:n=>time+=n,counts:()=>({signedOut,verified})};
}
test('native phone challenge, masked display and server token exchange',async()=>{
 const f=fixture();assert.equal(authenticatorRecoveryEnabled,false);
 assert.deepEqual(await f.login.signIn(),{mfaRequired:true,masked:'••• 0123'});
 await f.login.send('recaptcha');assert.equal(f.sent[0].multiFactorHint.uid,'phone-1');
 await assert.rejects(f.login.verify('123'));
 assert.deepEqual(await f.login.verify('123456'),{ok:true});
 assert.deepEqual(f.requests,[{path:'/admin/session',body:{token:'verified-token'}}]);
 assert.equal(f.counts().signedOut,1);
});
test('resend cooldown and limit, and expired codes',async()=>{
 const f=fixture();await f.login.signIn();await f.login.send('recaptcha');
 await assert.rejects(f.login.send('recaptcha'));f.advance(60000);await f.login.send('recaptcha');
 f.advance(60000);await f.login.send('recaptcha');f.advance(300000);
 await assert.rejects(f.login.verify('123456'));await assert.rejects(f.login.send('recaptcha'));
});
test('enrollment requires server approval before requesting SMS',async()=>{
 const f=fixture();f.sdk.signInWithPopup=async()=>({user:f.user});
 f.sdk.multiFactor=()=>({getSession:async()=>({}),enroll:async()=>{}});
 await assert.rejects(f.login.enroll('not-a-number'));
 await f.login.enroll('+12025550123');
 assert.equal(f.requests[0].path,'/admin/mfa-permission');
 assert.equal(f.requests[0].body.phoneNumber,'+12025550123');
 await f.login.send('recaptcha');assert.equal(f.sent[0].phoneNumber,'+12025550123');
 assert.deepEqual(await f.login.verify('123456'),{enrolled:true});
});
