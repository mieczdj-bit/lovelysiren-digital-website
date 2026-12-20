import {readFileSync,existsSync,cpSync,copyFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {createHash} from 'node:crypto';
// Usage: node scripts/prepare-release-012.mjs <extracted-00005-source> <new-output-directory>
// This prepares files only. It has no cloud or deployment access.
const [baselineArg,outArg]=process.argv.slice(2);
if(!baselineArg||!outArg)throw Error('Baseline and new output directory required');
const baseline=resolve(baselineArg),out=resolve(outArg);
const expected={
 'company-entry.js':'5314665b545319b7baa93c1222be2d408ecc05ffd339b587d9e0515e35eb9c32',
 'company-features.js':'36a679ed45d1bbcdc4f90822aea059398085270001660af1de9791c5bd6e1652',
 'company-lifecycle.js':'cd370e2c1cca7488d396bd79466baa400ea00ea4f15a63cd4dbcdbf9be9b02cd',
 'mailbox-actions.js':'93bab7d42f57308a646b4d02fd597109cbc49f487f1fa57e77fadce54921cb55'
};
const digest=file=>createHash('sha256').update(readFileSync(file,'utf8').replace(/\r\n/g,'\n')).digest('hex');
if(existsSync(out)||existsSync(join(baseline,'node_modules'))||
 existsSync(join(baseline,'src/customer-activity-authorization.js')))throw Error('Unexpected baseline or output');
for(const [name,hash] of Object.entries(expected))if(digest(join(baseline,'src',name))!==hash)throw Error('Baseline changed: '+name);
cpSync(baseline,out,{recursive:true,errorOnExist:true,force:false});
for(const name of [...Object.keys(expected),'customer-activity-authorization.js'])
 copyFileSync(new URL('../functions/src/'+name,import.meta.url),join(out,'src',name));
console.log('Prepared five scoped source files. No deployment performed.');
