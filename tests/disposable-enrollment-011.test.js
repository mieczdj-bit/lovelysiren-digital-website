import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {prepareDisposableInvitation} from '../scripts/prepare-disposable-enrollment-011.mjs';
test('private disposable preparation is bounded and excludes protected identities',()=>{
 const now=1000000,input={email:'disposable@example.test',disposableConfirmed:true,reviewReference:'review-011-test',windowEndsAt:now+60000};
 const plan=prepareDisposableInvitation(input,now),hash=s=>createHash('sha256').update(s).digest('hex');
 assert.equal(plan.mode,'preparation-only');assert.equal(plan.document.purpose,'disposable-acceptance');
 assert.equal(plan.documentPath,'registrationInvitations/'+hash(plan.invitation));
 assert.equal(plan.document.emailHash,hash(input.email));assert.equal(plan.document.permitExpiresAt,input.windowEndsAt);
 for(const email of ['mieczdj@gmail.com','developer@lovelysirendigital.com','lovelysirendigital@gmail.com'])
  assert.throws(()=>prepareDisposableInvitation({...input,email},now));
 assert.throws(()=>prepareDisposableInvitation({...input,windowEndsAt:now+86400001},now));
 assert.throws(()=>prepareDisposableInvitation({...input,disposableConfirmed:false},now));
});
