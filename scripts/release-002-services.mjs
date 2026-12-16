import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {spawn} from 'node:child_process';
import path from 'node:path';
if(process.env.FIRESTORE_EMULATOR_HOST!=='127.0.0.1:18080'||process.env.FIREBASE_AUTH_EMULATOR_HOST!=='127.0.0.1:19099')throw Error('Local emulators required');
const children=['admin-local/server.mjs','scripts/customer-portal-local.mjs'].map(file=>spawn(process.execPath,[file],{stdio:'inherit',env:process.env}));
const allowed=new Set(['index.html','games/road-trip-arcade.html','games/road-trip-arcade-privacy.html','about.html','studio.html','company.html','support.html','privacy.html','terms.html','delete-account.html','drafts/road-trip-arcade-privacy-012a.html','drafts/account-data-deletion-001-review.html',
  ...['index','sign-in','create','verify-email','forgot-password','settings'].map(n=>'account/'+n+'.html'),
  'legal/website-terms/index.html','legal/website-terms/v1.0/index.html','legal/website-terms/v1.1/index.html','legal/archive/privacy-2026-10-05.html']);
const accountAssets=new Set(['account/account.css','account/config.js','account/nav.js','account/ui.js','account/service.js','account/validation.js','account/vendor/firebase-auth.js']);
const types={'.html':'text/html','.css':'text/css','.js':'text/javascript','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.ico':'image/x-icon','.json':'application/json','.webmanifest':'application/manifest+json'};
const root=process.cwd();
const server=http.createServer(async(req,res)=>{
 try{
  let name=decodeURIComponent(new URL(req.url,'http://127.0.0.1:18769').pathname).slice(1)||'index.html';
  if(req.method!=='GET'||(!allowed.has(name)&&!accountAssets.has(name)&&!(/^(assets\/[a-zA-Z0-9_./-]+|[a-zA-Z0-9_-]+\.(css|js|ico|png|webmanifest))$/.test(name)&&!name.split('/').includes('..')))){res.writeHead(404).end();return;}
  const file=path.resolve(root,name);if(!file.startsWith(root+path.sep))throw Error();
  const data=await readFile(file);res.writeHead(200,{'content-type':types[path.extname(file)]||'application/octet-stream','cache-control':'no-store','x-robots-tag':'noindex,nofollow'});res.end(data);
 }catch{res.writeHead(404).end();}
});
server.listen(18769,'127.0.0.1',()=>console.log('Public preview http://127.0.0.1:18769/'));
function stop(){server.close();for(const child of children)child.kill();}
for(const child of children)child.on('exit',code=>{stop();process.exit(code||1);});
process.on('SIGINT',()=>{stop();process.exit(0);});process.on('SIGTERM',()=>{stop();process.exit(0);});
