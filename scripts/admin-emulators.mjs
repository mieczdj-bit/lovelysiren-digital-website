import {spawn} from 'node:child_process';
import {mkdir,writeFile,copyFile} from 'node:fs/promises';
await mkdir('work/admin-001',{recursive:true});
await copyFile('firebase/company-firestore.rules','work/admin-001/firestore.rules');
await writeFile('work/admin-001/firebase.json',JSON.stringify({firestore:{rules:'firestore.rules',indexes:'firestore.indexes.json'},emulators:{auth:{host:'127.0.0.1',port:19099},firestore:{host:'127.0.0.1',port:18080},ui:{enabled:false},singleProjectMode:true}}));
await copyFile('firebase/admin-firestore.indexes.json','work/admin-001/firestore.indexes.json');
const child=spawn(process.execPath,['node_modules/firebase-tools/lib/bin/firebase.js','emulators:exec','--only','auth,firestore','--project','demo-lovelysiren-admin','--config','work/admin-001/firebase.json',process.argv.includes('--test')?'node tests/admin-001.emulator.mjs && node tests/admin-consolidation.emulator.mjs':'node admin-local/server.mjs'],{stdio:'inherit',env:{...process.env,PATH:process.execPath.replace(/[^\\/]+$/,'')+';'+process.env.PATH}});
child.on('exit',code=>process.exit(code||0));
