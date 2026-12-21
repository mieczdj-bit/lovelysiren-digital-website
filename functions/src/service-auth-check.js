import {AccountError} from './accounts.js';
import {IdentityError} from './identity.js';

// A read-only transport check. It never reads customer data or changes controls.
export async function serviceAuthCheck(req,authorizeService){
 if(req.method!=='POST'||req.get('Origin')||req.get('Cookie')||!req.is('application/json')||
    req.rawBody?.length>1024||!req.body||Array.isArray(req.body)||typeof req.body!=='object'||
    Object.keys(req.body).length)throw new AccountError(403,'not-authorized');
 let service;
 try{service=await authorizeService(req.get('Authorization'));}
 catch(error){
  if(error instanceof IdentityError)throw new AccountError(error.status,error.code);
  throw error;
 }
 if(service.product!=='rta')throw new AccountError(403,'not-authorized');
 return {version:1,authorized:true,product:'rta'};
}
