const assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
(async()=>{
 const {availableAvatars}=await import('../functions/src/avatar-gallery.js');
 const avatars=availableAvatars({rtaOpened:true});
 const html=`<!doctype html><html lang="en"><head><title>Avatar gallery test</title><link rel="stylesheet" href="/gallery.css"></head>
 <body><main><fieldset id="root" class="avatar-gallery" hidden><legend>Choose your avatar</legend><div id="grid" class="avatar-gallery-grid"></div><p id="status" role="status"></p></fieldset></main>
 <script type="module">import {renderAvatarGallery} from '/gallery.js';renderAvatarGallery({root:document.querySelector('#root'),grid:document.querySelector('#grid'),status:document.querySelector('#status'),avatars:${JSON.stringify(avatars)},selected:'cartoon-1',save:async id=>{if(id==='cartoon-4')throw Error();window.saved=id;}});</script></body></html>`;
 const server=http.createServer((req,res)=>{
  const url=new URL(req.url,'http://localhost').pathname;let file,type;
  if(url==='/account/settings.html'){res.setHeader('Content-Type','text/html');return res.end(html);}
  if(url==='/gallery.js'){file='staging/customer-009c/avatar-gallery.js';type='text/javascript';}
  else if(url==='/gallery.css'){file='staging/customer-009c/avatar-gallery.css';type='text/css';}
  else if(/^\/assets\/avatars\/(portrait|badge)-[1-9][0-9]*\.webp$/.test(url)){file=url.slice(1);type='image/webp';}
  if(!file||!fs.existsSync(path.resolve(file))){res.writeHead(404).end();return;}
  res.setHeader('Content-Type',type);fs.createReadStream(path.resolve(file)).pipe(res);
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;
 try{
  browser=await chromium.launch({headless:true,...(process.env.BROWSER_EXECUTABLE?{executablePath:process.env.BROWSER_EXECUTABLE}:{})});
  const page=await browser.newPage(),base=`http://127.0.0.1:${server.address().port}`;
  for(const width of [320,768,1280]){
   await page.setViewportSize({width,height:900});await page.goto(base+'/account/settings.html');
   await page.getByRole('button',{name:'Cartoon portrait 1',exact:true}).waitFor();
   assert.equal(await page.getByRole('button').count(),26);
   await page.waitForFunction(()=>[...document.images].every(i=>i.complete&&i.naturalWidth>0));
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  }
  const second=page.getByRole('button',{name:'Cartoon portrait 2',exact:true});await second.focus();await page.keyboard.press('Enter');
  await page.waitForFunction(()=>document.querySelector('#status').textContent==='Avatar saved.');
  assert.equal(await second.getAttribute('aria-pressed'),'true');assert.equal(await page.evaluate(()=>window.saved),'cartoon-2');
  await page.getByRole('button',{name:'Cartoon portrait 4',exact:true}).click();
  await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('Could not save'));
  assert.equal(await second.getAttribute('aria-pressed'),'true');
  console.log('Avatar gallery browser tests passed at 320, 768 and 1280 px.');
 }finally{if(browser)await browser.close();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
