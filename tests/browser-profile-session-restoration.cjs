const {chromium}=require('playwright'),{build}=require('esbuild'),assert=require('node:assert/strict');
(async()=>{
 const entry="import {watchAccount} from './staging/customer-completion-012/auth.js';window.session=watchAccount(value=>{window.observed=value?.phase||(value?.state?'member':'other')});";
 const built=await build({stdin:{contents:entry,resolveDir:process.cwd()},bundle:true,write:false,format:'iife',define:{__FIREBASE_PUBLIC__:'{}'},plugins:[{name:'auth-fixture',setup(b){
 b.onResolve({filter:/^firebase\/(app|auth)$/},a=>({path:a.path,namespace:'fixture'}));
 b.onLoad({filter:/.*/,namespace:'fixture'},a=>({contents:a.path==='firebase/app'?'export const getApps=()=>[{}];export const initializeApp=()=>({});':`
 const user={uid:'fixture-self',getIdToken:async()=>{const mode=localStorage.getItem('mode');if(mode==='revoked')throw {code:'auth/user-token-expired'};return 'synthetic-token';}};
 const auth={currentUser:null};
 export const getAuth=()=>auth;
 export const onIdTokenChanged=(a,fn)=>{window.fixtureCallback=fn;setTimeout(()=>{a.currentUser=localStorage.getItem('mode')==='out'?null:user;fn(a.currentUser);},100);};
 export const signOut=async a=>{window.signouts=(window.signouts||0)+1;a.currentUser=null;window.fixtureCallback(null);};
 `}));
 }}]});
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
 try{
 const page=await browser.newPage();
 await page.route('https://session.test/**',async r=>{
 if(new URL(r.request().url()).pathname==='/bundle.js')return r.fulfill({contentType:'text/javascript',body:built.outputFiles[0].text});
 if(r.request().method()==='POST'){const mode=await page.evaluate(()=>localStorage.getItem('mode'));if(mode==='network')return r.abort();if(mode==='denied')return r.fulfill({status:401,json:{error:'sign-in-required'}});return r.fulfill({json:{displayName:'Own Member',companyUsername:'CompanyName'}});}
 return r.fulfill({contentType:'text/html',body:'<div class="header-controls"><details class="account"><summary></summary><div class="account-list"></div></details></div><script src="/bundle.js"></script>'});
 });
 await page.goto('https://session.test/');await page.waitForFunction(()=>window.observed==='member');
 await page.reload();await page.waitForFunction(()=>window.observed==='member');assert.equal(await page.evaluate(()=>window.signouts||0),0);
 await page.evaluate(()=>localStorage.setItem('mode','network'));await page.reload();await page.waitForFunction(()=>window.observed==='error');assert.equal(await page.evaluate(()=>window.signouts||0),0);
 await page.evaluate(()=>localStorage.removeItem('mode'));await page.evaluate(()=>window.session.reload());await page.waitForFunction(()=>window.observed==='member');
 await page.evaluate(()=>localStorage.setItem('mode','denied'));await page.reload();await page.waitForFunction(()=>window.signouts===1);
 // Deliberate logout clears state and signs out once.
 await page.evaluate(()=>localStorage.removeItem('mode'));await page.reload();await page.waitForFunction(()=>window.observed==='member');await page.evaluate(()=>window.session.logout());await page.waitForFunction(()=>window.observed==='signed-out');
 await page.evaluate(()=>localStorage.setItem('mode','out'));await page.reload();await page.waitForFunction(()=>window.observed==='signed-out');
 console.log('Auth restoration/reload, network error without logout, retry, server401 and deliberate sign-out fixtures PASS');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
