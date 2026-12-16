const http=require('http'),fs=require('fs'),path=require('path');
const root=path.resolve(__dirname,'../work/company-022/public');
const allowed={'/':'index.html','/index.html':'index.html','/test.css':'test.css','/test.js':'test.js','/company-022-config.json':'company-022-config.json'};
const types={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.json':'application/json'};
if(!fs.existsSync(root))throw Error('Run build-company-022.cjs first');
http.createServer((req,res)=>{
 const file=allowed[new URL(req.url,'http://127.0.0.1').pathname];
 if(req.method!=='GET'||!file){res.writeHead(404).end();return;}
 res.writeHead(200,{'Content-Type':types[path.extname(file)],'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex, nofollow'});
 fs.createReadStream(path.join(root,file)).pipe(res);
}).listen(18766,'127.0.0.1',()=>console.log('Private loopback preview http://127.0.0.1:18766/'));
