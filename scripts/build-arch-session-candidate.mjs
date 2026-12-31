import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {build} from 'esbuild';
import {createHash} from 'node:crypto';
const dir=process.env.LSD_ARCH_PRIVATE_DIR;
if(!dir)throw Error('Private candidate directory required');
let bundle=readFileSync(join(dir,'controlled.js'),'utf8');
const legacy='if (el("display")) void (async () => {';
if(bundle.split(legacy).length!==2)throw Error('Legacy Settings seam mismatch');
bundle=bundle.replace(legacy,'if (el("display") && !el("settings-gate")) void (async () => {');
const generic=/say\(error.code === "auth\/email-already-in-use" \? "An account already uses this email\. Sign in or use password recovery\." : "Unable to continue\. Check your account details, eligibility and policy acceptance\."\);/g;
if([...bundle.matchAll(generic)].length!==1)throw Error('Error seam mismatch');
const helper=readFileSync('staging/customer-009c/account-errors.js','utf8').replace('export function','function');
bundle=bundle.replace(generic,()=>helper+'\nsay(accountErrorMessage(error));');
const config=JSON.parse(readFileSync('LSD-RELEASE-014-PRODUCTION.json','utf8')).firebasePublic;
if(config.projectId!=='lovelysirendigital-4efeb')throw Error('Unexpected Firebase configuration');
const result=await build({entryPoints:['staging/customer-completion-012/account-nav.js'],bundle:true,format:'iife',write:false,define:{__FIREBASE_PUBLIC__:JSON.stringify(config)}});
writeFileSync(join(dir,'controlled.session-candidate.js'),bundle);
writeFileSync(join(dir,'customer-nav.session-candidate.js'),result.outputFiles[0].contents);
for(const name of ['controlled.session-candidate.js','customer-nav.session-candidate.js']){
 console.log(name,createHash('sha256').update(readFileSync(join(dir,name))).digest('hex'));
}
