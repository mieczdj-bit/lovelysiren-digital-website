import {createHash} from 'node:crypto';
import {companyUsername} from './ecosystem-access.js';
import {AccountError} from './accounts.js';

// Unrouted preparation only. Supply the approved RTA convention and a separately
// authorized migration runner before use. The default cannot write anything.
export function createUsernameCorrection({db,generate,approval=()=>null}){
 const hash=s=>createHash('sha256').update(s).digest('hex');
 return async function correct(lsid){
  const reference=approval();
  if(typeof reference!=='string'||!/^[A-Za-z0-9._-]{8,100}$/.test(reference)||typeof generate!=='function')
   throw new AccountError(403,'approval-required');
  if(!/^lsid_[0-9a-f-]{36}$/.test(lsid||''))throw new AccountError(400,'invalid-input');
  const ref=db.doc('lovelySirenIdentities/'+lsid);
  for(let attempt=0;attempt<20;attempt++){
   const name=generate();
   if(typeof name!=='string'||!/^[A-Za-z][A-Za-z0-9]{2,31}$/.test(name))throw new AccountError(400,'invalid-candidate');
   const result=await db.runTransaction(async tx=>{
    const record=(await tx.get(ref)).data();
    if(record?.state!=='active'||record.lovelySirenId!==lsid)throw new AccountError(409,'identity-conflict');
    const old=companyUsername(record);
    const legacy='Siren_'+hash('company-username-v1:'+lsid).slice(0,32);
    if(old!==legacy)return {state:'review',reason:'username-provenance'};
    const oldRef=db.doc('companyUsernames/'+old.toLowerCase()),newRef=db.doc('companyUsernames/'+name.toLowerCase());
    const [prior,proposed]=await tx.getAll(oldRef,newRef);
    if(prior.exists&&prior.data()?.lsid!==lsid)throw new AccountError(409,'identity-conflict');
    if(proposed.exists||name.toLowerCase()===old.toLowerCase())return {state:'collision'};
    const replaceDisplay=record.displayNameSource==='generated'&&
     (record.displayName===old||/^Player_[a-f0-9]{8}$/.test(record.displayName||''));
    if(!prior.exists)tx.create(oldRef,{lsid,alias:true});
    tx.create(newRef,{lsid});
    tx.update(ref,{companyUsername:name,...(replaceDisplay?{displayName:name}:{}),usernameCorrectionReference:reference});
    return {state:'corrected',displayPreserved:!replaceDisplay};
   });
   if(result.state!=='collision')return result;
  }
  return {state:'review',reason:'collision-limit'};
 };
}
