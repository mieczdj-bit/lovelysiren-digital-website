import {chromium} from 'playwright';
import {resolve} from 'node:path';
import {mkdirSync} from 'node:fs';
import assert from 'node:assert/strict';
const browser=await chromium.launch({channel:'chrome',headless:true});
const out=resolve('artifacts/release-011b');mkdirSync(out,{recursive:true});
try{
 const page=await browser.newPage({viewport:{width:1365,height:900}});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 for(const url of ['https://account.lovelysirendigital.com/account/','https://account.lovelysirendigital.com/account/settings.html',
  'https://account.lovelysirendigital.com/account/sign-in.html','https://lovelysirendigital.com/','https://lovelysirendigital.com/support.html']){
  const response=await page.goto(url,{waitUntil:'domcontentloaded',timeout:45000});
  assert.equal(response.status(),200,url);
  await page.locator('.header-controls .account summary').waitFor();
  if(url.endsWith('/account/')){
   await page.getByText('Sign in to view your account.').waitFor();
   await page.screenshot({path:resolve(out,'live-signed-out.png'),fullPage:true});
  }
  if(url==='https://lovelysirendigital.com/'){
   await page.waitForFunction(()=>!!document.querySelector('iframe[title="Account session"]'));
   await page.frameLocator('iframe[title="Account session"]').locator('body').waitFor({state:'attached'});
   await page.screenshot({path:resolve(out,'live-public-signed-out.png'),fullPage:true});
  }
  console.log('PASS',url);
 }
 await page.setViewportSize({width:390,height:844});
 await page.goto('https://account.lovelysirendigital.com/account/',{waitUntil:'domcontentloaded'});
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 assert.deepEqual(errors,[]);
 console.log('PASS live signed-out desktop/mobile; no page errors.');
}finally{await browser.close();}
