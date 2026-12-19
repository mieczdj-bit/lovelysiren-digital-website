import {createAccountContext} from './company-context.js';
export function createCompanyResolver({firestore,auth,projectId,enabled=()=>false,clock=Date.now}){
 const context=createAccountContext({firestore,auth,projectId,enabled,clock});
 return async idToken=>{
  const a=await context.authenticate(idToken);
  return firestore.runTransaction(async tx=>{
   const {record}=await context.read(tx,a);
   return {lovelySirenId:record.lovelySirenId,membership:record.membership};
  });
 };
}
