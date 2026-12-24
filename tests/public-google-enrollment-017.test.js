import assert from 'node:assert/strict';
import {pages} from '../staging/customer-009c/pages.mjs';
import {enrollmentMode} from '../functions/src/enrollment-control.js';
import {controlledSignupAllowed} from '../functions/src/controlled-signup-policy.js';

const publicControl={enabled:true,mode:'production-approved',enrollmentApproved:true,agePrivacyApproved:true};
const mode=enrollmentMode(publicControl,true);
assert.equal(mode,'production-approved');
const base={emailVerified:true,mode,playerEnabled:true,adminEnabled:false,now:Date.now()};
assert.equal(controlledSignupAllowed({provider:'google.com',...base}),true);
const publicReference='LSD-RELEASE-018';
const publicNow=Date.now();
const publicPending={purpose:'public-enrollment',state:'prepared',accepted:true,ageEligible:true,approvalReference:publicReference,
 expiresAt:publicNow+86400000,permitExpiresAt:publicNow+86400000,termsVersion:'terms-v1',privacyVersion:'privacy-v1'};
assert.equal(controlledSignupAllowed({provider:'password',...base,pending:publicPending,publicReference}),true);
assert.equal(controlledSignupAllowed({provider:'password',...base}),false);
assert.equal(controlledSignupAllowed({provider:'password',...base,pending:publicPending,publicReference:'wrong'}),false);
assert.equal(controlledSignupAllowed({provider:'google.com',...base,emailVerified:false}),false);
assert.equal(controlledSignupAllowed({provider:'google.com',...base,mode:'controlled-test'}),false);

const create=pages['create.html'];
assert.match(create,/Create LSD Account/);
assert.match(create,/id="password-register"/);
assert.match(create,/type="email"/);
assert.match(create,/type="password"/);
assert.match(create,/18 and older/);
assert.match(create,/Terms/);
assert.match(create,/Privacy Policy/);
assert.doesNotMatch(create,/Private invitation|Continue with Google|google-details/);
const login=pages['sign-in.html'];
assert.ok(login.indexOf('id="password-login"')<login.indexOf('id="google"'));
assert.match(login,/Continue with Google/);
assert.match(login,/Forgot password/);

console.log('Release 018 public email registration and Google login presentation passed.');
