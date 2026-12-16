import {createHash} from 'node:crypto';
import {AccountError} from './accounts.js';
export const SCOPES=Object.freeze(['achievements','pearls','mail','avatars','statistics','products','purchases','sharing','profile']);
export function assertEcosystemAccess(record,...scopes){
 if(!record||record.state!=='active')throw new AccountError(403,'account-unavailable');
 const blocked=record.restrictions?.blockedScopes||[];
 if(!Array.isArray(blocked)||scopes.some(s=>!SCOPES.includes(s)||blocked.includes(s)))throw new AccountError(403,'account-restricted');
}
export function companyUsername(record){
 if(!/^lsid_[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(record.lovelySirenId||''))throw new AccountError(409,'identity-conflict');
 return record.companyUsername||'Siren_'+createHash('sha256').update('company-username-v1:'+record.lovelySirenId).digest('hex').slice(0,32);
}
