const {chromium}=require('playwright');
const {build}=require('esbuild');
const path=require('node:path');
(async()=>{
 const root=path.join(__dirname,'../staging/customer-completion-012');
 const result=await build({stdin:{contents:"import {installDeletion} from './deletion.js'; window.installTestDeletion=()=>installDeletion({profile:{deletionAllowed:true}});",
  resolveDir:root},bundle:true,write:false,format:'iife',
  plugins:[{name:'test-auth',setup(b){
   b.onResolve({filter:/^firebase\/auth$/},()=>({path:'firebase-auth',namespace:'mock'}));
   b.onResolve({filter:/^\.\/auth\.js$/},()=>({path:'account-auth',namespace:'mock'}));
   b.onLoad({filter:/.*/,namespace:'mock'},args=>({contents:args.path==='firebase-auth'?
    `export class GoogleAuthProvider{};export const EmailAuthProvider={credential:(email,password)=>({password})};
     export async function reauthenticateWithCredential(u,c){if(c.password!=='correct-test-password')throw Error();}
     export async function reauthenticateWithPopup(){};
     export async function signOut(auth){auth.currentUser=null;sessionStorage.setItem('test-signed-out','yes');}`:
    `export const auth={currentUser:{uid:'test',email:'test@example.test',getIdTokenResult:async()=>({signInProvider:'password'}),getIdToken:async()=>''}};
     export async function request(route){if(route!=='account.delete.v1')throw Error();return {operationId:'test',secret:'test'};}`,
    loader:'js'}));
  }}]});
 const browser=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{})});
 try{
  const page=await browser.newPage();
  await page.route('http://customer.test/**',route=>{
   const p=new URL(route.request().url()).pathname;
   if(p==='/api/company/account.delete-resume.v1')return route.fulfill({json:{state:'completed'}});
   if(p==='/bundle.js')return route.fulfill({contentType:'text/javascript',body:result.outputFiles[0].text});
   if(p==='/account/sign-in.html')return route.fulfill({contentType:'text/html',body:'Signed out'});
   return route.fulfill({contentType:'text/html',body:'<main class="lsd-settings"><section class="account-card"></section></main><script src="/bundle.js"></script>'});
  });
  // Invoke the bundled installer through an explicit test entry.
  await page.goto('http://customer.test/');
  await page.evaluate(()=>window.installTestDeletion());
  await page.getByRole('button',{name:'Delete account',exact:true}).click();
  await page.getByLabel('Current password').fill('wrong');
  await page.getByRole('checkbox').check();
  await page.getByRole('button',{name:'Permanently delete account'}).click();
  await page.getByText('Unable to verify sign-in. Please try again.').waitFor();
  await page.getByLabel('Current password').fill('correct-test-password');
  await page.getByRole('button',{name:'Permanently delete account'}).click();
  await page.waitForURL('http://customer.test/account/sign-in.html');
  const state=await page.evaluate(()=>({signedOut:sessionStorage.getItem('test-signed-out'),pending:sessionStorage.getItem('lsd-deletion-resume-v1')}));
  if(state.signedOut!=='yes'||state.pending!==null)throw Error('Sign-out or cleanup missing');
  console.log('Customer deletion confirmation and sign-out passed');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
