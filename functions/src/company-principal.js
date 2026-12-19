import {createHash} from 'node:crypto';
import {AccountError} from './accounts.js';
export const identityHash=s=>createHash('sha256').update(s).digest('hex');
export const uidIdentityKey=(project,uid)=>identityHash(project+':'+uid);
export const passwordAnchor=(project,uid)=>identityHash('firebase-uid:'+project+':'+uid);
const fail=(s,c)=>{throw new AccountError(s,c);};

export async function companyPrincipal({auth,projectId,clock=Date.now},idToken,{recent=false,allowUnverified=false}={}){
 let t,u;try{t=await auth.verifyIdToken(idToken,true);u=await auth.getUser(t.uid);}catch{fail(401,'sign-in-required');}
 const provider=t.firebase?.sign_in_provider;
 if(!/^[A-Za-z0-9_-]{1,128}$/.test(t.uid||'')||t.sub!==t.uid||t.aud!==projectId||
  t.iss!=='https://securetoken.google.com/'+projectId||t.firebase?.tenant||
  !['google.com','password'].includes(provider)||!t.email||u.uid!==t.uid||u.disabled||u.email!==t.email)
  fail(403,'not-authorized');
 if(!allowUnverified&&(t.email_verified!==true||u.emailVerified!==true))fail(403,'email-verification-required');
 if(recent&&(!Number.isFinite(t.auth_time)||t.auth_time>clock()/1000||clock()/1000-t.auth_time>300))fail(401,'recent-login-required');
 const google=u.providerData?.find(p=>p.providerId==='google.com')?.uid;
 if(provider==='google.com'&&(typeof google!=='string'||!/^\d{5,128}$/.test(google)||
  !t.firebase?.identities?.['google.com']?.includes(google)))fail(403,'google-verification-required');
 return {uid:t.uid,uidKey:uidIdentityKey(projectId,t.uid),passwordKey:passwordAnchor(projectId,t.uid),
  googleKey:typeof google==='string'&&/^\d{5,128}$/.test(google)?identityHash('google.com:'+google):null,provider,authTime:t.auth_time,email:t.email,user:u};
}

// Existing Google accounts use their Google hash as the immutable anchor.
// Password-first accounts use a UID-derived anchor even after Google linking.
export function validCompanyBinding(a,u,r,g,closing=false){
 if(!u||!r||r.firebaseUid!==a.uid||r.lovelySirenId!==u.lovelySirenId||
  !/^[a-f0-9]{64}$/.test(u.subjectKey||'')||u.subjectKey!==r.subjectKey||
  !['basic','full'].includes(r.membership)||r.membership!==u.membership)return false;
 if((a.provider==='google.com'||g)&&(!g||g.firebaseUid!==a.uid||g.lovelySirenId!==u.lovelySirenId||
  (g.state!=='active'&&!(closing&&g.state==='closing'))))return false;
 return true;
}
export async function readPrincipalPermit(tx,db,a,anchor,now=Date.now()){
 const keys=[db.doc('companyUidTestPermits/'+a.uidKey)];
 if(a.googleKey)keys.push(db.doc('basicIdentityTestSubjects/'+a.googleKey));
 if(anchor&&anchor!==a.googleKey)keys.push(db.doc('basicIdentityTestSubjects/'+anchor));
 const snaps=await tx.getAll(...keys);
 if(snaps[0].exists){const p=snaps[0].data();return p?.enabled===true&&Number.isFinite(p.expiresAt)&&p.expiresAt>now?p:null;}
 return snaps.map(s=>s.data()).find(p=>p?.enabled===true&&Number.isFinite(p.expiresAt)&&p.expiresAt>now)||null;
}
