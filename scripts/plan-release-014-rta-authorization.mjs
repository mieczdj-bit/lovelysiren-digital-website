// Offline review only. Reads a protected Cloud Functions v2 snapshot. Never deploys.
import {readFileSync} from 'node:fs';
import {validateRuntimeActivation} from '../functions/src/release-configuration.js';

const file=process.env.LSD_014_REVIEW_SNAPSHOT;
if(!file)throw Error('Set LSD_014_REVIEW_SNAPSHOT to the protected function snapshot');
const snapshot=JSON.parse(readFileSync(file,'utf8'));
if(snapshot.name!=='projects/lovelysirendigital-4efeb/locations/us-central1/functions/lovelysirenCompanyIdentityApi'||
 snapshot.serviceConfig?.revision!=='lovelysirencompanyidentityapi-00013-yod')throw Error('Unexpected baseline');
const original=snapshot.serviceConfig.environmentVariables;
const config=JSON.parse(original.COMPANY_RELEASE_CONFIG);
if(config.serviceAudience!==null||config.serviceCallers?.length!==0||original.IDENTITY_SERVICE_AUDIENCE||
 original.IDENTITY_SERVICE_CALLERS!=='[]')throw Error('Existing caller configuration requires manual review');
const audience='https://us-central1-lovelysirendigital-4efeb.cloudfunctions.net/lovelysirenCompanyIdentityApi';
const caller={product:'rta',email:'rta-production-runtime@road-trip-arcade.iam.gserviceaccount.com',subject:'115455960583015276235'};
const proposed=structuredClone(original), next=structuredClone(config);
next.serviceAudience=audience;
next.serviceCallers=[caller];
proposed.COMPANY_RELEASE_CONFIG=JSON.stringify(next);
proposed.IDENTITY_SERVICE_AUDIENCE=audience;
proposed.IDENTITY_SERVICE_CALLERS=JSON.stringify(next.serviceCallers);
const errors=validateRuntimeActivation(proposed,Date.now(),{allowExpiredTemporary:true});
if(errors.length)throw Error('Proposed configuration failed validation: '+errors.join('; '));
console.log(JSON.stringify({mode:'offline-review',baseline:snapshot.serviceConfig.revision,
 changed:['COMPANY_RELEASE_CONFIG.serviceAudience','COMPANY_RELEASE_CONFIG.serviceCallers','IDENTITY_SERVICE_AUDIENCE','IDENTITY_SERVICE_CALLERS'],
 gatesUnchanged:true,audience,caller,deploys:false}));
