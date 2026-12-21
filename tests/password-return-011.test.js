import test from 'node:test';
import assert from 'node:assert/strict';
import {PASSWORD_RESET_ACTION_SETTINGS as settings} from '../staging/company-email-actions.js';
test('password reset returns to the fixed authorized account sign-in page',()=>{
 assert.equal(settings.url,'https://account.lovelysirendigital.com/account/sign-in.html');
 assert.equal(settings.handleCodeInApp,false);
 assert.equal(new URL(settings.url).search,'');
 assert.ok(Object.isFrozen(settings));
});
