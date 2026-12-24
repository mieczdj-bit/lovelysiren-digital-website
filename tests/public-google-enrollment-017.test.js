import assert from 'node:assert/strict';
import {pages} from '../staging/customer-009c/pages.mjs';
import {enrollmentMode} from '../functions/src/enrollment-control.js';
import {controlledSignupAllowed} from '../functions/src/controlled-signup-policy.js';

const publicControl={enabled:true,mode:'production-approved',enrollmentApproved:true,agePrivacyApproved:true};
const mode=enrollmentMode(publicControl,true);
assert.equal(mode,'production-approved');
const base={emailVerified:true,mode,playerEnabled:true,adminEnabled:false,now:Date.now()};
assert.equal(controlledSignupAllowed({provider:'google.com',...base}),true);
assert.equal(controlledSignupAllowed({provider:'password',...base}),false);
assert.equal(controlledSignupAllowed({provider:'google.com',...base,emailVerified:false}),false);
assert.equal(controlledSignupAllowed({provider:'google.com',...base,mode:'controlled-test'}),false);

const create=pages['create.html'];
assert.match(create,/Continue with Google/);
assert.match(create,/No invitation is needed/);
assert.match(create,/18 and older/);
assert.match(create,/Terms/);
assert.match(create,/Privacy Policy/);
assert.doesNotMatch(create,/Private invitation|password-register|Email and password/);

console.log('Release 017 public Google enrollment policy passed.');
