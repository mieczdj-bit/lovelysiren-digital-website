const fs=require('fs'),path=require('path'),esbuild=require('esbuild');
if(process.versions.node.split('.')[0]!=='22')throw Error('Node 22 required');
const root=path.resolve(__dirname,'..'),out=path.join(root,'work/company-022/public');
fs.mkdirSync(out,{recursive:true});
const configPath=process.env.COMPANY_022_PUBLIC_CONFIG;
const config=JSON.parse(fs.readFileSync(configPath||path.join(root,'staging/company-022-config.example.json'),'utf8'));
if(configPath){
 const url=new URL(config.endpoint);
 if(config.firebase?.projectId!=='lovelysirendigital-4efeb'||!config.firebase.apiKey||!config.firebase.appId||url.protocol!=='https:'||!url.hostname.endsWith('.run.app')&&!url.hostname.endsWith('.cloudfunctions.net'))throw Error('Explicit company public configuration required');
}
fs.copyFileSync(path.join(root,'staging/company-022.html'),path.join(out,'index.html'));
fs.copyFileSync(path.join(root,'staging/company-022.css'),path.join(out,'test.css'));
fs.writeFileSync(path.join(out,'company-022-config.json'),JSON.stringify(config));
esbuild.buildSync({entryPoints:[path.join(root,'staging/company-022.js')],outfile:path.join(out,'test.js'),bundle:true,format:'esm',target:'es2022',legalComments:'eof'});
console.log('Built isolated local test interface at work/company-022/public. No hosting deployment.');
