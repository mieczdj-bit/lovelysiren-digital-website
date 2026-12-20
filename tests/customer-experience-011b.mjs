import {build} from 'esbuild';
import {chromium} from 'playwright';
import {createServer} from 'node:http';
import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
const src=resolve('staging/customer-experience-011b'),out=resolve('work/customer-experience-011b-test');
mkdirSync(out,{recursive:true});
for(const entry of ['dashboard','public-nav']){
 await build({entryPoints:[resolve(src,entry+'.js')],bundle:true,format:'iife',platform:'browser',outfile:resolve(out,entry+'.js'),
  plugins:[{name:'test-auth',setup(b){b.onResolve({filter:/^\.\/auth\.js$/},()=>({path:resolve(src,'fixture-auth.js')}));}}]});
}
const overlay=resolve('work/customer-experience-011b-overlay/account');
const types={'.js':'text/javascript','.css':'text/css','.html':'text/html','.webp':'image/webp','.png':'image/png','.ico':'image/x-icon','.svg':'image/svg+xml'};
const server=createServer((req,res)=>{
 const p=new URL(req.url,'http://localhost').pathname;
 const candidates=p==='/'?[resolve(overlay,'index.html')]:
  p==='/account/customer-dashboard.js'?[resolve(out,'dashboard.js')]:
  p==='/customer-navigation.js'?[resolve(out,'public-nav.js')]:
  p==='/account/'?[resolve(overlay,'index.html')]:
  p==='/account/experience.css'?[resolve(src,'experience.css')]:
  p.startsWith('/account/ecosystem-art/')?[resolve('staging/customer-portal/art',p.split('/').at(-1))]:
  [resolve('.'+p),resolve('../lsd-011a-public','.'+p),resolve(overlay,p.replace(/^\/account\//,''))];
 const file=candidates.find(f=>existsSync(f)&&!f.endsWith('\\'));
 if(!file){res.writeHead(404);res.end();return;}
 res.setHeader('Content-Type',types[extname(file)]||'application/octet-stream');res.end(readFileSync(file));
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({channel:'chrome',headless:true});
const shots=resolve('artifacts/release-011b');mkdirSync(shots,{recursive:true});
try{
 const context=await browser.newContext({viewport:{width:1365,height:900}});
 const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('https://account.lovelysirendigital.com/account/ecosystem-art/**',async route=>{
  const file=resolve('staging/customer-portal/art',new URL(route.request().url()).pathname.split('/').at(-1));
  if(existsSync(file))await route.fulfill({path:file,contentType:'image/webp'});else await route.abort();
 });
 // Serve the production HTML with a test-only bundle in place of the Firebase bundle.
 await page.route('**/account/customer-dashboard.js',route=>route.fulfill({path:resolve(out,'dashboard.js'),contentType:'text/javascript'}));
 await page.goto(base+'/account/');
 await page.getByRole('heading',{name:'HarborFinch'}).waitFor();
 await page.getByText('12 Pearls').waitFor();
 assert.equal(await page.getByText(/lsid_|Player_[a-f0-9]{8}|Siren_[a-f0-9]{32}/).count(),0);
 await page.screenshot({path:resolve(shots,'desktop-fixture.png'),fullPage:true});
 await page.getByRole('link',{name:'View Achievements'}).click();
 await page.getByText('No earned achievements yet.').waitFor();
 await page.evaluate(()=>window.__switchAccount('B'));
 await page.getByRole('heading',{name:'Achievements',exact:true}).waitFor();
 assert.equal(await page.getByText('HarborFinch').count(),0);
 await page.evaluate(()=>window.__switchAccount(null));
 await page.getByText('Sign in to view your account.').waitFor();
 await page.getByRole('link',{name:'Sign In',exact:true}).waitFor();
 await page.evaluate(()=>{window.__fixtureDelay=true;window.__switchAccount('A');window.__switchAccount('B');});
 await page.waitForTimeout(500);
 assert.equal(await page.getByText('HarborFinch').count(),0);
 await page.goto(base+'/account/?view=statistics');
 await page.getByText('No game statistics yet.').waitFor();
 await page.setViewportSize({width:390,height:844});
 await page.goto(base+'/account/');
 await page.getByRole('heading',{name:'HarborFinch'}).waitFor();
 await page.screenshot({path:resolve(shots,'mobile-fixture.png'),fullPage:true});
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 const publicPage=await context.newPage();
 await publicPage.route('https://lovelysirendigital.com/**',async route=>{
  const path=new URL(route.request().url()).pathname;
  const file=path==='/'?resolve('../lsd-011a-public/index.html'):
   path==='/customer-navigation.js'?resolve('../lsd-011a-public/customer-navigation.js'):
   path==='/customer-navigation.css'?resolve(src,'experience.css'):
   path==='/styles.css'?resolve('../lsd-011a-public/styles.css'):null;
  if(file)await route.fulfill({path:file,contentType:types[extname(file)]});else await route.abort();
 });
 await publicPage.route('https://account.lovelysirendigital.com/**',async route=>{
  const path=new URL(route.request().url()).pathname;
  if(path==='/account/session-bridge.html')await route.fulfill({contentType:'text/html',body:
   '<script>let active=true;addEventListener("message",e=>{if(e.origin!=="https://lovelysirendigital.com")return;'+
   'if(e.data.type==="signout")active=false;parent.postMessage({channel:"lsd-account-v1",nonce:e.data.nonce,type:"state",signedIn:active,name:active?"HarborFinch":"",avatarId:"cartoon-2"},"https://lovelysirendigital.com")})</script>'});
  else if(path.endsWith('/cartoon-2.webp'))await route.fulfill({path:resolve('staging/customer-portal/art/cartoon-2.webp'),contentType:'image/webp'});
  else await route.abort();
 });
 await publicPage.goto('https://lovelysirendigital.com/');
 await publicPage.locator('.account summary').getByText('HarborFinch').waitFor();
 await publicPage.locator('.account summary').click();
 await publicPage.getByRole('button',{name:'Sign Out'}).click();
 await publicPage.locator('.account summary').getByText('Sign In').waitFor();
 await publicPage.evaluate(()=>dispatchEvent(new MessageEvent('message',{origin:'https://evil.example',
  data:{channel:'lsd-account-v1',type:'state',signedIn:true,name:'Intruder'}})));
 assert.equal(await publicPage.getByText('Intruder').count(),0);
 assert.deepEqual(errors,[]);
 console.log('PASS: dashboard, empty states, account switching, signed-out state, mobile overflow; fixture screenshots saved.');
}finally{await browser.close();server.close();}
