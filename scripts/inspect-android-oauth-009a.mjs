import {createRequire} from 'node:module';

// Read-only inventory. Never print API keys, OAuth secrets or access tokens.
const require=createRequire(new URL('../functions/package.json',import.meta.url));
const {GoogleAuth}=require('google-auth-library');
const client=await new GoogleAuth({scopes:[
 'https://www.googleapis.com/auth/cloud-platform',
 'https://www.googleapis.com/auth/identitytoolkit'
]}).getClient();
const token=(await client.getAccessToken()).token;
async function get(url,project){
 const r=await fetch(url,{headers:{Authorization:'Bearer '+token,'x-goog-user-project':project},
  signal:AbortSignal.timeout(25000)});
 if(!r.ok)throw Error('Read failed: '+project+' HTTP '+r.status);
 return r.json();
}
const packages=new Set(['com.lovelysirendigital.roadtriparcade','com.lovelysirenstudios.roadtriparcade']);
for(const project of ['lovelysirendigital-4efeb','road-trip-arcade']){
 const base='https://firebase.googleapis.com/v1beta1/projects/'+project;
 const apps=(await get(base+'/androidApps',project)).apps||[];
 const results=[];
 for(const app of apps.filter(a=>packages.has(a.packageName))){
  const sha=(await get('https://firebase.googleapis.com/v1beta1/'+app.name+'/sha',project)).certificates||[];
  const config=await get('https://firebase.googleapis.com/v1beta1/'+app.name+'/config',project);
  const json=JSON.parse(Buffer.from(config.configFileContents,'base64').toString());
  const oauth=(json.client||[]).filter(c=>c.client_info?.android_client_info?.package_name===app.packageName)
   .flatMap(c=>(c.oauth_client||[]).map(o=>({id:o.client_id,type:o.client_type,android:o.android_info})));
  results.push({appId:app.appId,packageName:app.packageName,
   sha:sha.map(x=>({type:x.certType,hash:x.shaHash})),oauth});
 }
 const google=await get('https://identitytoolkit.googleapis.com/v2/projects/'+project+'/defaultSupportedIdpConfigs/google.com',project);
 console.log(JSON.stringify({project,apps:results,google:{enabled:google.enabled,clientId:google.clientId}},null,2));
}