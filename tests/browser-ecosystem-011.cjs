const {chromium}=require('playwright');
const {build}=require('esbuild');
const http=require('node:http');
const assert=require('node:assert/strict');
(async()=>{
 const bundle=await build({stdin:{contents:`
  import {createDashboard} from './staging/customer-ecosystem-011/controller.js';
  let user='first',release;
  const call=async(route,body)=>{
   const captured=user;
   if(route==='customer.ecosystem-read.v1'&&body.section==='summary'){
    if(captured==='slow')await new Promise(r=>release=r);
    if(captured==='blocked'||captured==='profile-only')throw Error();
    return {balance:captured==='first'?12:34,ownedAvatars:[{id:'cartoon-1'}],selectedAvatarId:'cartoon-1',
      catalog:{avatars:[{id:'cartoon-1',artwork:'cartoon-1.webp'}]},products:[{id:'road-trip-arcade',serviceId:'rta',name:'Road Trip Arcade'}]};
   }
   if(route==='profile.read.v1'){
    if(captured==='profile-only')return {displayName:'Synthetic profile',selectedAvatarId:'cartoon-2',avatars:[{id:'cartoon-2',label:'Portrait 2'}]};
    throw Error('Unavailable');
   }
   if(body.section==='statistics')return {items:[],next:null};
   return body.after?{items:[{title:'Second',gameId:'bingo',productName:'Road Trip Arcade',points:5}],next:null}:
    {items:[{title:captured==='first'?'First':'Other',gameId:'bingo',productName:'Road Trip Arcade',points:10,artwork:'javascript:alert(1)',completedAt:1700000000000}],next:'cursor'};
  };
  const d=createDashboard(document.querySelector('main'),document.querySelector('#status'),call);
  window.switchUser=async name=>{user=name;d.clear();await d.load()};window.release=()=>release?.();void d.load();
 `,resolveDir:process.cwd()},bundle:true,write:false,format:'iife'});
 const server=http.createServer((req,res)=>{if(req.url==='/bundle.js'){res.setHeader('Content-Type','text/javascript');res.end(bundle.outputFiles[0].contents);}else{res.setHeader('Content-Type','text/html');res.end('<p id="status"></p><main></main><script src="/bundle.js"></script>');}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try{
  const page=await browser.newPage({viewport:{width:390,height:850}});
  await page.goto('http://127.0.0.1:'+server.address().port);
  await page.getByText('12 Pearls').waitFor();await page.getByText('Second',{exact:true}).waitFor();
  assert.equal(await page.getByText('Currently selected').count(),1);
  assert.equal(await page.locator('img[src^="javascript:"]').count(),0);
  await page.evaluate(()=>{void window.switchUser('slow')});
  await page.evaluate(()=>window.switchUser('second'));await page.getByText('34 Pearls').waitFor();
  await page.evaluate(()=>window.release());await page.waitForTimeout(100);
  assert.equal(await page.getByText('12 Pearls').count(),0);
  await page.evaluate(()=>window.switchUser('profile-only'));await page.getByText('Synthetic profile').waitFor();
  await page.getByText('Currently selected').waitFor();await page.getByText(/Ecosystem records are unavailable/).waitFor();
  await page.evaluate(()=>window.switchUser('blocked'));await page.getByText(/unavailable right now/).waitFor();
  assert.equal(await page.getByText('34 Pearls').count(),0);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  console.log('PASS dashboard pagination, account switching, blocked service and mobile layout');
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
