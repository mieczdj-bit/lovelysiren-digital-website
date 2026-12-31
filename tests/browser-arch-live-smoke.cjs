const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
 try{
 for(const viewport of [{width:375,height:812},{width:1440,height:900}]){
  const context=await browser.newContext({viewport});
  const page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  for(const route of ['settings.html','sign-in.html','create.html']){
   const response=await page.goto('https://account.lovelysirendigital.com/account/'+route,{waitUntil:'networkidle'});
   assert.equal(response.status(),200);
   if(route==='settings.html'){
    await page.locator('#settings-gate').waitFor({state:'visible'});
    assert.equal(await page.locator('.lsd-settings .account-card').isVisible(),false);
    assert.equal(await page.locator('.lsd-account-nav a').count(),7);
    assert.equal(await page.locator('#form-message').textContent(),'');
   }else if(route==='sign-in.html'){
    await page.locator('#password-login').waitFor({state:'visible'});
    assert.equal(await page.locator('#google').isVisible(),true);
   }else{
    assert.ok(await page.locator('input[type=checkbox][required]').count()>0);
   }
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'horizontal overflow');
  }
  assert.deepEqual(errors,[]);
  console.log(viewport.width+'px live signed-out Settings/sign-in/signup smoke PASS');
  await context.close();
 }
 }finally{await browser.close();}
})().catch(e=>{console.error(e.message);process.exitCode=1;});
