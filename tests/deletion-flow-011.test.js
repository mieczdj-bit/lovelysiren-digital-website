import test from 'node:test';
import assert from 'node:assert/strict';
import {validDeletionOperation,finishDeletion} from '../staging/customer-009c/deletion-flow.js';
const op={operationId:'a'.repeat(64),secret:'x'.repeat(43)};
test('recovery rejects invalid secrets and mismatched responses',async()=>{
 assert.equal(validDeletionOperation({...op,secret:'bad'}),false);
 await assert.rejects(()=>finishDeletion(op,async()=>({operationId:'b'.repeat(64),state:'completed'})));
});
test('recovery stops on partial failure or bounded progress and can be resumed',async()=>{
 let n=0;
 assert.equal(await finishDeletion(op,async()=>({operationId:op.operationId,state:++n===2?'partial':'deleting'})),'partial');
 assert.equal(await finishDeletion(op,async()=>({operationId:op.operationId,state:'deleting'}),2),'deleting');
 assert.equal(await finishDeletion(op,async()=>({operationId:op.operationId,state:'completed'})),'completed');
});
