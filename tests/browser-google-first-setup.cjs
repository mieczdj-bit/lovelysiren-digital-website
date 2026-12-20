const {chromium}=require('playwright');
const {build}=require('esbuild');
const path=require('node:path');
(async()=>{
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
   if(p==='/index.html')return r.fulfill({contentType:'text/html',body:'Account'});
   const form=p==='/create.html'?'<form id="google-details" hidden><input name="firstName"><input name="lastName"><input name="birthDate"><input type="checkbox" name="accepted"><button>Continue</button></form><form id="password-register"></form>':'';
   return r.fulfill({contentType:'text/html',body:'<button id="google">Google</button>'+form+'<p id="form-message"></p><script src="/bundle.js"></script>'});
  });
  await page.goto('http://customer.test/sign-in.html');await page.getByText('Google').click();
  await page.waitForURL('**/create.html?google-setup=1');
  await page.locator('[name=firstName]').fill('Test');await page.locator('[name=lastName]').fill('Player');
  await page.locator('[name=birthDate]').fill('1990-01-01');await page.locator('[name=accepted]').check();
  await page.getByRole('button',{name:'Continue'}).click();await page.waitForURL('**/index.html');
  if(await page.evaluate(()=>sessionStorage.getItem('enrolled'))!=='yes')throw Error('Setup not completed');
  await page.evaluate(()=>sessionStorage.setItem('existing','yes'));await page.goto('http://customer.test/sign-in.html');
  await page.getByText('Google').click();await page.waitForURL('**/index.html');
  console.log('Google first-time setup and existing sign-in passed');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
