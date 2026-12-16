const fs=require('fs'),path=require('path'),{spawnSync}=require('child_process');
if(process.versions.node.split('.')[0]!=='22')throw Error('Node 22 required');
const root=path.resolve(__dirname,'..'),out=path.join(root,'work/company-021c');
fs.mkdirSync(out,{recursive:true});
fs.copyFileSync(path.join(root,'firebase/company-firestore.rules'),path.join(out,'firestore.rules'));
fs.writeFileSync(path.join(out,'emulator.json'),JSON.stringify({firestore:{rules:'firestore.rules'},emulators:{firestore:{host:'127.0.0.1',port:18080},ui:{enabled:false},singleProjectMode:true}}));
const cli=require.resolve('firebase-tools/lib/bin/firebase.js');
const result=spawnSync(process.execPath,[cli,'emulators:exec','--only','firestore','--project','demo-lovelysiren-company','--config',path.join(out,'emulator.json'),'"'+process.execPath+'" "'+path.join(root,'tests/company-021c.emulator.mjs')+'"'],{cwd:root,stdio:'inherit',env:{...process.env,GCLOUD_PROJECT:'demo-lovelysiren-company'},timeout:180000,shell:false});
if(result.error||result.status!==0)process.exitCode=1;
