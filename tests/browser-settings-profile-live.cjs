const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});try{
for(const width of [375,1440]){
 const context=await browser.newContext({viewport:{width,height:900}}),page=await context.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 for(const suffix of ['', '?view=avatars']){
 const response=await page.goto('https://account.lovelysirendigital.com/account/'+suffix,{waitUntil:'networkidle'});
 assert.equal(response.status(),200);
 await page.locator('#customer-dashboard').getByRole('link',{name:'Sign In',exact:true}).waitFor();
 assert.equal(await page.locator('#saved-account-profile').count(),0);
 assert.equal(await page.locator('.lsd-avatar-tile').count(),0);
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 }
 assert.deepEqual(errors,[]);await context.close();console.log(width+'px live dashboard and My Avatars signed-out smoke PASS');
}
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
