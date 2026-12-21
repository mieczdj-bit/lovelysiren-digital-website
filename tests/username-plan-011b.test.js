import test from 'node:test';
import assert from 'node:assert/strict';
import {planUsernameCorrection} from '../staging/customer-experience-011b/username-plan.mjs';
const record={lovelySirenId:'lsid_12345678-1234-1234-1234-123456789abc',
 companyUsername:'Siren_'+'a'.repeat(32),displayName:'Player_ab12cd34'};
test('preserves IDs and unproven display names while retrying collisions',async()=>{
 let n=0;const result=await planUsernameCorrection(record,{approvalReference:'test-only',generate:()=>++n===1?'Taken':'HarborFinch',isAvailable:async x=>x!=='taken'});
 assert.equal(result.lovelySirenId,record.lovelySirenId);assert.equal(result.displayName,record.displayName);
 assert.equal(result.replaceDisplay,false);assert.equal(result.retainPreviousUsernameAlias,true);assert.equal(n,2);
});
test('only replaces proven generated display names',async()=>{
 const result=await planUsernameCorrection({...record,displayNameSource:'generated'},
  {approvalReference:'test-only',generate:()=> 'HarborFinch',isAvailable:async()=>true});
 assert.equal(result.displayName,'HarborFinch');assert.equal(result.replaceDisplay,true);
});
test('requires convention approval and bounds collision retries',async()=>{
 await assert.rejects(planUsernameCorrection(record,{}));
 const result=await planUsernameCorrection(record,{approvalReference:'test-only',generate:()=> 'Taken',isAvailable:async()=>false});
 assert.equal(result.action,'review');
});
