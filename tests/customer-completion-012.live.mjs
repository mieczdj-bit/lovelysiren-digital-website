import assert from 'node:assert/strict';
import {chromium} from 'playwright';
// Read-only signed-out smoke test. No credentials or reset emails are submitted.
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
 const page=await browser.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 for(const url of ['https://lovelysirendigital.com/','https://account.lovelysirendigital.com/account/sign-in.html',
  'https://account.lovelysirendigital.com/account/forgot-password.html']){
  const response=await page.goto(url,{waitUntil:'domcontentloaded'});assert.equal(response.status(),200);
  await page.waitForTimeout(1500);
 }
 assert.ok(await page.locator('input[type=email]').count());
 assert.deepEqual(errors,[]);
 const js=await (await page.request.get('https://account.lovelysirendigital.com/account/controlled.js')).text();
 assert.ok(js.includes('url:"https://account.lovelysirendigital.com/account/sign-in.html",handleCodeInApp:false'));
 console.log('PASS: live signed-out pages and recovery return URL; no email sent');
}finally{await browser.close();}
