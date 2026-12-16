import {AccountError} from './accounts.js';
// Policy terms are server-managed. Normalize before comparison and reject controls.
export function moderatedDisplayName(value,policy={}){
 if(typeof value!=='string')throw new AccountError(400,'invalid-display-name');
 const name=value.normalize('NFKC').trim().replace(/ +/g,' ');
 if([...name].length<2||[...name].length>40||!/^[\p{L}\p{M}\p{N} ._'’-]+$/u.test(name))throw new AccountError(400,'invalid-display-name');
 const fold=s=>s.normalize('NFKC').toLocaleLowerCase('en-US').replace(/[^\p{L}\p{N}]/gu,'');
 const normalized=fold(name),reserved=['lovelysiren','lovelysirendigital','administrator','admin','moderator','support',...(Array.isArray(policy.reserved)?policy.reserved:[])];
 if(reserved.some(s=>typeof s==='string'&&fold(s)===normalized)||(Array.isArray(policy.prohibited)?policy.prohibited:[]).some(s=>typeof s==='string'&&fold(s)&&normalized.includes(fold(s))))throw new AccountError(400,'display-name-unavailable');
 return name;
}
