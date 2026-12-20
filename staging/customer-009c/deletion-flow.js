// Recovery authority stays in this tab only and is never rendered or logged.
export const DELETION_STORAGE_KEY='lovelysiren-deletion-recovery-v1';
export function validDeletionOperation(value){
 return !!value&&typeof value.operationId==='string'&&/^[a-f0-9]{64}$/.test(value.operationId)&&
  typeof value.secret==='string'&&/^[-A-Za-z0-9_]{43}$/.test(value.secret);
}
export async function finishDeletion(operation,resume,maxSteps=24){
 if(!validDeletionOperation(operation)||!Number.isInteger(maxSteps)||maxSteps<1||maxSteps>50)
  throw Error('Invalid deletion recovery');
 for(let i=0;i<maxSteps;i++){
  const result=await resume(operation);
  if(result.operationId!==operation.operationId)throw Error('Deletion recovery mismatch');
  if(result.state==='completed'||result.state==='partial')return result.state;
  if(!['fenced','deleting'].includes(result.state))throw Error('Unexpected deletion state');
 }
 return 'deleting';
}
