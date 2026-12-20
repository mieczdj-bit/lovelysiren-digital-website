const assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
const root=process.cwd(),live=process.argv.includes('--live');
const pages=['/','/about.html','/studio.html','/company.html','/support.html','/privacy.html','/terms.html','/delete-account.html','/games/road-trip-arcade.html','/games/road-trip-arcade-privacy.html'];
const allowed=new Set([...pages,'/index.html','/site.js','/rta.js','/version-history.js','/styles.css','/legal.css','/rta.css','/version-history.css','/favicon.ico','/apple-touch-icon.png','/site.webmanifest']);
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml','.jpg':'image/jpeg','.ico':'image/x-icon','.woff2':'font/woff2'};
const server=http.createServer((req,res)=>{
 const p=new URL(req.url,'http://localhost').pathname;
 if(!allowed.has(p)&&!/^\/assets\/[a-zA-Z0-9_./-]+$/.test(p)){res.writeHead(404).end();return;}
 const f=path.resolve(root,'.'+(p==='/'?'/index.html':p));
 if(!f.startsWith(root+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile()){res.writeHead(404).end();return;}
 res.setHeader('Content-Type',types[path.extname(f)]||'application/octet-stream');fs.createReadStream(f).pipe(res);
});
(async()=>{
 let browser;
 try{
  if(!live)await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const base=live?'https://lovelysirendigital.com':'http://127.0.0.1:'+server.address().port;
  browser=await chromium.launch({headless:true,...(process.env.BROWSER_EXECUTABLE?{executablePath:process.env.BROWSER_EXECUTABLE}:{})});
  const page=await browser.newPage(),links=new Set();
  for(const width of [320,768,1280]){
   await page.setViewportSize({width,height:900});
   for(const route of pages){
    const response=await page.goto(base+route,{waitUntil:'domcontentloaded',timeout:30000});
    assert.ok(response&&response.status()===200,route+' HTTP '+response?.status());
    const overflow=await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth?null:[...document.querySelectorAll('body *')].filter(e=>e.getBoundingClientRect().right>innerWidth+1).slice(0,6).map(e=>[e.tagName,e.className,e.textContent.slice(0,45)]));
    assert.equal(overflow,null,route+' overflow at '+width);
    if(width===320){
     const menu=page.locator('#mobile-button');
     if(await menu.isVisible()){
      await menu.click();assert.equal(await menu.getAttribute('aria-expanded'),'true');
      await menu.click();assert.equal(await menu.getAttribute('aria-expanded'),'false');
     }
     for(const href of await page.locator('header a[href], footer a[href]').evaluateAll(a=>a.map(x=>x.href))){
      const u=new URL(href);if(u.origin===base){u.hash='';links.add(u.href);}
     }
    }
    if(!live&&route==='/'){
     assert.ok(await page.locator('a[href="https://lovelysiren-account.web.app/account/sign-in.html"]').count());
     assert.ok(await page.locator('a[href="https://lovelysiren-account.web.app/account/"]').count());
    }
   }
  }
  const broken=[];
  for(const url of links){const r=await page.request.get(url);if(!r.ok())broken.push([url,r.status()]);}
  assert.deepEqual(broken,[],'Broken navigation links');
  console.log((live?'Live public pages':'Local public pages')+': '+pages.length+' routes and '+links.size+' navigation links passed at 320, 768 and 1280 px.');
 }finally{if(browser)await browser.close();if(server.listening)await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
