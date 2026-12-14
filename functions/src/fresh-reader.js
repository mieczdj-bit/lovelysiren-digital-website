import {ACCOUNT_NAMESPACE,LifecycleError} from './lifecycle.js';
import {resolveDeploymentConfig} from './deployment-config.js';

// Read-only server GETs avoid the Admin SDK's active transaction-query cache.
// Writes still require their existing CAS/lifecycle transactions.
export function createFreshReader(db){
 return async path=>{
  try{
   if(path!==ACCOUNT_NAMESPACE&&!path.startsWith(ACCOUNT_NAMESPACE+'/'))throw Error();
   const project=db.app?.options?.projectId,configured=db.app?.options?.databaseURL;
   const host=process.env.FIREBASE_DATABASE_EMULATOR_HOST,local=Boolean(host);
   const deployment=resolveDeploymentConfig();
   if(local){const override=db.app?.options?.databaseAuthVariableOverride;if(host!=='127.0.0.1:19000'||process.env.FUNCTIONS_EMULATOR!=='true'||project!==deployment.projectId||configured!==deployment.databaseURL||(override!==undefined&&override.uid!=='lovelysiren-account-service'))throw Error();}
   else if(process.env.FUNCTIONS_EMULATOR==='true'||project!==deployment.projectId||configured!==deployment.databaseURL||!db.app?.options?.databaseAuthVariableOverride||db.app.options.databaseAuthVariableOverride.uid!=='lovelysiren-account-service')throw Error();
   const snapshot=await db.ref(path).get();return snapshot.exists()?snapshot.val():null;
  }catch{throw new LifecycleError(503,'company-read-unavailable');}
 };
}
