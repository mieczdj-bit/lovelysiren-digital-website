// Offline review only. Supply nonsecret metadata; this script makes no cloud calls.
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';

export const AUDIENCE='https://us-central1-lovelysirendigital-4efeb.cloudfunctions.net/lovelysirenCompanyIdentityApi';
const points=[50,100,50,150,50,100,50,100,50,100,50,100,50,100,50,125,100,125];
const playIds=['road_trip_arcade_base_content','road_trip_arcade_theme_holiday'];
const key=s=>typeof s==='string'&&!['constructor','prototype','__proto__'].includes(s)&&/^[a-z0-9][a-z0-9._-]{0,63}$/.test(s);
const ref=s=>typeof s==='string'&&/^[A-Za-z0-9._-]{8,100}$/.test(s);
const unique=a=>new Set(a).size===a.length;

export function reviewRtaIntegration(c) {
 const errors=[],check=(ok,message)=>{if(!ok)errors.push(message);};
 if(!c||typeof c!=='object'||Array.isArray(c))return ['Manifest required'];
 check(c.audience===AUDIENCE,'Exact company service audience required');
 check(typeof c.service?.email==='string'&&/^[a-z][a-z0-9-]+@[a-z0-9-]+\.iam\.gserviceaccount\.com$/.test(c.service.email)&&
  !c.service.email.endsWith('@lovelysirendigital-4efeb.iam.gserviceaccount.com')&&typeof c.service?.subject==='string'&&/^\d{6,30}$/.test(c.service.subject),
  'Verified RTA runtime email and numeric subject required');
 for(const k of ['oauthConfirmation','runtimeIdentityEvidence','invocationReview','launchAttestation','reviewerEnforcement','playVerification','catalogApproval'])
  check(ref(c.evidence?.[k]),'Evidence reference required: '+k);
 const mappings=c.skus;
 check(Array.isArray(mappings)&&mappings.length===playIds.length&&playIds.every(id=>mappings.some(x=>x?.playId===id))&&
  mappings.every(x=>typeof x?.companyId==='string'&&/^[-a-z0-9.]{1,80}$/.test(x.companyId))&&
  unique(mappings.map(x=>x.companyId)),'Unique company SKU aliases for both Play products required');
 const achievements=c.achievements;
 check(Array.isArray(achievements)&&achievements.length===points.length&&points.every((p,i)=>{
  const id='RTA-ACH-'+String(i+1).padStart(3,'0');
  return achievements.some(a=>a?.rtaId===id&&key(a.companyId)&&key(a.gameId)&&a.points===p&&a.version===1);
 })&&unique(achievements.map(a=>a?.companyId)),'All 18 versioned RTA achievement mappings required');
 const stats=c.stats;
 check(stats&&typeof stats==='object'&&!Array.isArray(stats)&&Object.keys(stats).length>0&&
  Object.entries(stats).every(([game,values])=>key(game)&&Array.isArray(values)&&values.length>0&&values.every(key)&&unique(values)),
  'Approved per-game statistic keys required');
 const reviewer=c.reviewer;
 check(Array.isArray(reviewer?.features)&&reviewer.features.length>0&&reviewer.features.every(key)&&unique(reviewer.features)&&
  Array.isArray(reviewer?.skus)&&reviewer.skus.length===playIds.length&&Array.isArray(mappings)&&
  reviewer.skus.every(s=>mappings.some(m=>m?.companyId===s))&&unique(reviewer.skus),
  'Reviewer feature scope and mapped company SKUs required');
 return errors;
}

if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 if(process.argv.length!==3){console.error('Usage: node scripts/review-rta-integration-010.mjs <nonsecret-manifest.json>');process.exitCode=2;}
 else {
  const errors=reviewRtaIntegration(JSON.parse(readFileSync(process.argv[2],'utf8')));
  if(errors.length){console.error(errors.join('\n'));process.exitCode=1;}
  else console.log('Local completeness checks passed. Independent evidence and deployment approval remain required.');
 }
}
