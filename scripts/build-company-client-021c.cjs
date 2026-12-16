const path=require('path'),fs=require('fs'),esbuild=require('esbuild');
if(process.versions.node.split('.')[0]!=='22')throw Error('Node 22 required');
const root=path.resolve(__dirname,'..'),out=path.join(root,'work/company-021c/client');fs.mkdirSync(out,{recursive:true});
esbuild.buildSync({entryPoints:[path.join(root,'staging/company-021c-client.js')],outfile:path.join(out,'company-client.js'),bundle:true,format:'esm',target:'es2022',legalComments:'eof'});
console.log('Built staging client in work/company-021c/client. No public files changed.');
