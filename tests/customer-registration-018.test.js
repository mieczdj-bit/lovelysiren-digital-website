import test from 'node:test';
import assert from 'node:assert/strict';
import {createCustomerRegistration} from '../functions/src/customer-registration.js';
import {identityHash} from '../functions/src/company-principal.js';

function fixture(){
 const now=Date.UTC(2026,0,2),reference='LSD-RELEASE-018',data=new Map();
 const policy={approved:true,minimumAge:18,termsVersion:'terms-v1',privacyVersion:'privacy-v1',documents:{
  terms:{kind:'website-terms',version:'terms-v1',status:'published',effectiveDate:'2020-01-01',sha256:'a'.repeat(64),url:'https://lovelysirendigital.com/terms.html'},
  privacy:{kind:'website-privacy',version:'privacy-v1',status:'published',effectiveDate:'2020-01-01',sha256:'b'.repeat(64),url:'https://lovelysirendigital.com/privacy.html'}}};
 const doc=path=>({path});
 const tx={get:async ref=>({exists:data.has(ref.path),data:()=>data.get(ref.path)}),
  getAll:async(...refs)=>refs.map(ref=>({exists:data.has(ref.path),data:()=>data.get(ref.path)})),
  create:(ref,value)=>{if(data.has(ref.path))throw Error('exists');data.set(ref.path,value);},
  set:(ref,value)=>data.set(ref.path,value),update:(ref,value)=>data.set(ref.path,{...data.get(ref.path),...value})};
 const firestore={doc,runTransaction:fn=>fn(tx)};
 data.set('accountControls/basicIdentity',{enabled:true,mode:'production-approved',enrollmentApproved:true,agePrivacyApproved:true,
  approvalReference:reference,policy});
 const prepare=createCustomerRegistration({firestore,enabled:()=>true,publicEnrollment:()=>true,
  publicEnrollmentReference:()=>reference,clock:()=>now});
 return {prepare,data,now};
}

test('public email registration records only a scoped, consented pending permit',async()=>{
 const {prepare,data,now}=fixture();
 const result=await prepare({email:'New.Player@example.com',firstName:'New',lastName:'Player',birthDate:'1990-03-04',
  accepted:true,termsVersion:'terms-v1',privacyVersion:'privacy-v1'},'test-ip');
 assert.deepEqual(result,{state:'ready-for-signup'});
 const pending=data.get('pendingCustomerRegistrations/'+identityHash('new.player@example.com'));
 assert.equal(pending.purpose,'public-enrollment');assert.equal(pending.state,'prepared');
 assert.equal(pending.approvalReference,'LSD-RELEASE-018');assert.equal(pending.accepted,true);
 assert.equal(pending.expiresAt,now+7*86400000);assert.equal(pending.permitExpiresAt,pending.expiresAt);
 assert.equal(pending.ageEligible,true);assert.equal('birthDate' in pending,false);assert.equal('password' in pending,false);
});

test('registration requires current policy acceptance and the public enrollment gate',async()=>{
 const a=fixture();await assert.rejects(a.prepare({email:'new.player@example.com',firstName:'New',lastName:'Player',birthDate:'1990-03-04',
  accepted:true,termsVersion:'old',privacyVersion:'privacy-v1'},'ip'),e=>e.code==='consent-required');
 const b=fixture(); // keep the disabled-gate check independent of the approved fixture
 const denied=createCustomerRegistration({firestore:{doc:path=>({path}),runTransaction:fn=>fn({get:async()=>({data:()=>({count:0})}),set(){}})},
  enabled:()=>true,publicEnrollment:()=>false,publicEnrollmentReference:()=> 'LSD-RELEASE-018',clock:()=>b.now});
 await assert.rejects(denied({email:'new.player@example.com',firstName:'New',lastName:'Player',birthDate:'1990-03-04',
  accepted:true,termsVersion:'terms-v1',privacyVersion:'privacy-v1'},'ip'),e=>e.code==='registration-denied');
});
