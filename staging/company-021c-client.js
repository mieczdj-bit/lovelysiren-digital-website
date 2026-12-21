import {initializeApp,getApps} from 'firebase/app';
import {getAuth,GoogleAuthProvider,EmailAuthProvider,signInWithPopup,linkWithCredential,signInWithEmailAndPassword,sendEmailVerification,sendPasswordResetEmail,signOut} from 'firebase/auth';
import {PASSWORD_RESET_ACTION_SETTINGS} from './company-email-actions.js';
// Staging adapter only. Configuration must come from the registered company app.
// A separate named Firebase app prevents accidental reuse of an RTA Auth instance.
export function createCompanyClient({firebase,endpoint,termsVersion,privacyVersion,fetchImpl=fetch}){
 if(firebase?.projectId!=='lovelysirendigital-4efeb'||!firebase.apiKey||!firebase.appId||!endpoint||new URL(endpoint).protocol!=='https:')throw Error('Company staging configuration required');
 const app=getApps().find(a=>a.name==='lovelysiren-company')||initializeApp(firebase,'lovelysiren-company'),auth=getAuth(app);
 async function call(route,body){
  if(!auth.currentUser)throw Error('Sign in first');
  const token=await auth.currentUser.getIdToken();
  const response=await fetchImpl(endpoint.replace(/\/$/,'')+'/'+route,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify(body),credentials:'omit',cache:'no-store',redirect:'error'});
  const result=await response.json();if(!response.ok)throw Object.assign(Error(result.error||'temporarily-unavailable'),{code:result.error,status:response.status});return result;
 }
 return {
  policyVersions:{termsVersion,privacyVersion},
  signInGoogle:()=>signInWithPopup(auth,new GoogleAuthProvider()),
  enroll:policy=>call('identity.basic.v1',policy),
  resolve:()=>call('identity.resolve.v1',{}),
  prepareMembership:policy=>call('membership.prepare.v1',policy),
  acceptPolicies:policy=>call('policy.accept.v1',policy),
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
  resetPassword:email=>sendPasswordResetEmail(auth,email,PASSWORD_RESET_ACTION_SETTINGS),
  readProfile:()=>call('profile.read.v1',{}),
  updateProfile:displayName=>call('profile.update.v1',{displayName}),
  updateAvatar:selectedAvatarId=>call('profile.update.v1',{selectedAvatarId}),
  deleteAccount:()=>call('account.delete.v1',{confirm:true}),
  resumeDeletion:operation=>fetchImpl(endpoint.replace(/\/$/,'')+'/account.delete-resume.v1',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({operationId:operation.operationId,secret:operation.secret}),credentials:'omit',cache:'no-store',redirect:'error'}).then(async r=>{const body=await r.json();if(!r.ok)throw Object.assign(Error(body.error),{code:body.error});return body;}),
  featureProfile:()=>call('features.profile.v1',{}),
  selectAvatar:avatarId=>call('avatar.select.v1',{avatarId}),
  claimStandardAvatar:avatarId=>call('avatar.standard.v1',{avatarId}),

  shareAchievement:key=>call('achievement.share.v1',{key}),
   websiteEvent:(event,product)=>call('achievement.website-visit.v1',{event,product}),
   websiteVisit:()=>call('achievement.website-visit.v1',{}),
   portalMailAction:(id,kind)=>call('portal.mail-action.v1',{id,kind}),
   portalMailPageAction:(kind,after)=>call('portal.mail-page-action.v1',{kind,...(after?{after}:{})}),
   portalMailBulk:(ids,kind)=>call('portal.mail-bulk.v1',{ids,kind}),
  portalAccount:()=>call('portal.account.v1',{}),
  portalMail:after=>call('portal.mail.v1',after?{after}:{}),
  portalMarkRead:id=>call('portal.mail-read.v1',{id}),
  portalReadChanges:after=>call('portal.read-changes.v1',after?{after}:{}),
  portalFeaturePage:(kind,after)=>call('portal.features-page.v1',{kind,...(after?{after}:{})}),
  portalReleases:(product,after)=>call('portal.releases.v1',{product,...(after?{after}:{})}),
  signOut:()=>signOut(auth)
 };
}
