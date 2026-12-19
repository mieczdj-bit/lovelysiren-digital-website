import {readFileSync,writeFileSync,mkdirSync,copyFileSync,cpSync,rmSync} from 'node:fs';
import {resolve} from 'node:path';
import {build} from 'esbuild';
import {validateReleaseConfig} from '../functions/src/release-configuration.js';
import {publicFirebaseOptions} from './public-firebase-options.mjs';
import {verifyPublishedPolicies} from './preflight-release-003.mjs';

// Local artifacts only. Configuration is supplied outside Git by the operator.
const file=process.argv[2];
if(!file)throw Error('Supply the reviewed private release configuration path.');
const c=JSON.parse(readFileSync(file,'utf8'));
// Portal assets contain public settings only. This mode never authorizes a
// backend or enables a runtime gate; trusted game callers may be unconfigured.
const portalOnly=process.argv.includes('--portal-assets-only');
const errors=portalOnly?verifyPublishedPolicies(c.policies):validateReleaseConfig(c);
if(portalOnly&&(!Array.isArray(c.customerOrigins)||c.customerOrigins[0]!=='https://lovelysiren-account.web.app'||
 !['https://lovelysiren-admin.web.app','https://admin.lovelysirendigital.com'].includes(c.adminOrigin)||c.projectId!=='lovelysirendigital-4efeb'))
 errors.push('Unexpected controlled Hosting origins or project');
const f=c.firebasePublic;
if(f?.projectId!==c.projectId||f?.authDomain!==c.projectId+'.firebaseapp.com'||
 !['apiKey','appId'].every(k=>typeof f?.[k]==='string'&&f[k].length>8&&!/replace|example/i.test(f[k])))
 errors.push('Verified public company Firebase web configuration required');
if(errors.length)throw Error(errors.join('; '));
const out=resolve('work/release-003-web'),customer=resolve(out,'customer'),admin=resolve(out,'admin','admin');
// Fixed, ignored build output only. Stale files must never enter a hosting package.
rmSync(out,{recursive:true,force:true});
mkdirSync(customer,{recursive:true});mkdirSync(admin,{recursive:true});
const publicFirebase=publicFirebaseOptions(f);
const copy=(from,to)=>copyFileSync(from,to);
copy('staging/customer-portal/portal.css',resolve(customer,'portal.css'));
cpSync('staging/customer-portal/art',resolve(customer,'art'),{recursive:true});
copy('staging/customer-portal/portal.js',resolve(customer,'portal.js'));
let html=readFileSync('staging/customer-portal/index.html','utf8').replaceAll('\r\n','\n')
 .replace('Customer Portal · Local preview','Customer Portal')
 .replace('<h2>Controlled test sign-in</h2><p>This preview uses synthetic accounts only.</p><button id="login">Sign in as test player</button>','<h2>Sign in</h2><button id="login" hidden>Sign in</button>')
 .replace('</section>\n<div id="app"',`<form id="enroll" hidden><h3>Complete your profile</h3><label>First name<input name="firstName" autocomplete="given-name" required maxlength="80"></label><label>Last name<input name="lastName" autocomplete="family-name" required maxlength="80"></label><label>Date of birth<input name="birthDate" type="date" autocomplete="bday" required></label>
<label><input name="accepted" type="checkbox" required> I am at least 18 and accept the <a href="https://lovelysirendigital.com/terms.html">Website Terms</a> and <a href="https://lovelysirendigital.com/privacy.html">Privacy Policy</a>.</label><button>Complete enrollment</button></form></section>
<div id="app"`);
writeFileSync(resolve(customer,'index.html'),html);
// The SDK bundle is generated locally; only public Firebase web options enter it.
const customerOrigin=c.customerOrigins[0];
const entry=`import {createUniversalClient} from '../../staging/company-009-client.js';
 export const companyClient=createUniversalClient(${JSON.stringify({firebase:publicFirebase,endpoint:customerOrigin+'/api/company',termsVersion:c.policies.termsVersion,privacyVersion:c.policies.privacyVersion})});`;
await build({stdin:{contents:entry,resolveDir:out,sourcefile:'customer-entry.js'},bundle:true,format:'esm',platform:'browser',outfile:resolve(customer,'client.js')});
copy('admin-local/portal.css',resolve(admin,'portal.css'));
copy('admin-local/portal.js',resolve(admin,'portal.js'));
copy('admin-local/google-auth.js',resolve(admin,'google-auth.js'));
html=readFileSync('admin-local/index.html','utf8').replace('Administration · Local preview','Administration')
 .replace('<button id="login">Sign in as synthetic administrator</button>','<button id="login" hidden>Sign in</button>')
 .replace('<button id="test-customer">Test non-administrator access</button>','')
 .replace('href="/admin/portal.css"','href="/admin/portal.css"');
writeFileSync(resolve(admin,'index.html'),html);
writeFileSync(resolve(admin,'login.js'),`import {createGoogleAdminLogin} from './google-auth.js';
import * as sdk from './sdk.js';
export const adminConfig={enabled:true};
export async function configureGoogleLogin(request){return createGoogleAdminLogin(sdk,sdk.getAuth(sdk.initializeApp(${JSON.stringify(publicFirebase)},'lovelysiren-admin')),request);}
`);
await build({entryPoints:['admin-local/firebase-entry.js'],bundle:true,format:'esm',platform:'browser',outfile:resolve(admin,'sdk.js')});
console.log('Local portal artifacts prepared in work/release-003-web. No hosting or deployment performed.');
