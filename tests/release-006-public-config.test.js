import test from 'node:test';
import assert from 'node:assert/strict';
import {publicFirebaseOptions} from '../scripts/public-firebase-options.mjs';

test('both portal builds can expose only approved public Firebase fields',()=>{
 const config={projectId:'lovelysirendigital-4efeb',authDomain:'lovelysirendigital-4efeb.firebaseapp.com',
  apiKey:'synthetic-public-key',appId:'synthetic-app-id',messagingSenderId:'123',
  private_key:'synthetic-secret',serviceAccount:'synthetic-identity',nested:{secret:'synthetic'}};
 const out=publicFirebaseOptions(config);
 assert.deepEqual(Object.keys(out).sort(),['apiKey','appId','authDomain','messagingSenderId','projectId'].sort());
 assert.equal(JSON.stringify(out).includes('synthetic-secret'),false);
 assert.deepEqual(publicFirebaseOptions({apiKey:{secret:'x'}}),{});
});
