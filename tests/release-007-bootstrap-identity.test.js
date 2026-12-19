import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,unlinkSync,rmdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';

test('bootstrap rejects the correspondence address before contacting cloud services',()=>{
 const dir=mkdtempSync(join(tmpdir(),'lsd-bootstrap-test-'));
 const file=join(dir,'config.json');
 try {
  writeFileSync(file,JSON.stringify({expectedEmail:'admin@lovelysirendigital.com'}));
  const result=spawnSync(process.execPath,['scripts/bootstrap-admin-007.mjs',file],{encoding:'utf8'});
  assert.notEqual(result.status,0);
  assert.match(result.stderr,/Only the designated initial administrator/);
 } finally {
  unlinkSync(file);
  rmdirSync(dir);
 }
});
