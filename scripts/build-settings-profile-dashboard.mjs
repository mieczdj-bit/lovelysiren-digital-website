import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
const directory=process.env.LSD_PROFILE_PRIVATE_DIR;
if(!directory)throw Error('Private profile directory required');
const source=readFileSync('staging/customer-completion-012/auth.js','utf8').replaceAll('\r\n','\n');
let observer=source.slice(source.indexOf('export function watchAccount'));
observer=observer.replace('export function watchAccount','function ii')
 .replace(/\bauth\b/g,'A').replace(/\brequest\b/g,'L').replace(/\bsignOut\b/g,'Le')
 .replace(/\brenderNavigation\b/g,'bn').replace(/\bcustomerName\b/g,'Et')
 .replace(/\bonIdTokenChanged\b/g,'It').replace(/\bchanges\b/g,'Tn');
let dashboard=readFileSync(join(directory,'customer-dashboard.baseline.js'),'utf8');
const start=dashboard.indexOf('function ii(n=()=>{})'),end=dashboard.indexOf('var b=(n,e)=>',start);
if(start<0||end<0)throw Error('Dashboard observer seam mismatch');
dashboard=dashboard.slice(0,start)+observer+'\n'+dashboard.slice(end);
let callback=readFileSync('staging/customer-completion-012/dashboard.js','utf8').replaceAll('\r\n','\n');
callback=callback.slice(callback.indexOf('const session=watchAccount'));
if(!callback.startsWith('const session=watchAccount')||!callback.trimEnd().endsWith('});'))throw Error('Source dashboard callback mismatch');
callback=callback.replace('const session=watchAccount','var No=ii')
 .replace(/\broot\b/g,'de').replace(/\brender\b/g,'Co').replace(/\bel\b/g,'h').replace(/\blink\b/g,'Sn').replace(/\bsession\b/g,'No');
const callbackStart=dashboard.indexOf('var No=ii(n=>{'),callbackEnd=dashboard.indexOf('});})();',callbackStart);
if(callbackStart<0||callbackEnd<0)throw Error('Dashboard state callback mismatch');
dashboard=dashboard.slice(0,callbackStart)+callback+dashboard.slice(callbackEnd+3);
writeFileSync(join(directory,'customer-dashboard.profile-candidate.js'),dashboard);
console.log('Dashboard candidate SHA256 '+createHash('sha256').update(dashboard).digest('hex'));
