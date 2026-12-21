import {readFileSync,writeFileSync,mkdirSync,existsSync,copyFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {build} from 'esbuild';
import {publicFirebaseOptions} from './public-firebase-options.mjs';
const config=JSON.parse(readFileSync(process.argv[2],'utf8'));
if(config.projectId!=='lovelysirendigital-4efeb'||config.firebasePublic?.projectId!==config.projectId||
 !config.firebasePublic?.apiKey||!config.firebasePublic?.appId)throw Error('Company web config required');
const src=resolve('staging/customer-refinement-011c'),out=resolve('work/customer-refinement-011c-overlay/account');
mkdirSync(out,{recursive:true});
const baseline=resolve(src,'settings-baseline.html');
if(!existsSync(baseline)){
 const r=await fetch('https://account.lovelysirendigital.com/account/settings.html');
 if(!r.ok)throw Error('Cannot read settings baseline');writeFileSync(baseline,await r.text());
}
let html=readFileSync(baseline,'utf8');
const old=/<main id="main" class="wrap account-shell">[\s\S]*?<div class="account-card">/;
if(!old.test(html)||!html.includes('<form id="avatar">')||!html.includes('<form id="upgrade"'))throw Error('Unexpected settings baseline');
html=html.replace(old,'<main id="main" class="lsd-shell lsd-settings"><section class="lsd-hero"><div id="settings-avatar"></div>'+
 '<div><p class="lsd-eyebrow">LOVELYSIREN ACCOUNT</p><h1>Account Settings</h1><p>Manage your profile and sign-in options.</p></div></section>'+
 '<section id="settings-gate"><p>Sign in to manage your account.</p><a class="lsd-action" href="/account/sign-in.html">Sign In</a></section><div class="account-card" hidden>')
 .replace('<h1>Account Settings</h1><form id="display">','<form id="display">')
 .replace(/(<form id="avatar">[\s\S]*?<\/form>)/,'<div hidden>$1</div><p><a class="lsd-action" href="/account/?view=avatars">Choose an avatar in My Avatars</a></p>')
 .replace('<form id="upgrade" hidden><h2>Full membership</h2>','<form id="upgrade" hidden><h2>Full Membership</h2>'+
  '<p>Full Membership adds a verified email and password sign-in option to your existing account. Your company identity and ordinary rewards stay the same. You can keep your Basic account. There is no payment for this upgrade.</p>')
 .replace('Accept the current membership policies','I accept the <a href="https://lovelysirendigital.com/terms.html">Terms of Service</a> and <a href="https://lovelysirendigital.com/privacy.html">Privacy Policy</a>')
 .replace('<button id="logout">','<button id="logout" type="button">');
writeFileSync(resolve(out,'settings.html'),html);
for(const [entry,target] of [['dashboard.js','customer-dashboard.js'],['account-nav.js','customer-nav.js'],['bridge.js','session-bridge.js']]){
 await build({entryPoints:[resolve(src,entry)],bundle:true,format:'esm',platform:'browser',minify:true,
  define:{__FIREBASE_PUBLIC__:JSON.stringify(publicFirebaseOptions(config.firebasePublic))},outfile:resolve(out,target)});
}
copyFileSync(resolve(src,'experience.css'),resolve(out,'experience.css'));
console.log('Built account refinement overlay.');
