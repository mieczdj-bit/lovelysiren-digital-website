const fs=require('fs'),path=require('path'),{spawnSync}=require('child_process');
if(process.versions.node.split('.')[0]!=='22')throw Error('Node 22 required');
const root=path.resolve(__dirname,'..'),out=path.join(root,'work/portal-023');fs.mkdirSync(out,{recursive:true});
fs.copyFileSync(path.join(root,'firebase/company-firestore.rules'),path.join(out,'firestore.rules'));
fs.writeFileSync(path.join(out,'firebase.json'),JSON.stringify({firestore:{rules:'firestore.rules'},emulators:{firestore:{host:'127.0.0.1',port:18080},ui:{enabled:false},singleProjectMode:true}}));
const cli=require.resolve('firebase-tools/lib/bin/firebase.js');
const cmd=process.argv.includes('--026a')?'tests/ecosystem-026a.emulator.mjs':process.argv.includes('--ecosystem')?'tests/ecosystem-025.emulator.mjs':process.argv.includes('--preview')?'scripts/customer-portal-local.mjs':process.argv.includes('--deletion')?'tests/deletion-024.emulator.mjs':'tests/portal-023.emulator.mjs';
const r=spawnSync(process.execPath,[cli,'emulators:exec','--only','firestore','--project','demo-lovelysiren-company','--config',path.join(out,'firebase.json'),'"'+process.execPath+'" "'+path.join(root,cmd)+'"'],{cwd:root,stdio:'inherit',env:{...process.env,FUNCTIONS_EMULATOR:'true',GCLOUD_PROJECT:'demo-lovelysiren-company'}});
if(r.error||r.status!==0)process.exitCode=1;
