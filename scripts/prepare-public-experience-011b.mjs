import {readFileSync,writeFileSync,copyFileSync,existsSync} from 'node:fs';
import {resolve} from 'node:path';
import {build} from 'esbuild';
const dest=resolve(process.argv[2]||'../lsd-011a-public');
if(!existsSync(resolve(dest,'.git'))||!existsSync(resolve(dest,'CNAME'))||
 readFileSync(resolve(dest,'CNAME'),'utf8').trim()!=='lovelysirendigital.com')throw Error('Expected public website worktree');
const src=resolve('staging/customer-experience-011b');
await build({entryPoints:[resolve(src,'public-nav.js')],bundle:true,format:'iife',platform:'browser',minify:true,
 outfile:resolve(dest,'customer-navigation.js')});
copyFileSync(resolve(src,'experience.css'),resolve(dest,'customer-navigation.css'));
const pages=['index.html','about.html','studio.html','company.html','support.html','delete-account.html',
 'privacy.html','terms.html','games/road-trip-arcade.html','games/road-trip-arcade-privacy.html','legal/website-terms/index.html'];
const menu='<details class="account dropdown"><summary aria-label="Sign in options"><span class="lsd-avatar" aria-hidden="true">◉</span><span>Sign In</span><span aria-hidden="true">⌄</span></summary>'+
 '<div class="dropdown-list account-list"><a href="https://account.lovelysirendigital.com/account/sign-in.html">Sign In</a>'+
 '<a href="https://account.lovelysirendigital.com/account/create.html">Create Account</a></div></details>';
for(const page of pages){
 const path=resolve(dest,page);let html=readFileSync(path,'utf8');
 if(html.includes('/customer-navigation.js'))throw Error('Already prepared '+page);
 if(page==='support.html'){
  if(!/<header>[\s\S]*?<\/header>/.test(html))throw Error('Missing support header');
  html=html.replace('</header>','<div class="header-controls lsd-support-account">'+menu+'</div></header>');
 }else{
  const pattern=/<details class="account dropdown">[\s\S]*?<\/details>/;
  if(!pattern.test(html))throw Error('Missing account menu '+page);
  html=html.replace(pattern,menu);
 }
 if(!html.includes('</head>')||!html.includes('</body>'))throw Error('Invalid page '+page);
 html=html.replace('</head>','<link rel="stylesheet" href="/customer-navigation.css"></head>')
  .replace('</body>','<script src="/customer-navigation.js" defer></script></body>');
 writeFileSync(path,html);
}
console.log('Prepared '+pages.length+' public pages.');
