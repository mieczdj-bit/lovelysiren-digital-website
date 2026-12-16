import test from 'node:test';
import assert from 'node:assert/strict';
import {enrollmentMode,enrollmentPermit} from '../functions/src/enrollment-control.js';
import {moderatedDisplayName} from '../functions/src/display-name.js';
test('public enrollment requires independent server and reviewed policy gates',()=>{
 const c={enabled:true,mode:'production-approved',enrollmentApproved:true,agePrivacyApproved:true};
 assert.equal(enrollmentMode(c,false),null);
 assert.equal(enrollmentMode({...c,agePrivacyApproved:false},true),null);
 assert.equal(enrollmentMode(c,true),'production-approved');
 assert.equal(enrollmentPermit('controlled-test',{enabled:true,expiresAt:10},11),false);
 assert.equal(enrollmentPermit('controlled-test',{enabled:true,expiresAt:12},11),true);
 assert.equal(enrollmentPermit(null,{enabled:true,expiresAt:12},11),false);
});
test('display names normalize and reject reserved, prohibited and control input',()=>{
 assert.equal(moderatedDisplayName('  Sunny  Rider '),'Sunny Rider');
 for(const s of ['Admin','LovelySiren Digital','a\nb','badword'])assert.throws(()=>moderatedDisplayName(s,{prohibited:['badword']}));
});
