const {chromium}=require('playwright');const {spawn}=require('child_process');const path=require('path');
(async()=>{const server=spawn(process.execPath,['scripts/preview-company-022.cjs'],{stdio:'ignore'});let browser;try{
 for(let i=0;i<30;i++){try{if((await fetch('http://127.0.0.1:18766/')).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
 browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
 const page=await browser.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:18766/');await page.getByText('Private staging configuration is not provisioned.').waitFor();
 if(await page.locator('button:enabled').count())throw Error('Unconfigured controls enabled');
 if(errors.length)throw Error(errors.join(','));
 console.log('PASS: loopback interface loads, unconfigured controls disabled, no browser errors');
 }finally{if(browser)await browser.close();server.kill();}})().catch(e=>{console.error(e);process.exitCode=1});
