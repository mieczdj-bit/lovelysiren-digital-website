// Prepare a private invitation artifact only. No cloud SDK or write path.
import {readFileSync,writeFileSync,realpathSync} from 'node:fs';
import {resolve,relative,isAbsolute,sep,dirname,basename} from 'node:path';
import {pathToFileURL} from 'node:url';
import {randomBytes,createHash} from 'node:crypto';
const hash=s=>createHash('sha256').update(s).digest('hex');
const protectedEmails=new Set(['lovelysirendigital@gmail.com','mieczdj@gmail.com','developer@lovelysirendigital.com']);
export function prepareDisposableInvitation(input,now=Date.now()){
 const email=typeof input?.email==='string'?input.email.trim().toLowerCase():'';
 if(!/^\S+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>254||protectedEmails.has(email)||
  input.disposableConfirmed!==true||typeof input.reviewReference!=='string'||!/^[A-Za-z0-9._-]{8,100}$/.test(input.reviewReference)||
  !Number.isSafeInteger(input.windowEndsAt)||input.windowEndsAt<=now||input.windowEndsAt>now+86400000)
  throw Error('A separate disposable identity and bounded review window are required');
 const invitation=randomBytes(32).toString('base64url');
 return {mode:'preparation-only',projectId:'lovelysirendigital-4efeb',invitation,
  documentPath:'registrationInvitations/'+hash(invitation),document:{
   enabled:true,state:'available',purpose:'disposable-acceptance',emailHash:hash(email),
   expiresAt:input.windowEndsAt,permitExpiresAt:input.windowEndsAt,approvalReference:input.reviewReference
  }};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 const [input,output,...rest]=process.argv.slice(2);
 if(!input||!output||rest.length)throw Error('Private input and new private output paths required');
 const root=realpathSync('.'),source=realpathSync(input),destination=resolve(realpathSync(dirname(resolve(output))),basename(output));
 const outside=p=>{const r=relative(root,p);return r==='..'||r.startsWith('..'+sep)||isAbsolute(r);};
 if(!outside(source)||!outside(destination))throw Error('Private paths must remain outside the repository');
 const plan=prepareDisposableInvitation(JSON.parse(readFileSync(source,'utf8')));
 writeFileSync(destination,JSON.stringify(plan,null,2)+'\n',{flag:'wx',mode:0o600});
 console.log('Private preparation artifact created. No cloud changes were made.');
}
