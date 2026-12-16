const {chromium}=require('playwright');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 for(const [name,viewport] of [['desktop',{width:1440,height:900}],['mobile',{width:390,height:844}]]){
  const page=await browser.newPage({viewport});const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:18767/admin/');
  await page.getByRole('button',{name:'Sign in as synthetic administrator'}).click();
  await page.getByRole('heading',{name:'Dashboard'}).waitFor();
  await page.getByRole('button',{name:'Products',exact:true}).click();
  await page.getByRole('heading',{name:'Product Registry'}).waitFor();
  await page.getByRole('button',{name:'Mail Center'}).click();
  await page.getByLabel('Internal title').fill('Synthetic preview');
  await page.getByRole('button',{name:'Preview',exact:true}).click();
  await page.locator('pre').waitFor();
  await page.screenshot({path:'artifacts/admin-001/'+name+'.png',fullPage:true});
  await page.getByRole('button',{name:'Version History'}).click();
  await page.getByLabel('Version',{exact:true}).fill('1.0.0');
  await page.getByRole('button',{name:'Preview',exact:true}).click();
  await page.getByRole('button',{name:'Sign out'}).click();
  await page.getByRole('heading',{name:'Administrator sign-in'}).waitFor();
  console.log(name,'module navigation passed; errors',errors);await page.close();
 }
 await browser.close();
})().catch(e=>{console.error(e);process.exitCode=1});
