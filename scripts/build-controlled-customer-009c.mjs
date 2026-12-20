 // Build the customer account pages from the existing website templates.
 import {readFileSync,writeFileSync,mkdirSync,copyFileSync,existsSync} from 'node:fs';
 import {resolve,dirname} from 'node:path';
 import {build} from 'esbuild';
 import {pages} from '../staging/customer-009c/pages.mjs';
 import {publicFirebaseOptions} from './public-firebase-options.mjs';
 import {verifyPublishedPolicies} from './preflight-release-003.mjs';
 import {AVATAR_GALLERY} from '../functions/src/avatar-gallery.js';
 const file=process.argv[2];if(!file)throw Error('Private reviewed configuration required');
 const c=JSON.parse(readFileSync(file,'utf8'));
 if(c.projectId!=='lovelysirendigital-4efeb'||c.customerOrigins?.[0]!=='https://lovelysiren-account.web.app'||
  c.firebasePublic?.projectId!==c.projectId||verifyPublishedPolicies(c.policies).length)throw Error('Verified customer configuration required');
 const out=resolve('work/release-009c-customer');
 if(existsSync(out))throw Error('Use a clean build workspace; customer output already exists');
 mkdirSync(resolve(out,'account'),{recursive:true});
 for(const [page,body] of Object.entries(pages)){
  let html=readFileSync(resolve('account',page),'utf8');
  if(!/<main\b[^>]*>[\s\S]*?<\/main>/.test(html))throw Error('Unexpected account template');
  html=html.replace(/<main\b[^>]*>[\s\S]*?<\/main>/,`<main id="main" class="wrap account-shell"><div class="account-heading"><img src="../assets/brand/icon-48.png" alt="" width="48" height="48"><p class="eyebrow dark">LovelySiren Account</p></div><div class="account-card">${body}</div></main>`);
  html=html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/g,'')
   .replace(/<p>Sign-in integration is being developed\.<\/p>/g,'')
   .replace(/href="\.\.\/(?!account\/)([^"]+\.html(?:#[^"]*)?)"/g,'href="https://lovelysirendigital.com/$1"')
   .replace('</footer>','<div class="wrap"><a href="https://lovelysirendigital.com/">Return to LovelySiren Digital website</a></div></footer>')
   .replace('</body>','<script src="../site.js" defer></script><script type="module" src="controlled.js"></script></body>');
  if(page==='settings.html')html=html.replace('</head>','<link rel="stylesheet" href="avatar-gallery.css"></head>');
  writeFileSync(resolve(out,'account',page),html);
 }
 for(const file of ['styles.css','site.js','favicon.ico','apple-touch-icon.png','site.webmanifest','account/account.css',
  'assets/brand/google-g.svg','assets/brand/icon-16.png','assets/brand/icon-32.png','assets/brand/icon-48.png',
  'assets/brand/icon-192.png','assets/brand/icon-512.png']){
  const dest=resolve(out,file);mkdirSync(dirname(dest),{recursive:true});copyFileSync(resolve(file),dest);
 }
 for(const {image} of AVATAR_GALLERY){
  const file='assets/avatars/'+image,dest=resolve(out,file);mkdirSync(dirname(dest),{recursive:true});copyFileSync(resolve(file),dest);
 }
 copyFileSync(resolve('staging/customer-009c/avatar-gallery.css'),resolve(out,'account/avatar-gallery.css'));
 const config={firebase:publicFirebaseOptions(c.firebasePublic),endpoint:c.customerOrigins[0]+'/api/company',
  termsVersion:c.policies.termsVersion,privacyVersion:c.policies.privacyVersion};
 await build({entryPoints:['staging/customer-009c/client.js'],bundle:true,format:'esm',platform:'browser',
  define:{__CUSTOMER_CONFIG__:JSON.stringify(config)},outfile:resolve(out,'account/controlled.js')});
 console.log('Customer account website built locally. No deployment performed.');
