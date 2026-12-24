import {identityHash,uidIdentityKey} from './company-principal.js';
import {enrollmentMode} from './enrollment-control.js';
import {validExpiration,expirationFields} from './retention.js';

export async function companyPasswordSignInAllowed(db,user,now,projectId){
 if(!user||!/^[-A-Za-z0-9_]{1,128}$/.test(user.uid||'')||typeof user.email!=='string')return false;
 const uidKey=uidIdentityKey(projectId,user.uid);
 const [control,binding,pending,upgrade]=await db.getAll(db.doc('accountControls/basicIdentity'),
  db.doc('firebaseIdentities/'+uidKey),db.doc('pendingCustomerRegistrations/'+identityHash(user.email.trim().toLowerCase())),
  db.doc('membershipGrants/password-signin-'+uidKey));
 const mode=enrollmentMode(control.data());if(!mode)return false;
 const u=binding.data(),p=pending.data(),g=upgrade.data();
 if(!u)return p?.state==='prepared'&&validExpiration(p.expiresAt,now)&&
  (['disposable-test','play-reviewer'].includes(p.purpose)&&mode==='controlled-test'||
   p.purpose==='public-enrollment'&&mode==='production-approved'&&p.accepted===true&&
   p.ageEligible===true&&
   p.approvalReference===control.data()?.approvalReference&&validExpiration(p.permitExpiresAt,now));
 if(!/^lsid_[0-9a-f-]{36}$/.test(u.lovelySirenId||''))return false;
 const r=(await db.doc('lovelySirenIdentities/'+u.lovelySirenId).get()).data();
 if(r?.state!=='active'||r.firebaseUid!==user.uid||r.subjectKey!==u.subjectKey)return false;
 return r.membership==='full'||r.registrationMethod==='password'||
  g?.lsid===r.lovelySirenId&&g.subjectKey===r.subjectKey&&validExpiration(g.expiresAt,now);
}
export function passwordSignInGrant(uidKey,record,expiresAt){
 return {ref:'membershipGrants/password-signin-'+uidKey,data:{lsid:record.lovelySirenId,subjectKey:record.subjectKey,...expirationFields(expiresAt)}};
}
