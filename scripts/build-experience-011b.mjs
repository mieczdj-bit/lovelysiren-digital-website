import {readFileSync,writeFileSync,mkdirSync,copyFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {build} from 'esbuild';
import {publicFirebaseOptions} from './public-firebase-options.mjs';
const config=JSON.parse(readFileSync(process.argv[2],'utf8'));
if(config.projectId!=='lovelysirendigital-4efeb'||config.firebasePublic?.projectId!==config.projectId||
 !config.firebasePublic?.appId||!config.firebasePublic?.apiKey)throw Error('Company web configuration required');
const src=resolve('staging/customer-experience-011b'),out=resolve('work/customer-experience-011b-overlay/account');
mkdirSync(out,{recursive:true});
const bundle=async(entry,target,define={})=>build({entryPoints:[resolve(src,entry)],bundle:true,format:'esm',platform:'browser',
 minify:true,define,outfile:resolve(out,target)});
const define={__FIREBASE_PUBLIC__:JSON.stringify(publicFirebaseOptions(config.firebasePublic))};
await bundle('dashboard.js','customer-dashboard.js',define);
await bundle('account-nav.js','customer-nav.js',define);
await bundle('bridge.js','session-bridge.js',define);
copyFileSync(resolve(src,'experience.css'),resolve(out,'experience.css'));
writeFileSync(resolve(out,'session-bridge.html'),'<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="robots" content="noindex,nofollow"><title>Account session</title></head><body><script type="module" src="/account/session-bridge.js"></script></body></html>');
const names=['index.html','sign-in.html','create.html','settings.html','forgot-password.html','verify-email.html','ecosystem.html'];
const pages={};
for(const name of names){
 pages[name]=readFileSync(resolve(src,'baseline',name),'utf8');
}
function enhance(html,name){
 if(!html.includes('</head>')||!html.includes('</body>')||!html.includes('account-list'))throw Error('Unexpected baseline '+name);
 html=html.replace('</head>','<link rel="stylesheet" href="/account/experience.css"></head>');
 html=html.replace('</body>','<script type="module" src="/account/'+(name==='index.html'||name==='ecosystem.html'?'customer-dashboard.js':'customer-nav.js')+'"></script></body>');
 html=html.replace(/<p>Sign-in integration is being developed\.<\/p>/g,'');
 html=html.replace(/<aside class="account-notice"><strong>Account services are not available yet\.<\/strong>[\s\S]*?<\/aside>/g,'');
 return html;
}
for(const name of names){
 let html=pages[name];
 if(name==='index.html'||name==='ecosystem.html'){
  const header=pages['index.html'].match(/<header\b[\s\S]*?<\/header>/)?.[0];
  const footer=pages['index.html'].match(/<footer\b[\s\S]*?<\/footer>/)?.[0];
  if(!header||!footer)throw Error('Missing account shell');
  html='<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+
   '<title>My Account | LovelySiren Digital</title><meta name="robots" content="noindex,nofollow"><link rel="stylesheet" href="/styles.css">'+
   '<link rel="icon" href="/assets/brand/icon-32.png"></head><body><a class="skip" href="#main">Skip to content</a>'+
   header+readFileSync(resolve(src,'dashboard-body.html'),'utf8')+footer+'<script src="/site.js" defer></script></body></html>';
  if(name==='ecosystem.html')html=html.replace('<body>','<body data-legacy-ecosystem>');
 }
 writeFileSync(resolve(out,name),enhance(html,name));
}
console.log('Built restricted customer website overlay.');
