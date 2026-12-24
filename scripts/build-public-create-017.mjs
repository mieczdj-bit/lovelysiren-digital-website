// Create the one-page public Google signup version from a verified live page snapshot.
import {readFileSync,writeFileSync,mkdirSync,realpathSync} from 'node:fs';
import {resolve,relative,isAbsolute,dirname,sep} from 'node:path';

const input=process.argv[2];
if(!input)throw Error('Pass a private snapshot of the current live /account/create.html');
const file=realpathSync(input),repo=realpathSync('.'),rel=relative(repo,file);
if(!rel||(!rel.startsWith('..'+sep)&&rel!=='..'&&!isAbsolute(rel)))
 throw Error('Live page snapshot must remain outside the repository');
let html=readFileSync(file,'utf8');
const oldText='<p>Controlled enrollment is available to approved identities only.</p>';
const newText='<p>Anyone with a verified Google account can register. No invitation is needed. Account creation is for adults 18 and older and requires your agreement to the current policies.</p>';
if(html.split(oldText).length!==2)throw Error('Unexpected live enrollment notice');
html=html.replace(oldText,newText);
const invitation=/<div class="account-or">OR<\/div>\s*<form id="password-register">[\s\S]*?<\/form>/;
if(!invitation.test(html))throw Error('Expected invitation-based password registration form was not found');
html=html.replace(invitation,'');
if(/Private invitation|password-register|Email and password/.test(html)||
 !html.includes('id="google"')||!html.includes('name="birthDate"')||
 !html.includes('18 or older')||!html.includes('Terms')||!html.includes('Privacy Policy'))
 throw Error('Public signup page failed required content checks');
const out=resolve('staging/customer-017/public-create.html');
mkdirSync(dirname(out),{recursive:true});writeFileSync(out,html);
console.log(JSON.stringify({output:out,bytes:Buffer.byteLength(html),privateInvitationRemoved:true,googleEligibilityAndPolicyRetained:true}));
