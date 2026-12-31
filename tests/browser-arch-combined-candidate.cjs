const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
(async()=>{
 const dir=process.env.LSD_ARCH_PRIVATE_DIR;
 const read=n=>fs.readFileSync(path.join(dir,n),'utf8');
 const html={settings:read('settings.html')};
 for(const name of ['sign-in','create']){
  const r=await fetch('https://account.lovelysirendigital.com/account/'+name+'.html');
  assert.equal(r.status,200);html[name]=await r.text();
 }
 let control=read(process.env.LSD_PROFILE_CANDIDATE?'controlled.profile-candidate.js':'controlled.session-candidate.js'),nav=read(process.env.LSD_PROFILE_CANDIDATE?'customer-nav.profile-candidate.js':'customer-nav.session-candidate.js');
 const seam='var client = createUniversalClient(config);';assert.equal(control.split(seam).length,2);
 control=control.replace(seam,`var client=Object.assign(createUniversalClient(config),{
 restore:async()=>{},readProfile:async()=>window.fixtureProfile(),
 updateProfile:async displayName=>{const r=await fetch('/api/company/profile.update.v1',{method:'POST',body:JSON.stringify({displayName})});return r.json();},
 signInPassword:async()=>{if(window.fixtureError)throw {code:window.fixtureError};},
 resolve:async()=>{if(window.resolveError)throw {code:window.resolveError};return {};},
 });`);
 const googleStart=control.indexOf('async function google() {'),googleEnd=control.indexOf('\nasync function destination()',googleStart);
 assert.ok(googleStart>0&&googleEnd>googleStart);
 control=control.slice(0,googleStart)+'async function google(){if(window.fixtureError)throw {code:window.fixtureError};}\n'+control.slice(googleEnd);
 const marker='ri(value=>{';assert.equal(nav.split(marker).length,2);
 nav=nav.replace(marker,`(function(cb){window.emitSettings=function(mode){
 const profile=window.fixtureProfile();
 const value=mode==='member'?{state:{signedIn:true,name:profile.displayName,avatarId:'cartoon-1'},profile}:mode==='failed'?{error:true}:null;
 yn(value?.state,async()=>{});cb(value);};
 window.emitSettings('member');})(value=>{`);
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
 try{
 const page=await browser.newPage({viewport:{width:375,height:812}});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(()=>{window.fixtureProfile=()=>({displayName:localStorage.getItem('displayName')||'Original Member',membership:localStorage.getItem('membership')||'full',companyUsername:'SavedCompanyName',signIn:{email:'own-account@example.test',emailVerified:true,methods:localStorage.getItem('membership')==='basic'?['google.com']:['google.com','password'],currentMethod:'google.com'},linkedProducts:[{productId:'road-trip-arcade',name:'Road Trip Arcade'}],lovelySirenId:'private-fixture-id',avatars:[],selectedAvatarId:'cartoon-1'});});
 await page.route('https://account.lovelysirendigital.com/**',async r=>{
  const p=new URL(r.request().url()).pathname;
  for(const [name,body] of Object.entries(html))if(p==='/account/'+name+'.html')return r.fulfill({contentType:'text/html',body});
  if(p.endsWith('/controlled.js'))return r.fulfill({contentType:'text/javascript',body:control});
  if(p.endsWith('/customer-nav.js'))return r.fulfill({contentType:'text/javascript',body:nav});
  if(p.endsWith('/profile.update.v1')){
   assert.equal(r.request().method(),'POST');const body=r.request().postDataJSON();assert.equal(body.displayName,'Updated Member');
   await page.evaluate(()=>localStorage.setItem('displayName','Updated Member'));
   return r.fulfill({json:{displayName:'Updated Member'}});
  }
  if(p==='/account/index.html')return r.fulfill({contentType:'text/html',body:'Signed in'});
  if(/\.css$/.test(p))return r.continue();
  return r.fulfill({contentType:'text/javascript',body:''});
 });
 await page.goto('https://account.lovelysirendigital.com/account/settings.html');
 await page.waitForFunction(()=>document.querySelector('#displayName').value==='Original Member');
 assert.equal(await page.locator('.lsd-account-nav a').count(),7);
 assert.equal(await page.locator('.lsd-account-nav [aria-current=page]').textContent(),'Account Settings');
 await page.locator('#displayName').fill('Updated Member');
 await Promise.all([page.waitForResponse('**/profile.update.v1'),page.locator('#display button').click()]);
 await page.getByText('Display name saved.').waitFor();
 await page.reload();await page.waitForFunction(()=>document.querySelector('#displayName').value==='Updated Member');
 assert.equal(await page.locator('#form-message').textContent(),'');
 if(process.env.LSD_PROFILE_CANDIDATE){
  const profile=page.locator('#saved-account-profile');
  for(const value of ['SavedCompanyName','Updated Member','own-account@example.test','Verified','Full','Google','Road Trip Arcade'])assert.ok((await profile.textContent()).includes(value));
  assert.equal((await profile.textContent()).includes('private-fixture-id'),false);
  await page.evaluate(()=>{localStorage.setItem('membership','basic');window.emitSettings('member');});
  assert.ok((await profile.textContent()).includes('Basic'));
  assert.equal((await profile.textContent()).includes('Email and password'),false);
  assert.equal(await page.locator('#settings-avatar').count(),0);
  assert.equal(await page.locator('.account-card #avatar').count(),0);
  assert.equal(await page.locator('.account-card a[href="/account/?view=avatars"]').count(),0);
 }

 for(const mode of ['signed-out','pending','failed']){
  await page.evaluate(m=>window.emitSettings(m),mode);assert.equal(await page.locator('.account-card').isVisible(),false);
  if(process.env.LSD_PROFILE_CANDIDATE)assert.equal(await page.locator('#saved-account-profile').count(),0);
 }
 await page.evaluate(()=>window.emitSettings('member'));
 assert.equal(await page.locator('.account-card').isVisible(),true);
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 for(const [width,height] of [[1440,900],[375,812]]){
  await page.setViewportSize({width,height});
  await page.goto('https://account.lovelysirendigital.com/account/sign-in.html');
  await page.locator('#password-login input[type=email]').fill('fixture@example.test');
  await page.locator('#password-login input[type=password]').fill('synthetic password');
  for(const code of ['auth/invalid-credential','auth/wrong-password','auth/user-not-found']){
   await page.evaluate(c=>window.fixtureError=c,code);
   await page.locator('#password-login button').click();
   await page.getByText('Sign-in could not be verified.',{exact:false}).waitFor();
  }
  for(const code of ['consent-required','identity-conflict']){
   await page.evaluate(c=>{window.fixtureError=null;window.resolveError=c;},code);
   await page.locator('#password-login button').click();
   await page.getByText(code==='consent-required'?'Review the current account policies before continuing.':'This sign-in has conflicting account records.',{exact:false}).waitFor();
   assert.ok(page.url().endsWith('sign-in.html'));
  }
  for(const code of ['auth/popup-blocked','auth/network-request-failed']){
   await page.evaluate(c=>window.fixtureError=c,code);await page.locator('#google').click();
   await page.getByText(code==='auth/popup-blocked'?'Allow the Google sign-in popup, then try again.':'Could not reach Google sign-in. Check your connection and try again.').waitFor();
  }
  await page.evaluate(()=>{window.fixtureError=null;window.resolveError=null;});await page.locator('#google').click();await page.waitForURL('**/index.html');
 }
 await page.goto('https://account.lovelysirendigital.com/account/create.html');
 assert.ok(await page.locator('input[type=checkbox][required]').count()>0);
 assert.deepEqual(errors,[]);
 console.log('Combined exact overlay handlers passed mobile/desktop Settings Save/reload, navigation, state failure, password/Google errors, policy/conflict retention, successful sign-in and signup required-consent structure. Auth/API fixtures only.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
