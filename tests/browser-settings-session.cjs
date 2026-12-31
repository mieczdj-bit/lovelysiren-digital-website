const {chromium}=require('playwright');
const {build}=require('esbuild');
const assert=require('node:assert/strict');
(async()=>{
 const bundled=await build({entryPoints:['staging/customer-completion-012/account-nav.js'],bundle:true,write:false,format:'iife',
 plugins:[{name:'session-fixture',setup(b){
  b.onResolve({filter:/^\.\/auth\.js$/},()=>({path:'auth',namespace:'fixture'}));
  b.onResolve({filter:/^\.\/deletion\.js$/},()=>({path:'deletion',namespace:'fixture'}));
  b.onLoad({filter:/.*/,namespace:'fixture'},a=>({contents:a.path==='deletion'?'export function installDeletion(){};':
   'export const auth={};export const request=async()=>({});export function notifyProfileChanged(){};export function watchAccount(fn){window.accountState=fn;fn(null);}'}));
 }}]});
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
 try{
  const page=await browser.newPage();
  await page.setContent('<body data-account-page="settings"><main id="main" class="lsd-settings"><section class="lsd-hero"></section><section id="settings-gate"><p>Sign in</p></section><div class="account-card" hidden><form id="display"><input id="displayName" name="displayName"><button>Save</button></form><div id="upgrade"></div><div id="avatar"><div id="avatar-options"></div><p id="avatar-status"></p></div><p id="form-message">Sign in to manage your account.</p></div></main>');
  await page.addScriptTag({content:bundled.outputFiles[0].text});
  for(const state of [null,{error:true},{state:null,profile:null}]){
   await page.evaluate(s=>window.accountState(s),state);
   assert.equal(await page.locator('.account-card').isVisible(),false);
   assert.equal(await page.locator('#settings-gate').isVisible(),true);
  }
  for(const membership of ['basic','full']){
   await page.evaluate(m=>window.accountState({state:{signedIn:true},profile:{displayName:'Test Member',membership:m,avatars:[]}}),membership);
   assert.equal(await page.locator('.account-card').isVisible(),true);
   assert.equal(await page.locator('#displayName').inputValue(),'Test Member');
   assert.equal(await page.locator('#form-message').textContent(),'');
  }
  await page.evaluate(()=>window.accountState({error:true}));
  assert.equal(await page.locator('.account-card').isVisible(),false);
  await page.getByText('Your account settings could not be loaded. Try again.').waitFor();
  console.log('Settings session fixture passed signed-out/pending, failed/incomplete, basic/full and failed-refresh visibility');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
