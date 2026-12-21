import {createHash} from 'node:crypto';
import {writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
// Apply the equivalent source change to the deployed bundle only, preserving
// all unrelated deployed code and public Firebase configuration.
const response=await fetch('https://account.lovelysirendigital.com/account/controlled.js',{cache:'no-store'});
if(!response.ok)throw Error('Cannot read deployed baseline');
const bytes=Buffer.from(await response.arrayBuffer());
if(createHash('sha256').update(bytes).digest('hex')!=='e64b7a44ec96d68d6f649fbc4653f87fd8989f6dbebb32334545ae2beca86cfb')throw Error('Recovery bundle baseline changed');
const old='sendPasswordResetEmail(auth2, email)',source=bytes.toString('utf8');
if(source.split(old).length!==2)throw Error('Unexpected reset adapter');
const replacement='sendPasswordResetEmail(auth2, email, {url:"https://account.lovelysirendigital.com/account/sign-in.html",handleCodeInApp:false})';
writeFileSync(resolve('../customer-completion-012-overlay/controlled.js'),source.replace(old,replacement));
console.log('Built scoped password recovery correction.');
