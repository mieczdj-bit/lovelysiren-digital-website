// Operator-only grant management. Never creates users or purchases.
import {readFileSync,realpathSync} from 'node:fs';
import {resolve,relative,isAbsolute,sep} from 'node:path';
import {createRequire} from 'node:module';
import {identityHash,uidIdentityKey,passwordAnchor} from '../functions/src/company-principal.js';
import {reviewerGrantKey,validReviewerScope} from '../functions/src/reviewer-access.js';
const [file,...flags]=process.argv.slice(2),apply=flags.includes('--apply'),renew=flags.includes('--renew');
if(!file||flags.some(x=>!['--apply','--renew'].includes(x))||new Set(flags).size!==flags.length||renew&&!apply)
 throw Error('Supply private configuration and optionally --apply --renew');
const path=realpathSync(file),rel=relative(realpathSync('.'),path);
if(!rel||(!rel.startsWith('..'+sep)&&rel!=='..'&&!isAbsolute(rel)))throw Error('Private input must remain outside Git');
const c=JSON.parse(readFileSync(path,'utf8')),project='lovelysirendigital-4efeb';
if(c.projectId!==project||c.purpose!=='play-reviewer'||c.product!=='rta'||
 typeof c.expectedEmail!=='string'||!/^\S+@[^\s@]+\.[^\s@]+$/.test(c.expectedEmail)||
 !/^[-A-Za-z0-9_]{1,128}$/.test(c.uid||'')||!/^[-A-Za-z0-9_]{1,128}$/.test(c.productUid||'')||
 !/^lsid_[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(c.lsid||'')||!validReviewerScope(c))
 throw Error('Invalid scoped reviewer configuration');
const approved=()=>typeof c.approvalReference==='string'&&/^[A-Za-z0-9._-]{8,100}$/.test(c.approvalReference)&&
 Number.isSafeInteger(c.expiresAt)&&c.expiresAt>Date.now()&&c.expiresAt<=Date.now()+90*86400000;
if(apply&&!approved())throw Error('Current scoped approval and bounded expiry required');
const require=createRequire(resolve('functions/package.json'));
const {initializeApp,applicationDefault}=require('firebase-admin/app');
const {getAuth}=require('firebase-admin/auth');const {getFirestore}=require('firebase-admin/firestore');
const app=initializeApp({projectId:project,credential:applicationDefault()}),auth=getAuth(app),db=getFirestore(app);
const user=await auth.getUser(c.uid);
if(user.disabled||!user.emailVerified||user.email?.toLowerCase()!==c.expectedEmail.toLowerCase()||
 user.providerData?.length!==1||user.providerData[0].providerId!=='password'||user.multiFactor?.enrolledFactors?.length)
 throw Error('Verified password-only reviewer without MFA required');
const key=reviewerGrantKey(c.lsid),productKey=identityHash('rta:'+c.productUid),
 grant=db.doc('reviewerAccessGrants/'+key),permit=db.doc('companyUidTestPermits/'+uidIdentityKey(project,c.uid));
async function check(tx){
 const [identity,uid,admin,p,owner,link,old,durable]=await tx.getAll(db.doc('lovelySirenIdentities/'+c.lsid),
  db.doc('firebaseIdentities/'+uidIdentityKey(project,c.uid)),db.doc('adminPermissions/'+c.uid),permit,
  db.doc('companyProductOwners/'+key),db.doc('productIdentityLinks/'+productKey),grant,db.doc('companyControlledAccounts/'+uidIdentityKey(project,c.uid)));
 const r=identity.data(),u=uid.data(),pval=p.data(),o=owner.data(),l=link.data(),prior=old.data();
 const d=durable.data();
 if(admin.exists||d?.enabled!==true||d.purpose!=='play-reviewer'||d.lsid!==c.lsid||d.subjectKey!==r?.subjectKey||
  !r||r.state!=='active'||r.membership!=='full'||r.firebaseUid!==c.uid||r.lovelySirenId!==c.lsid||r.subjectKey!==passwordAnchor(project,c.uid)||
  !u||u.lovelySirenId!==c.lsid||u.subjectKey!==r.subjectKey||
  o?.lsid!==c.lsid||o.productKey!==productKey||l?.lsid!==c.lsid||l.product!=='rta')throw Error('Reviewer identity or product binding requires review');
 if(renew){
  if(!prior||prior.uid!==c.uid||prior.purpose!=='play-reviewer'||prior.product!=='rta'||prior.enabled!==true||
   c.expiresAt<=prior.expiresAt||JSON.stringify(prior.features)!==JSON.stringify(c.features)||JSON.stringify(prior.skus)!==JSON.stringify(c.skus))
   throw Error('Renewal requires the same active grant scope and a later expiry');
 }else if(prior)throw Error('Existing grant requires review');
 return pval;
}
if(!apply){await db.runTransaction(check);console.log('Reviewer grant review passed. No changes made.');}
else{
 await db.runTransaction(async tx=>{
  await check(tx);if(!approved())throw Error('Approval expired');
  const data={enabled:true,purpose:'play-reviewer',product:'rta',uid:c.uid,lsid:c.lsid,features:c.features,skus:c.skus,
   expiresAt:c.expiresAt,approvalReference:c.approvalReference};
  if(renew)tx.update(grant,data);else tx.create(grant,data);
  tx.create(db.collection('reviewerAccessAudit').doc(),{action:renew?'reviewer-renewed':'reviewer-granted',lsid:c.lsid,uid:c.uid,
   reference:c.approvalReference,expiresAt:c.expiresAt,at:Date.now()});
 });
 console.log('Scoped reviewer grant saved. No purchase records changed.');
}
