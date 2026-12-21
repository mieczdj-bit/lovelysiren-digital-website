// Dry-run planning only. The generator and its approval reference must be supplied
// after RTA confirms the convention. This module has no database access.
export async function planUsernameCorrection(record,{generate,isAvailable,approvalReference}){
 if(!approvalReference||typeof generate!=='function'||typeof isAvailable!=='function')throw Error('Approved convention required');
 if(!/^lsid_[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(record.lovelySirenId||''))throw Error('Invalid identity');
 if(!/^Siren_[0-9a-f]{32}$/.test(record.companyUsername||''))return {action:'review',reason:'Existing username needs individual review'};
 for(let attempt=0;attempt<20;attempt++){
  const name=generate();
  if(typeof name!=='string'||!/^[A-Za-z][A-Za-z0-9]{2,31}$/.test(name))throw Error('Invalid candidate');
  if(!await isAvailable(name.toLowerCase()))continue;
  // A matching old pattern alone does not establish that a customer never chose it.
  const replaceDisplay=record.displayNameSource==='generated'&&/^Player_[a-f0-9]{8}$/.test(record.displayName||'');
  return {action:'propose',lovelySirenId:record.lovelySirenId,previousUsername:record.companyUsername,
   username:name,retainPreviousUsernameAlias:true,displayName:replaceDisplay?name:record.displayName,
   replaceDisplay,approvalReference};
 }
 return {action:'review',reason:'No available username after bounded attempts'};
}
