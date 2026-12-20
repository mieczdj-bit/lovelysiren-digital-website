const {chromium}=require('playwright');
const {readFileSync}=require('node:fs');
const path=require('node:path');
const root=path.join(__dirname,'../admin-local');
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{})});
 try{
  const page=await browser.newPage();let failPreview=false,saved=false;
  page.on('dialog',dialog=>dialog.accept());
  await page.route('http://admin.test/**',async route=>{
   const url=new URL(route.request().url()),p=url.pathname;
   if(p==='/admin/api/session-status')return route.fulfill({json:{active:true}});
   if(p==='/admin/api/products')return route.fulfill({json:{products:[],categories:['General Announcement']}});
   if(p==='/admin/api/mail/list')return route.fulfill({json:{items:saved?[{id:'draft-test',status:'draft',data:{title:'Disposable test',audience:{kind:'account',accountId:'lsid_00000000-0000-4000-8000-000000000000'}}}]:[]}});
   if(p==='/admin/api/mail/preview')return route.fulfill(failPreview?{status:403,json:{error:'admin-session-expired'}}:{json:{estimatedAccounts:1}});
   if(p==='/admin/api/mail/save'){saved=true;return route.fulfill({json:{id:'draft-test'}});}
   if(p==='/admin/api/mail/transition')return route.fulfill({status:401,json:{error:'recent-login-required'}});
   if(p==='/admin/login.js')return route.fulfill({contentType:'text/javascript',body:'export const adminConfig={enabled:true}; export async function configureGoogleLogin(){}'});
   const name=p==='/admin/'?'index.html':p.split('/').at(-1);
   if(!['index.html','portal.js','portal.css'].includes(name))return route.fulfill({status:404});
   return route.fulfill({contentType:name.endsWith('.js')?'text/javascript':name.endsWith('.css')?'text/css':'text/html',body:readFileSync(path.join(root,name))});
  });
  await page.goto('http://admin.test/admin/');
  await page.getByRole('button',{name:'Mail Center'}).click();
  await page.getByRole('button',{name:'Preview'}).click();
  await page.locator('input[name=title]').fill('Disposable test');
  await page.locator('input[name=subject]').fill('Disposable test');
  await page.locator('textarea[name=body]').fill('Test message');
  await page.locator('select[name=audience]').selectOption('account');
  await page.locator('input[name=accountId]').fill('lsid_00000000-0000-4000-8000-000000000000');
  await page.locator('input[name=expiresAt]').fill('2099-01-01T12:00');
  await page.getByRole('button',{name:'Preview'}).click();
  await page.getByText('Preview ready.').waitFor();
  await page.getByRole('button',{name:'Save draft'}).click();
  await page.getByText('Draft saved.').waitFor();
  if(!saved)throw Error('Draft request missing');
  await page.getByRole('button',{name:'publish',exact:true}).click();
  await page.getByText('Sign out and sign in again with SMS verification, then retry.').waitFor();
  failPreview=true;await page.getByRole('button',{name:'Preview'}).click();
  await page.getByText('Your administrator session expired. Sign in again.').waitFor();
  console.log('Mail action feedback passed');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
