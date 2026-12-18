const fs=require('node:fs'),path=require('node:path'),{spawnSync}=require('node:child_process');
if(process.versions.node.split('.')[0]!=='22')throw Error('Node 22 required');
const root=path.resolve(__dirname,'..'),out=path.join(root,'work/retention-004');
fs.mkdirSync(out,{recursive:true});
fs.copyFileSync(path.join(root,'firebase/company-firestore.rules'),path.join(out,'firestore.rules'));
fs.writeFileSync(path.join(out,'firebase.json'),JSON.stringify({firestore:{rules:'firestore.rules'},
 emulators:{firestore:{host:'127.0.0.1',port:18081,websocketPort:9151},hub:{host:'127.0.0.1',port:14411},logging:{host:'127.0.0.1',port:14511},ui:{enabled:false}}}));
const cli=require.resolve('firebase-tools/lib/bin/firebase.js');
const r=spawnSync(process.execPath,[cli,'emulators:exec','--only','firestore','--project','demo-lovelysiren-retention',
 '--config',path.join(out,'firebase.json'),'"'+process.execPath+'" "'+path.join(root,'tests/retention-004.emulator.mjs')+'"'],
 {cwd:root,stdio:'inherit',env:{...process.env,GCLOUD_PROJECT:'demo-lovelysiren-retention',FUNCTIONS_EMULATOR:'true'}});
if(r.error||r.status!==0)process.exitCode=1;
