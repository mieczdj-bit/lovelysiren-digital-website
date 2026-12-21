const {spawnSync}=require('node:child_process');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
if(process.versions.node.split('.')[0]!=='22')throw Error('Node 22 required');
const suites=['tests/release-013.emulator.mjs','tests/ecosystem-026a.emulator.mjs','tests/company-completion-012.emulator.mjs'];
const env={...process.env,FUNCTIONS_EMULATOR:'true',GCLOUD_PROJECT:'demo-lovelysiren-company',GOOGLE_CLOUD_PROJECT:'demo-lovelysiren-company'};
const inherited=env.PATH||env.Path||'';for(const k of Object.keys(env))if(k.toUpperCase()==='PATH')delete env[k];
env.PATH=path.dirname(process.execPath)+path.delimiter+inherited;
for(const file of suites){
 const command='"'+process.execPath+'" '+file;
 const result=spawnSync(process.execPath,[require.resolve('firebase-tools/lib/bin/firebase.js'),'emulators:exec',
  '--project','demo-lovelysiren-company','--config','firebase.release-013.emulators.json','--only','auth,firestore',command],
  {cwd:root,env,stdio:'inherit'});
 if(result.error)throw result.error;
 if(result.status!==0){process.exitCode=result.status??1;break;}
}
