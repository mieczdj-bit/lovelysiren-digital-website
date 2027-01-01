import {createRequire} from 'node:module';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {join,resolve,relative,isAbsolute,sep} from 'node:path';
import {build} from 'esbuild';
import {createHash} from 'node:crypto';
const dir=process.env.GOOGLE_LAUNCH_PRIVATE_DIR;
const rel=dir?relative(resolve('.'),resolve(dir)):'';
if(!dir||!rel||(!rel.startsWith('..'+sep)&&rel!=='..'&&!isAbsolute(rel)))throw Error('External private candidate directory required');
mkdirSync(dir,{recursive:true});
const require=createRequire(import.meta.url),cli=require(join(process.env.APPDATA,'npm/node_modules/firebase-tools/lib/auth'));
const token=await cli.getAccessToken(cli.selectAccount('lovelysirendigital@gmail.com').tokens.refresh_token,[]);
const headers={Authorization:'Bearer '+token.access_token,'x-goog-user-project':'lovelysirendigital-4efeb'};
async function get(path){const r=await fetch('https://firebasehosting.googleapis.com/v1beta1/'+path,{headers});if(!r.ok)throw Error('Hosting inventory HTTP '+r.status);return r.json();}
const site='sites/lovelysiren-account',version=(await get(site+'/releases?pageSize=1')).releases[0].version.name;
const baseline=await get(version);let files=[],page='';
do{const r=await get(version+'/files?pageSize=1000'+(page?'&pageToken='+encodeURIComponent(page):''));files.push(...r.files||[]);page=r.nextPageToken||'';}while(page);
writeFileSync(join(dir,'hosting-baseline.json'),JSON.stringify({version,config:baseline.config,files},null,2));
const config=JSON.parse(readFileSync(join(dir,'firebase-public.json'),'utf8'));
const allowed=['apiKey','authDomain','projectId','appId','messagingSenderId','storageBucket'];
if(config.projectId!=='lovelysirendigital-4efeb'||config.authDomain!=='lovelysirendigital-4efeb.firebaseapp.com'||!config.apiKey||!config.appId||Object.keys(config).some(k=>!allowed.includes(k)))throw Error('Approved Firebase browser config required');
const out=join(dir,'candidate');mkdirSync(join(out,'account'),{recursive:true});
const result=await build({entryPoints:['launch/google-auth-adapter.js'],bundle:true,write:false,format:'esm',platform:'browser',define:{__GOOGLE_FIREBASE_CONFIG__:JSON.stringify(config)}});
writeFileSync(join(out,'account/google-auth-adapter.js'),result.outputFiles[0].contents);
for(const [source,dest] of [['launch/google-page.js','account/google-page.js'],['launch/google-login.css','account/google-login.css']])writeFileSync(join(out,dest),readFileSync(source));
const html=readFileSync('launch/google-account.html');
const bridge=Buffer.from('<!doctype html><meta charset="utf-8"><meta name="robots" content="noindex,nofollow"><title>LovelySiren Digital</title>');
const inactive=Buffer.from('/* Historical membership interface retained in Git. Google sign-in is served at /account/. */');
const targets=new Set(['/account/index.html','/account/sign-in.html']);
for(const f of files){
 if(/^\/account\/[^/]+\.html$/.test(f.path))targets.add(f.path);
 if(/^\/account\/[^/]+\.js$/.test(f.path)&&!['/account/google-page.js','/account/google-auth-adapter.js'].includes(f.path))targets.add(f.path);
}
for(const path of targets)writeFileSync(join(out,path.slice(1)),path.endsWith('.js')?inactive:path==='/account/session-bridge.html'?bridge:html);
const entries=[...targets,'/account/google-page.js','/account/google-auth-adapter.js','/account/google-login.css'];
const hash=b=>createHash('sha256').update(b).digest('hex');
const changes=Object.fromEntries(entries.map(path=>[path,hash(readFileSync(join(out,path.slice(1))))]));
writeFileSync(join(dir,'candidate-manifest.json'),JSON.stringify({version,paths:changes,configChange:false,backendChange:false,retainedRecords:true},null,2));
console.log(JSON.stringify({baseline:version,staticPaths:entries.length,legacyAccountPages:[...targets].filter(p=>p.endsWith('.html')).length}));
