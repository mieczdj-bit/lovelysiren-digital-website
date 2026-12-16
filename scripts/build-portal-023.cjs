const fs=require('fs'),path=require('path'),esbuild=require('esbuild');
if(process.versions.node.split('.')[0]!=='22')throw Error('Node 22 required');
const root=path.resolve(__dirname,'..'),configPath=process.env.COMPANY_022_PUBLIC_CONFIG;
if(!configPath)throw Error('Provide an approved external public Firebase configuration');
const cfg=JSON.parse(fs.readFileSync(configPath,'utf8')),url=new URL(cfg.endpoint);
if(cfg.firebase?.projectId!=='lovelysirendigital-4efeb'||!cfg.firebase.apiKey||!cfg.firebase.appId||url.protocol!=='https:'||!(/\.(run\.app|cloudfunctions\.net)$/.test(url.hostname)))throw Error('Invalid company configuration');
const out=path.join(root,'work/portal-023-controlled');fs.mkdirSync(out,{recursive:true});
fs.cpSync(path.join(root,'staging/customer-portal/art'),path.join(out,'art'),{recursive:true});
// The public share page is staged with the same approved endpoint configuration.
let publicEndpoint='';
if(cfg.publicReadEndpoint){const u=new URL(cfg.publicReadEndpoint);if(u.protocol!=='https:'||!(/\.(run\.app|cloudfunctions\.net)$/.test(u.hostname))||u.username||u.password||u.search||u.hash)throw Error('Invalid public read endpoint');publicEndpoint=u.href.replace(/\/$/,'');}
const shareHtml=fs.readFileSync(path.join(root,'achievement.html'),'utf8').replace('name="achievement-share-endpoint" content=""','name="achievement-share-endpoint" content="'+publicEndpoint+'"');
fs.writeFileSync(path.join(out,'achievement.html'),shareHtml.replace('staging/customer-portal/portal.css','portal.css').replace('content="staging/customer-portal/art/"','content="art/"').replace('staging/customer-portal/art/','art/'));
fs.copyFileSync(path.join(root,'achievement-share-page.js'),path.join(out,'achievement-share-page.js'));
for(const f of ['index.html','portal.css'])fs.copyFileSync(path.join(root,'staging/customer-portal',f),path.join(out,f));
esbuild.buildSync({stdin:{contents:"import {createCompanyClient} from './staging/company-021c-client.js';export const companyClient=createCompanyClient("+JSON.stringify(cfg)+");",resolveDir:root},bundle:true,format:'esm',outfile:path.join(out,'client.js'),target:'es2022'});
esbuild.buildSync({entryPoints:[path.join(root,'staging/customer-portal/portal.js')],bundle:true,format:'esm',external:['./client.js'],outfile:path.join(out,'portal.js'),target:'es2022'});
console.log('Controlled build created in work/portal-023-controlled; no deployment.');
