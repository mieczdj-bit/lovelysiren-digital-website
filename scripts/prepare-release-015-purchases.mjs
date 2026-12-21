import {createRequire} from 'node:module';
import {isDeepStrictEqual as equal} from 'node:util';
const require=createRequire(new URL('../functions/package.json',import.meta.url));
const {initializeApp,applicationDefault}=require('firebase-admin/app'),{getFirestore}=require('firebase-admin/firestore');
const mode=process.argv[2];
if(!['--apply','--rollback'].includes(mode))throw Error('Explicit action required');
const db=getFirestore(initializeApp({projectId:'lovelysirendigital-4efeb',credential:applicationDefault()}));
const ref=db.doc('accountControls/purchaseLinks');
const value={enabled:false,mode:'production-approved',products:{rta:['rta.base-content','rta.theme-holiday']},
 skuMappings:{road_trip_arcade_base_content:'rta.base-content',road_trip_arcade_theme_holiday:'rta.theme-holiday'},
 preparationReference:'LSD-RELEASE-015'};
await db.runTransaction(async tx=>{
 const s=await tx.get(ref);
 if(mode==='--apply'){
  if(s.exists)throw Error('Existing control requires review');
  tx.create(ref,value);
 }else{
  if(!s.exists||!equal(s.data(),value))throw Error('Control changed; review required');
  tx.delete(ref);
 }
});
console.log(JSON.stringify({purchaseMappings:mode==='--apply'?'prepared-disabled':'removed',purchaseActivation:false}));
