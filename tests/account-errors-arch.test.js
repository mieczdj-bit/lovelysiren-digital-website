import test from 'node:test';
import assert from 'node:assert/strict';
import {accountErrorMessage} from '../staging/customer-009c/account-errors.js';
test('Google sign-in errors distinguish interaction, network and identity conflict without exposing details',()=>{
 for(const code of ['auth/popup-blocked','auth/network-request-failed','auth/admin-restricted-operation','identity-conflict','consent-required']){
  const message=accountErrorMessage({code,message:'private@example.test'});
  assert.equal(message.includes('private@example.test'),false);
  assert.equal(message.includes('Unable to continue'),false);
 }
 assert.match(accountErrorMessage({code:'identity-conflict'}),/conflicting account records/);
 assert.match(accountErrorMessage({code:'auth/popup-blocked'}),/popup/);
 assert.match(accountErrorMessage({code:'unknown',message:'sensitive'}),/connection/);
});
