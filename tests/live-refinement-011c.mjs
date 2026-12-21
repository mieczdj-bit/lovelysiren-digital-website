import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
const base='https://account.lovelysirendigital.com';
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
 const page=await browser.newPage({viewport:{width:390,height:844}}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto(base+'/account/settings.html',{waitUntil:'domcontentloaded'});
 await page.locator('#settings-gate').getByText('Sign in to manage your account.').waitFor();
 assert.equal(await page.locator('.account-card').isVisible(),false);
 assert.match(await page.locator('#upgrade').textContent(),/There is no payment for this upgrade/);
 assert.equal(await page.locator('#upgrade a').count(),2);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 await page.goto(base+'/account/',{waitUntil:'domcontentloaded'});
 await page.getByText('Sign in to view your account.').waitFor();
 await page.goto('https://lovelysirendigital.com/',{waitUntil:'domcontentloaded'});
 await page.frameLocator('iframe[title="Account session"]').locator('body').waitFor({state:'attached'});
 for(const [prefix,count] of [['cartoon',16],['road',10]])for(let i=1;i<=count;i++){
  const r=await fetch(base+'/account/ecosystem-art/'+prefix+'-'+i+'.webp',{method:'HEAD'});
  assert.equal(r.status,200);assert.match(r.headers.get('content-type')||'',/image\/webp/);
 }
 const denied=await fetch(base+'/api/company/customer.ecosystem-read.v1',{method:'POST',
  headers:{'Content-Type':'application/json',Origin:base},body:JSON.stringify({section:'summary'})});
 assert.ok([401,403].includes(denied.status));
 assert.deepEqual(errors,[]);
 console.log('PASS: live signed-out mobile, settings, all approved artwork and unauthenticated denial.');
}finally{await browser.close();}
