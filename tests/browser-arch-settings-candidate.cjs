const {chromium}=require('playwright');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const assert=require('node:assert/strict');
(async()=>{
 const dir=process.env.LSD_ARCH_PRIVATE_DIR;
 const html=readFileSync(join(dir,'settings.html'),'utf8');
 const source=readFileSync(join(dir,'controlled.js'),'utf8');
 const seam='var client = createUniversalClient(config);';
 assert.equal(source.split(seam).length,2);
 // Inject only the Auth/API fixture. The candidate Settings handler stays intact.
 const fixture=`var client = Object.assign(createUniversalClient(config), {
  restore:async()=>{}, readProfile:async()=>({displayName:localStorage.getItem('name')||'Before',membership:'full',avatars:[]}),
  updateProfile:async(value)=>{const r=await fetch('/api/company/profile.update.v1',{method:'POST',body:JSON.stringify({displayName:value})});const result=await r.json();localStorage.setItem('name',result.displayName);return result;}
 });`;
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
 try{
  const page=await browser.newPage(); page.on('pageerror',e=>console.error(e.message));
  await page.route('https://account.lovelysirendigital.com/**',r=>{
   const path=new URL(r.request().url()).pathname;
   if(path.endsWith('/settings.html'))return r.fulfill({contentType:'text/html',body:html});
   if(path.endsWith('/controlled.js'))return r.fulfill({contentType:'text/javascript',body:source.replace(seam,fixture)});
   if(path.endsWith('/profile.update.v1')){
    assert.equal(r.request().method(),'POST');
    assert.deepEqual(r.request().postDataJSON(),{displayName:'After'});
    return r.fulfill({json:{displayName:'After'}});
   }
   if(path.endsWith('/customer-nav.js'))return r.fulfill({contentType:'text/javascript',body:"document.querySelector('.lsd-settings .account-card').hidden=false;"});
   return r.fulfill({contentType:'text/javascript',body:''});
  });
  await page.goto('https://account.lovelysirendigital.com/account/settings.html');
  await page.waitForFunction(()=>document.querySelector('#displayName').value==='Before',{},{timeout:8000});
  await page.locator('#displayName').fill('After');
  await Promise.all([page.waitForResponse('**/profile.update.v1'),page.locator('#display button').click()]);
  await page.getByText('Display name saved.').waitFor();
  await page.reload();
  await page.waitForFunction(()=>document.querySelector('#displayName').value==='After');
  console.log('Captured Settings HTML and candidate handler passed POST and reload');
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});

