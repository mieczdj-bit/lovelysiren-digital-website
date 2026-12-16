const {chromium}=require('playwright'),http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const root=process.cwd();
const types={'.html':'text/html','.css':'text/css','.js':'text/javascript','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.ico':'image/x-icon'};
const server=http.createServer((req,res)=>{
 const p=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));
 if(!p.startsWith(root+path.sep)){res.writeHead(403).end();return;}
 fs.readFile(p,(e,b)=>{if(e){res.writeHead(404).end();return;}res.setHeader('Content-Type',types[path.extname(p)]||'application/octet-stream');res.end(b);});
});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try{
  for(const width of [375,768,1440]){
   const page=await browser.newPage({viewport:{width,height:900}}),errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   for(const file of ['games/road-trip-arcade.html','drafts/road-trip-arcade-privacy-012a.html','drafts/account-data-deletion-001-review.html']){
    const response=await page.goto('http://127.0.0.1:'+server.address().port+'/'+file);
    if(!response.ok())throw Error(file+' unavailable');
    if(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1))throw Error(file+' overflow');
   }
   if(errors.length)throw Error(errors.join('; '));await page.close();console.log('PASS release layouts '+width);
  }
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
