const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const browser=await chromium.launch({channel:'chrome',headless:true});fs.mkdirSync('artifacts/admin-001',{recursive:true});
for(const [name,viewport] of [['desktop',{width:1440,height:900}],['mobile',{width:390,height:844}]]){
 const page=await browser.newPage({viewport});await page.goto('http://127.0.0.1:18767/');await page.getByRole('button',{name:'Sign in as synthetic administrator'}).click();await page.getByRole('button',{name:'Mail Center'}).click();await page.locator('form').waitFor();await page.screenshot({path:'artifacts/admin-001/'+name+'.png',fullPage:true});await page.close();
}await browser.close()})().catch(e=>{console.error(e);process.exitCode=1});
