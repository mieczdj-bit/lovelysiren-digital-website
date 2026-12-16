const {chromium}=require('playwright'),fs=require('fs');
(async()=>{const b=await chromium.launch({channel:'chrome',headless:true});
try{for(const width of [390,768,1440]){
 const p=await b.newPage({viewport:{width,height:900}}),errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.route('http://history.test/**',async route=>{
  const path=new URL(route.request().url()).pathname;
  if(path==='/version-history.js')return route.fulfill({contentType:'text/javascript',body:fs.readFileSync('version-history.js')});
  if(path==='/version-history.css')return route.fulfill({contentType:'text/css',body:fs.readFileSync('version-history.css')});
  return route.fulfill({contentType:'text/html',body:'<section class="version-history" id="history"></section><script type="module">import {renderVersionHistory} from "/version-history.js";const items=Array.from({length:50},(_,i)=>({id:String(i),status:"published",version:"1."+i,date:"2026-12-"+String(1+i%28).padStart(2,"0"),platform:"android",title:"Test release"}));renderVersionHistory(document.querySelector("#history"),items,{next:{id:"next"},loadPage:async()=>({items:[{id:"older",status:"published",version:"0.1",date:"2025-01-01",platform:"android"}],next:null})});</script><link rel="stylesheet" href="/version-history.css">'});
 });
 await p.goto('http://history.test/');await p.getByText('Version History').waitFor();
 if(await p.locator('#history details').count()!==51)throw Error('History count');
 const h=await p.locator('.version-history-list').evaluate(e=>({height:e.clientHeight,scroll:e.scrollHeight}));if(h.height>350||h.scroll<=h.height)throw Error('Scroll bounds');
 await p.getByRole('button',{name:'Load older releases'}).click();if(await p.locator('#history details').count()!==52)throw Error('Pagination');
 if(errors.length)throw Error(errors.join(','));await p.close();console.log('PASS history '+width);
}}finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
