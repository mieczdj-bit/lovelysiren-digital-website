const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try{
  for(const width of [390,1440]){
   const page=await browser.newPage({viewport:{width,height:900}}),errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   const base='http://127.0.0.1:18767';
   const response=await page.goto(base+'/admin/');
   assert.match(response.headers()['x-robots-tag'],/noindex/);
   await page.getByRole('heading',{name:'Administrator sign-in'}).waitFor();
   await page.getByRole('button',{name:'Test non-administrator access'}).click();
   await page.getByRole('heading',{name:'Access Denied'}).waitFor();
   assert.equal(new URL(page.url()).pathname,'/admin/denied/');
   assert.equal(await page.getByRole('link',{name:'Return to home'}).getAttribute('href'),'http://127.0.0.1:18769/');
   await page.goto(base+'/admin/');
   await page.getByRole('button',{name:'Sign in as synthetic administrator'}).click();
   await page.getByRole('heading',{name:'Dashboard'}).waitFor();
   assert.equal(new URL(page.url()).pathname,'/admin/dashboard/');
   await page.reload();await page.getByRole('heading',{name:'Dashboard'}).waitFor();
   await page.getByRole('button',{name:'Sign out'}).click();
   await page.getByRole('heading',{name:'Administrator sign-in'}).waitFor();
   assert.deepEqual(errors,[]);await page.close();
  }
  console.log('Admin access browser checks passed at 390 and 1440px.');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
