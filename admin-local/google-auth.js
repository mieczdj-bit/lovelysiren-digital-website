// Build with scripts/build-admin-auth.cjs. Configuration must be supplied by the
// separately approved admin host. The local emulator uses its synthetic login.
export function createGoogleAdminLogin(sdk,auth,request){
 let resolver,enrollmentUser,enrollmentSecret;
 async function signIn(){
  try{const result=await sdk.signInWithPopup(auth,new sdk.GoogleAuthProvider());return await exchange(result.user);}
  catch(e){if(e.code==='auth/multi-factor-auth-required'){resolver=sdk.getMultiFactorResolver(auth,e);return {mfaRequired:true,factors:resolver.hints.map(h=>({uid:h.uid,displayName:h.displayName||'Authenticator',factorId:h.factorId}))};}throw e;}
 }
 async function exchange(user){const token=await user.getIdToken(true);const result=await request('/admin/session',{token});await sdk.signOut(auth);return result;}
 async function verify(factorUid,code){
  if(!resolver||!/^\d{6}$/.test(code))throw Error('Enter a six-digit authenticator code.');
  const assertion=sdk.TotpMultiFactorGenerator.assertionForSignIn(factorUid,code);
  const result=await resolver.resolveSignIn(assertion);resolver=null;return exchange(result.user);
 }
 async function enroll(){
  const result=await sdk.signInWithPopup(auth,new sdk.GoogleAuthProvider());
  const user=result.user,token=await user.getIdToken(true);
  // Backend checks an explicitly assigned role and recent Google sign-in first.
  await request('/admin/mfa-permission',{token});
  const session=await sdk.multiFactor(user).getSession();
  enrollmentUser=user;enrollmentSecret=await sdk.TotpMultiFactorGenerator.generateSecret(session);
  return enrollmentSecret.secretKey;
 }
 async function finishEnrollment(code){
  if(!enrollmentUser||!enrollmentSecret)throw Error('Start authenticator setup first.');
  if(!/^\d{6}$/.test(code))throw Error('Enter a six-digit authenticator code.');
  await sdk.multiFactor(enrollmentUser).enroll(sdk.TotpMultiFactorGenerator.assertionForEnrollment(enrollmentSecret,code),'Administrator authenticator');
  enrollmentUser=null;enrollmentSecret=null;
  await sdk.signOut(auth);
 }
 return {signIn,verify,enroll,finishEnrollment};
}
