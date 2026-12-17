import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {validateReleaseConfig} from '../functions/src/release-configuration.js';
export {validateReleaseConfig,GATES} from '../functions/src/release-configuration.js';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
export function verifyPublishedPolicies(policy,root=process.cwd()){
 const registry=JSON.parse(readFileSync(resolve(root,'legal/policy-versions.json'),'utf8'));
 const errors=[];
 for(const [key,record] of [['terms',registry.websiteTerms],['privacy',registry.publishedVersions.find(v=>v.documentId?.startsWith('website-privacy-')&&v.status==='published-current')]]){
  const doc=policy?.documents?.[key];
  if(!record||!doc||doc.version!==record.documentId||doc.sha256!==record.contentSha256||doc.effectiveDate!==record.effectiveDate||doc.url!==(record.publishedUrl||record.url)){
   errors.push('Published registry mismatch: '+key);continue;
  }
  const hash=createHash('sha256').update(readFileSync(resolve(root,record.source),'utf8').replace(/\r\n/g,'\n')).digest('hex');
  if(hash!==record.contentSha256)errors.push('Published source hash mismatch: '+key);
 }
 return errors;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{
  const file=process.argv[2];if(!file)throw Error('Supply a private reviewed configuration path');
  const config=JSON.parse(readFileSync(file,'utf8'));
  const errors=[...validateReleaseConfig(config),...verifyPublishedPolicies(config.policies)];
  if(errors.length){console.error(errors.join('\n'));process.exitCode=1;}else console.log('Configuration shape valid. Cloud IAM and authorization still require independent verification.');
 }catch(e){console.error(e.message);process.exitCode=1;}
}
