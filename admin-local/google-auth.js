// Native Firebase SMS MFA. All codes and phone numbers remain in the SDK flow.
export function createGoogleAdminLogin(sdk,auth,request,{now=Date.now}={}){
 let resolver,user,session,verificationId,verifier,requestedAt=0,attempts=0,sends=0,enrolling=false;
 const reset=()=>{verifier?.clear();verifier=null;verificationId=null;session=null;resolver=null;user=null;attempts=0;sends=0;requestedAt=0;enrolling=false};
 async function send(container){
  if(!session||!user&&!resolver)throw Error('Start Google sign-in first.');
  if(sends>=3||sends&&now()-requestedAt<60000)throw Error('Wait 60 seconds before requesting another code. Start again after three requests.');
  verifier?.clear();verifier=new sdk.RecaptchaVerifier(auth,container,{size:'normal'});
  const provider=new sdk.PhoneAuthProvider(auth);
  const hint=resolver?.hints.find(h=>h.factorId==='phone'&&h.uid===session.factorUid);
  if(!enrolling&&!hint)throw Error('The approved SMS factor is unavailable.');
  verificationId=await provider.verifyPhoneNumber(enrolling?{phoneNumber:session.phoneNumber,session:session.mfa}:{multiFactorHint:hint,session:resolver.session},verifier);
  requestedAt=now();sends++;attempts=0;return {sent:true};
 }
 async function signIn(){
  reset();
  try{const result=await sdk.signInWithPopup(auth,new sdk.GoogleAuthProvider());
   try{await request('/admin/eligibility',{token:await result.user.getIdToken(true)});}
   finally{await sdk.signOut(auth);}
   throw Error('SMS enrollment is required. Contact the administrator operator.');}
  catch(e){if(e.code!=='auth/multi-factor-auth-required')throw e;resolver=sdk.getMultiFactorResolver(auth,e);
   const hint=resolver.hints.find(h=>h.factorId==='phone');if(!hint)throw Error('An approved SMS factor is required.');
   // Server returns only the operator-approved masked number; Firebase chooses the enrolled factor.
   session={factorUid:hint.uid};return {mfaRequired:true,masked:hint.phoneNumber?'••• '+hint.phoneNumber.slice(-4):'Verified phone'};
  }
 }
 async function verify(code){
  if(!verificationId||now()-requestedAt>=300000||attempts>=5||!/^\d{6}$/.test(code))throw Error('Code expired or invalid. Request a new code.');
  attempts++;
  const credential=sdk.PhoneAuthProvider.credential(verificationId,code),assertion=sdk.PhoneMultiFactorGenerator.assertion(credential);
  if(enrolling){await sdk.multiFactor(user).enroll(assertion,'Administrator phone');await sdk.signOut(auth);reset();return {enrolled:true};}
  const result=await resolver.resolveSignIn(assertion),token=await result.user.getIdToken(true);
  try{return await request('/admin/session',{token});}finally{await sdk.signOut(auth);reset();}
 }
 async function enroll(phoneNumber){
  reset();if(!/^\+[1-9]\d{7,14}$/.test(phoneNumber))throw Error('Enter an international phone number.');
  const result=await sdk.signInWithPopup(auth,new sdk.GoogleAuthProvider());user=result.user;
  const token=await user.getIdToken(true);
  try{await request('/admin/mfa-permission',{token,phoneNumber});const mfa=await sdk.multiFactor(user).getSession();
   session={phoneNumber,mfa};enrolling=true;
  }catch(e){await sdk.signOut(auth);reset();throw e;}
 }
 return {signIn,send,verify,enroll,reset};
}
// Authenticator-app recovery is reserved for a separately approved policy.
export const authenticatorRecoveryEnabled=false;
