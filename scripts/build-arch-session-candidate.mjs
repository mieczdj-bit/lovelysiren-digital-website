import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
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
const oldDestination='try {\n    await client.resolve();\n    go("index.html");\n  } catch {\n    go("verify-email.html");\n  }';
const newDestination='try {\n    await client.resolve();\n    go("index.html");\n  } catch (error) {\n    if(error.code === "verification-required"){go("verify-email.html");return;}\n    throw error;\n  }';
if(bundle.split(oldDestination).length!==2)throw Error('Sign-in destination seam mismatch');
bundle=bundle.replace(oldDestination,newDestination);
const navBaseline=readFileSync(join(dir,'customer-nav.js'),'utf8');
const start=navBaseline.indexOf('ri(n=>{document.body.dataset.accountPage');
const end=navBaseline.indexOf('});if(document.body.dataset.accountPage',start);
if(start<0||end<0)throw Error('Live navigation callback seam mismatch');
let callback=readFileSync('staging/customer-completion-012/account-nav.js','utf8').replaceAll('\r\n','\n');
if(!callback.includes('});\nif(document.body.dataset.accountPage'))throw Error('Source callback seam mismatch');
callback=callback.slice(callback.indexOf('watchAccount(value=>{'),callback.indexOf('});\nif(document.body.dataset.accountPage')+3);
callback=callback.replace('watchAccount(', 'ri(').replaceAll('installDeletion(', 'ii(').replaceAll('avatar(', 'mt(')
 .replaceAll('request(', 'wn(').replaceAll('notifyProfileChanged();', 'ni?.postMessage({type:"changed"});');
const gallery=readFileSync('staging/customer-009c/avatar-gallery.js','utf8').replace('export function','function');
const navCandidate=navBaseline.slice(0,start)+gallery+'\n'+callback+navBaseline.slice(end+3);
if(!navCandidate.startsWith(navBaseline.slice(0,start))||!navCandidate.endsWith(navBaseline.slice(end+3)))throw Error('Navigation parity mismatch');
if(!callback.includes('const ready=')||!callback.includes('profile.displayName'))throw Error('Settings callback missing');
writeFileSync(join(dir,'controlled.session-candidate.js'),bundle);
writeFileSync(join(dir,'customer-nav.session-candidate.js'),navCandidate);
for(const name of ['controlled.session-candidate.js','customer-nav.session-candidate.js']){
 console.log(name,createHash('sha256').update(readFileSync(join(dir,name))).digest('hex'));
}
