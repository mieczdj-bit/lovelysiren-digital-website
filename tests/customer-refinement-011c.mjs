import {build} from 'esbuild';
import {chromium} from 'playwright';
import {createServer} from 'node:http';
import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
const src=resolve('staging/customer-refinement-011c'),out=resolve('work/customer-refinement-011c-test');
mkdirSync(out,{recursive:true});
for(const entry of ['dashboard']){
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
const shots=resolve('artifacts/release-011c');mkdirSync(shots,{recursive:true});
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
 await page.getByText('0 Pearls').waitFor();
 assert.equal(await page.getByText(/lsid_|Player_[a-f0-9]{8}|Siren_[a-f0-9]{32}/).count(),0);
 await page.screenshot({path:resolve(shots,'dashboard-fixture.png'),fullPage:true});
 await page.getByRole('link',{name:'View My Avatars'}).click();
 await page.getByRole('button',{name:'Cartoon portrait 16 Select avatar'}).waitFor();
 assert.equal(await page.locator('.lsd-avatar-tile').count(),16);
 await page.getByRole('button',{name:'Cartoon portrait 16 Select avatar'}).click();
 await page.getByRole('button',{name:'Cartoon portrait 16 Selected'}).waitFor();
 await page.screenshot({path:resolve(shots,'avatars-fixture.png'),fullPage:true});
 await page.getByRole('link',{name:'Achievements',exact:true}).click();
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
 assert.deepEqual(errors,[]);
 console.log('PASS: dashboard, empty states, account switching, signed-out state, mobile overflow; fixture screenshots saved.');
}finally{await browser.close();server.close();}
