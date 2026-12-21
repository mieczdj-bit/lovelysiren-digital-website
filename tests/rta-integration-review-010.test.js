import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {AUDIENCE,reviewRtaIntegration} from '../scripts/review-rta-integration-010.mjs';

const template=()=>JSON.parse(readFileSync(new URL('../contracts/rta-integration-review-010.json',import.meta.url)));
function fixture(){
 const c=template();
 c.service={email:'rta-runtime@road-trip-arcade.iam.gserviceaccount.com',subject:'123456789012345678901'};
 for(const k of Object.keys(c.evidence))c.evidence[k]='review-010';
 c.skus[0].companyId='rta-base';c.skus[1].companyId='rta-holiday';
 const points=[50,100,50,150,50,100,50,100,50,100,50,100,50,100,50,125,100,125];
 c.achievements=points.map((p,i)=>({rtaId:'RTA-ACH-'+String(i+1).padStart(3,'0'),
  companyId:'rta-ach-'+String(i+1).padStart(3,'0'),gameId:'general',points:p,version:1}));
 c.stats={general:['wins']};c.reviewer={features:['base-content','theme-holiday'],skus:['rta-base','rta-holiday']};
 return c;
}
test('unfilled review template remains blocked',()=>{
 assert.ok(reviewRtaIntegration(template()).length>0);
});
test('complete synthetic metadata passes local completeness only',()=>{
 assert.equal(fixture().audience,AUDIENCE);
 assert.deepEqual(reviewRtaIntegration(fixture()),[]);
});
test('reject wrong audience, duplicate aliases and invalid service subject',()=>{
 const c=fixture();c.audience='https://other.example';c.service.subject='not-a-subject';
 c.skus[1].companyId=c.skus[0].companyId;
 assert.equal(reviewRtaIntegration(c).length,4);
});
test('reject raw Play SKU syntax, uppercase company IDs and missing evidence',()=>{
 const c=fixture();c.skus[0].companyId=c.skus[0].playId;
 c.achievements[0].companyId='RTA-ACH-001';c.evidence.oauthConfirmation=null;
 assert.equal(reviewRtaIntegration(c).length,4);
});
test('reject mismatched reviewer scope and missing achievement',()=>{
 const c=fixture();c.achievements.pop();c.reviewer.skus[0]='unapproved';
 assert.equal(reviewRtaIntegration(c).length,2);
});
