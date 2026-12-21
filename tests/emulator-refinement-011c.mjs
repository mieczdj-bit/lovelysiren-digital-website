// Local Firebase Auth emulator only. No production credentials or accounts.
import {build} from 'esbuild';
import {chromium} from 'playwright';
import {createServer} from 'node:http';
import {spawn} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
const src=resolve('staging/customer-refinement-011c');
const dashboard=readFileSync(resolve('work/customer-experience-011b-overlay/account/index.html'),'utf8');
const publicHtml='<html><head><link rel="stylesheet" href="/experience.css"></head><body><div class="header-controls"><details class="account"><summary>Sign In</summary><div class="account-list"></div></details></div><script src="/public.js"></script></body></html>';
const servers=[];
async function start(handler){const s=createServer(handler);await new Promise(r=>s.listen(0,'127.0.0.1',r));servers.push(s);return 'http://127.0.0.1:'+s.address().port;}
let account,site,bundles={},rejectSession=false;
const selections=new Map();
async function handler(req,res){
 const path=new URL(req.url,'http://localhost').pathname;
 if(path.startsWith('/api/company/')){
  const token=req.headers.authorization?.split(' ')[1];
  if(!token||rejectSession){res.writeHead(401);res.end();return;}
  let payload;try{payload=JSON.parse(Buffer.from(token.split('.')[1],'base64url').toString());}catch{res.writeHead(401);res.end();return;}
  const name=payload.email?.startsWith('first')?'HarborFinch':'MoonOtter';
  if(path.endsWith('profile.update.v1')){
   let body='';for await(const chunk of req)body+=chunk;
   selections.set(name,JSON.parse(body).selectedAvatarId);
  }
  const selectedAvatarId=selections.get(name)||'cartoon-2';
  res.setHeader('content-type','application/json');
  if(path.endsWith('profile.read.v1'))res.end(JSON.stringify({companyUsername:name,displayName:name,selectedAvatarId,
   avatars:Array.from({length:16},(_,i)=>({id:'cartoon-'+(i+1),kind:'standard',label:'Cartoon portrait '+(i+1)}))}));
  else res.end(JSON.stringify({balance:0,selectedAvatarId,ownedAvatars:[],products:[],items:[],next:null}));
  return;
 }
 if(path==='/experience.css'){res.setHeader('content-type','text/css');res.end(readFileSync(resolve(src,'experience.css')));return;}
 if(path.startsWith('/account/ecosystem-art/')){
  res.setHeader('content-type','image/webp');res.end(readFileSync(resolve('staging/customer-portal/art',path.split('/').at(-1))));return;
 }
 const key=path.endsWith('bridge.js')?'bridge':path.includes('public.js')?'public':path.includes('dashboard.js')?'dashboard':null;
 if(key&&bundles[key]){res.setHeader('content-type','text/javascript');res.end(bundles[key]);return;}
 res.setHeader('content-type','text/html');
 if(path.includes('session-bridge.html'))res.end('<html><body><script type="module" src="/bridge.js"></script></body></html>');
 else if(req.headers.host===new URL(site).host)res.end(publicHtml);
 else res.end(dashboard.replace('/account/customer-dashboard.js','/dashboard.js'));
}
account=await start(handler);site=await start(handler);
const emulator=spawn(process.execPath,[resolve('node_modules/firebase-tools/lib/bin/firebase.js'),'emulators:start','--only','auth',
 '--project','demo-011b','--config','firebase.release-009.emulators.json'],{stdio:'pipe',windowsHide:true,env:{...process.env,CI:'true'}});
let logs='';emulator.stdout.on('data',d=>logs+=d);emulator.stderr.on('data',d=>logs+=d);
let browser;
try{
 for(let i=0;i<90;i++){
  try{await fetch('http://127.0.0.1:19109/');break;}catch{}
  if(emulator.exitCode!==null||i===89)throw Error('Auth emulator failed: '+logs.slice(-1500));
  await new Promise(r=>setTimeout(r,1000));
 }
 const setup='import {auth} from "./auth.js"; import {connectAuthEmulator,createUserWithEmailAndPassword,signInWithEmailAndPassword,signOut} from "firebase/auth";'+
  'connectAuthEmulator(auth,"http://127.0.0.1:19109",{disableWarnings:true});'+
  'window.testCreate=(e,p)=>createUserWithEmailAndPassword(auth,e,p);window.testLogin=(e,p)=>signInWithEmailAndPassword(auth,e,p);window.testLogout=()=>signOut(auth);';
 for(const [key,entry] of Object.entries({dashboard:'await import("./dashboard.js");',bridge:'await import("./bridge.js");',public:'import "../customer-experience-011b/public-nav.js";'})){
  const code=key==='public'?entry:setup+entry;
  const result=await build({stdin:{contents:code,resolveDir:src,sourcefile:'test-entry.js'},bundle:true,format:'esm',platform:'browser',write:false,
   define:{__FIREBASE_PUBLIC__:JSON.stringify({projectId:'demo-011b',apiKey:'demo-key',appId:'1:123:web:abc',authDomain:'localhost'})},
   plugins:[{name:'local-origins',setup(b){b.onLoad({filter:/shared\.js$/},()=>({loader:'js',contents:readFileSync(resolve(src,'shared.js'),'utf8')
    .replace('https://account.lovelysirendigital.com',account).replace('https://lovelysirendigital.com',site)}));}}]});
  bundles[key]=result.outputFiles[0].contents;
 }
 browser=await chromium.launch({channel:'chrome',headless:true});
 const context=await browser.newContext(),a=await context.newPage();
 await a.goto(account+'/account/');await a.waitForFunction(()=>!!window.testCreate);
 await a.evaluate(()=>window.testCreate('first@example.test','Local-test-password-123!'));
 await a.getByRole('heading',{name:'HarborFinch'}).waitFor();
 const p=await context.newPage();await p.goto(site);
 await p.locator('.account summary').getByText('HarborFinch').waitFor({timeout:15000});
 await a.goto(account+'/account/?view=avatars');
 const tile=a.locator('.lsd-avatar-tile').filter({hasText:'Cartoon portrait 16'});
 await tile.click();
 await a.waitForFunction(()=>[...document.querySelectorAll('.lsd-avatar-tile')].some(b=>b.textContent.includes('Cartoon portrait 16')&&b.getAttribute('aria-pressed')==='true'));
 await p.waitForFunction(()=>document.querySelector('.account summary img')?.src.includes('cartoon-16.webp'),{},{timeout:15000});
 await a.waitForFunction(()=>document.querySelector('.account summary img')?.src.includes('cartoon-16.webp'));
 await p.locator('.account summary').click();await p.getByRole('button',{name:'Sign Out'}).click();
 await a.getByText('Sign in to view your account.').waitFor();
 await p.locator('.account summary').getByText('Sign In').waitFor();
 await a.evaluate(()=>window.testCreate('second@example.test','Local-test-password-123!'));
 await a.goto(account+'/account/');
 await a.getByRole('heading',{name:'MoonOtter'}).waitFor();
 await p.reload();await p.locator('.account summary').getByText('MoonOtter').waitFor({timeout:15000});
 // A rejected session must clear both origins' visible state.
 rejectSession=true;await p.reload();
 await a.getByText('Sign in to view your account.').waitFor({timeout:15000});
 await p.locator('.account summary').getByText('Sign In').waitFor({timeout:15000});
 rejectSession=false;
 await a.evaluate(()=>window.testLogin('second@example.test','Local-test-password-123!'));
 await a.getByRole('heading',{name:'MoonOtter'}).waitFor();
 await a.evaluate(()=>window.testLogout());
 await p.locator('.account summary').getByText('Sign In').waitFor({timeout:15000});
 assert.equal(await a.getByText('HarborFinch').count(),0);
 console.log('PASS: Firebase Auth emulator, cross-origin session, switching, sign-out and rejected-session cleanup.');
}finally{await browser?.close();for(const s of servers)s.close();emulator.kill();}
