import {createGoogleAdminLogin} from './google-auth.js';
// Live configuration is intentionally absent until separate activation approval.
export const adminConfig = Object.freeze({enabled:false,firebase:null});
export async function configureGoogleLogin(request){
 if(!adminConfig.enabled||!adminConfig.firebase)throw Error('Administrator login is not activated.');
 const sdk=await import('./vendor/firebase-auth.js');
 const app=sdk.initializeApp(adminConfig.firebase,'lovelysiren-admin');
 return createGoogleAdminLogin(sdk,sdk.getAuth(app),request);
}
