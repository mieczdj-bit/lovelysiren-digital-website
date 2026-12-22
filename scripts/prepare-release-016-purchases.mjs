// Change only the disabled catalog control, with exact before/after checks.
import {createRequire} from 'node:module';
import {isDeepStrictEqual as equal} from 'node:util';
const require=createRequire(new URL('../functions/package.json',import.meta.url));
const cli=require(process.env.APPDATA+'/npm/node_modules/firebase-tools/lib/auth');
const mode=process.argv[2];
if(!['--review','--verify','--apply','--rollback'].includes(mode))throw Error('Explicit action required');
const account=cli.selectAccount('lovelysirendigital@gmail.com');
if(!account)throw Error('Company CLI account unavailable');
const token=await cli.getAccessToken(account.tokens.refresh_token,[]);
const project='lovelysirendigital-4efeb',doc='projects/'+project+'/databases/(default)/documents/accountControls/purchaseLinks';
const headers={Authorization:'Bearer '+token.access_token,'x-goog-user-project':project,'Content-Type':'application/json'};
const decode=v=>v.mapValue?Object.fromEntries(Object.entries(v.mapValue.fields||{}).map(([k,x])=>[k,decode(x)])):v.arrayValue?(v.arrayValue.values||[]).map(decode):v.booleanValue??v.stringValue;
const encode=v=>Array.isArray(v)?{arrayValue:{values:v.map(encode)}}:typeof v==='object'?{mapValue:{fields:Object.fromEntries(Object.entries(v).map(([k,x])=>[k,encode(x)]))}}:typeof v==='boolean'?{booleanValue:v}:{stringValue:v};
const before={enabled:false,mode:'production-approved',products:{rta:['rta.base-content','rta.theme-holiday']},
 skuMappings:{road_trip_arcade_base_content:'rta.base-content',road_trip_arcade_theme_holiday:'rta.theme-holiday'},preparationReference:'LSD-RELEASE-015'};
const after={...before,skuMappings:{road_trip_arcade_expanded_content:'rta.base-content',road_trip_arcade_christmas_theme:'rta.theme-holiday'},
 purchaseOptions:{road_trip_arcade_expanded_content:'buy',road_trip_arcade_christmas_theme:'buy'},preparationReference:'LSD-RELEASE-016'};
const response=await fetch('https://firestore.googleapis.com/v1/'+doc,{headers});
if(!response.ok)throw Error('Control read HTTP '+response.status);
const snapshot=await response.json(),expected=['--rollback','--verify'].includes(mode)?after:before;
const value=decode({mapValue:{fields:snapshot.fields}});
if(!equal(value,expected))throw Error('Purchase control drift; review required');
if(['--apply','--rollback'].includes(mode)){
 const result=await fetch('https://firestore.googleapis.com/v1/'+doc+'?currentDocument.updateTime='+encodeURIComponent(snapshot.updateTime),
  {method:'PATCH',headers,body:JSON.stringify({fields:encode(mode==='--rollback'?before:after).mapValue.fields})});
 if(!result.ok)throw Error('Control update HTTP '+result.status);
 const saved=await result.json();
 if(!equal(decode({mapValue:{fields:saved.fields}}),mode==='--rollback'?before:after))throw Error('Control verification failed');
}
console.log(JSON.stringify({mode,verified:true,purchaseActivation:false}));
