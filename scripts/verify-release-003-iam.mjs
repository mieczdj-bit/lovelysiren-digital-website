import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';

// Checks an operator-supplied effective-permissions review. It cannot query or
// prove the authenticity/completeness of cloud IAM exports.
const required={
 api:['datastore.entities.get','datastore.entities.list','datastore.entities.create','datastore.entities.update','datastore.entities.delete','firebaseauth.users.get','firebaseauth.users.delete'],
 authGuard:['datastore.entities.get'],
 admin:['datastore.entities.get','datastore.entities.list','datastore.entities.create','datastore.entities.update','datastore.entities.delete','firebaseauth.users.get'],
 publicRead:['datastore.entities.get','datastore.entities.list','datastore.entities.create','datastore.entities.update']
};
export function verifyIamReview(config,review){
 const errors=[];
 if(review?.projectId!==config?.projectId||review?.completeInheritedReview!==true||!review?.evidenceReference)errors.push('Complete effective IAM review required');
 for(const [role,permissions] of Object.entries(required)){
  const row=review?.identities?.[role],actual=row?.effectiveCompanyPermissions;
  if(!row||row.email!==config?.serviceAccounts?.[role]||!Array.isArray(actual)){errors.push(role+': missing identity evidence');continue;}
  if(permissions.some(p=>!actual.includes(p)))errors.push(role+': missing required permissions');
  // Additional platform permissions need separate review. Broad data/admin
  // permissions and inherited editor/owner roles cannot pass this review.
  const allowed=new Set([...permissions,'datastore.databases.get','logging.logEntries.create','monitoring.timeSeries.create']);
  if(actual.some(p=>!allowed.has(p))||!Array.isArray(row.effectiveRoles)||row.effectiveRoles.some(r=>['roles/owner','roles/editor','roles/firebase.admin','roles/datastore.owner','roles/firebaseauth.admin'].includes(r)))errors.push(role+': excessive privileges');
  if(!Array.isArray(row.rtaEffectivePermissions)||row.rtaEffectivePermissions.length!==0)errors.push(role+': RTA isolation unverified');
 }
 return errors;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{
  if(!process.argv[2]||!process.argv[3])throw Error('Supply private configuration and IAM review paths');
  const errors=verifyIamReview(...process.argv.slice(2,4).map(p=>JSON.parse(readFileSync(p,'utf8'))));
  if(errors.length)throw Error(errors.join('; '));
  console.log('IAM review shape passed. Verify evidence independently before authorization.');
 }catch(e){console.error(e.message);process.exitCode=1;}
}
