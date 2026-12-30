const {chromium}=require('playwright');
const {build}=require('esbuild');
const path=require('node:path');
(async()=>{
 const {pages}=await import('../staging/customer-009c/pages.mjs');
 const root=path.join(__dirname,'../staging/customer-009c');
 const built=await build({entryPoints:[path.join(root,'client.js')],bundle:true,write:false,format:'iife',
  define:{__CUSTOMER_CONFIG__:'{}'},plugins:[{name:'mock-auth',setup(b){
   b.onResolve({filter:/^firebase\/(app|auth)$/},a=>({path:a.path,namespace:'mock'}));
   b.onResolve({filter:/^\.\.\/company-009-client\.js$/},()=>({path:'client',namespace:'mock'}));
   b.onLoad({filter:/.*/,namespace:'mock'},a=>({loader:'js',contents:a.path==='firebase/app'?
    'export const getApps=()=>[{name:"lovelysiren-company"}];':a.path==='firebase/auth'?
    `export const getAuth=()=>({currentUser:{emailVerified:true,providerData:[{providerId:'google.com'}]}});
      export class GoogleAuthProvider{setCustomParameters(){}};export async function signInWithPopup(){};
      export async function createUserWithEmailAndPassword(){};export async function sendEmailVerification(){};export async function reload(){};`:
    `export function createUniversalClient(){return {policyVersions:{termsVersion:'v1',privacyVersion:'v2'},
      restore:async()=>({emailVerified:true,providerData:[{providerId:'google.com'}]}),
      readProfile:async()=>({displayName:sessionStorage.getItem('savedName')||'Original Player',membership:'full',avatars:[]}),
      updateAvatar:async()=>{},
      updateProfile:async displayName=>{const response=await fetch('/api/company/profile.update.v1',{method:'POST',body:JSON.stringify({displayName})});const saved=await response.json();sessionStorage.setItem('savedName',saved.displayName);return saved;},
      resolve:async()=>{if(!sessionStorage.getItem('existing'))throw Object.assign(Error(),{code:'not-authorized'});},
      enroll:async d=>{if(!d.accepted||!d.birthDate||!d.firstName||!d.lastName)throw Error();
       sessionStorage.setItem('enrolled','yes');}};}`}));
  }}]});
 const browser=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{})});
 try{
  const page=await browser.newPage();
  await page.route('http://customer.test/**',r=>{
   const p=new URL(r.request().url()).pathname;
   if(p==='/bundle.js')return r.fulfill({contentType:'text/javascript',body:built.outputFiles[0].text});
   if(p==='/api/company/profile.update.v1'){
    if(r.request().method()!=='POST'||r.request().postDataJSON().displayName!=='Updated Player')throw Error('Incorrect display-name request');
    return r.fulfill({json:{displayName:'Updated Player'}});
   }
   if(p==='/settings.html')return r.fulfill({contentType:'text/html',body:pages['settings.html']+'<script src="/bundle.js"></script>'});
   if(p==='/index.html')return r.fulfill({contentType:'text/html',body:'Account'});
   const form=p==='/create.html'?'<form id="google-details" hidden><input name="firstName"><input name="lastName"><input name="birthDate"><input type="checkbox" name="accepted"><button>Continue</button></form><form id="password-register"></form>':'';
   return r.fulfill({contentType:'text/html',body:'<button id="google">Google</button>'+form+'<p id="form-message"></p><script src="/bundle.js"></script>'});
  });
  await page.goto('http://customer.test/sign-in.html');await page.getByText('Google').click();
  await page.getByText('This Google account does not have a linked LSD website account.',{exact:false}).waitFor();
  await page.evaluate(()=>sessionStorage.setItem('existing','yes'));await page.goto('http://customer.test/sign-in.html');
  await page.getByText('Google').click();await page.waitForURL('**/index.html');
  await page.goto('http://customer.test/settings.html');
  await page.waitForFunction(()=>document.querySelector('[name=displayName]').value==='Original Player');
  await page.getByLabel('Display name').fill('Updated Player');
  const [saved]=await Promise.all([page.waitForResponse('**/profile.update.v1'),page.getByRole('button',{name:'Save',exact:true}).click()]);
  if(!saved.ok())throw Error('Settings POST failed');
  await page.getByText('Display name saved.').waitFor();
  await page.reload();await page.waitForFunction(()=>document.querySelector('[name=displayName]').value==='Updated Player');
  console.log('Settings Save dispatch and reload persistence passed with simulated Auth and API');
  console.log('Unlinked Google identity stays unenrolled and existing sign-in passed');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
