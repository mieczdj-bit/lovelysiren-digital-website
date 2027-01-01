const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
(async()=>{
 const directory=process.env.GOOGLE_LAUNCH_PRIVATE_DIR;
 const candidate=path.join(directory,'candidate');
 const manifest=JSON.parse(fs.readFileSync(path.join(directory,'candidate-manifest.json')));
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
 try{
 for(const width of [375,1440]){
 const context=await browser.newContext({viewport:{width,height:900}});
 const page=await context.newPage(),requests=[],errors=[];
 page.on('request',r=>requests.push(r.url()));page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',async route=>{
  const url=new URL(route.request().url()),p=url.pathname;
  if(p==='/account/google-auth-adapter.js')return route.fulfill({contentType:'text/javascript',body:`
   let callback;
   function state(){const value=sessionStorage.getItem('google-test');return value?{kind:'signed-in',user:{displayName:'<img src=x onerror=alert(1)>',email:'own@example.test',emailVerified:true}}:{kind:'signed-out'};}
   export function observe(fn){callback=fn;setTimeout(()=>fn(state()),20);return ()=>{};}
   export async function login(){if(window.loginError)throw {code:window.loginError};sessionStorage.setItem('google-test','signed');callback(state());}
   export async function logout(){sessionStorage.removeItem('google-test');callback({kind:'signed-out'});}
  `});
  let file;
  if(url.hostname==='account.lovelysirendigital.com')file=path.join(candidate,p==='/account/'?'account/index.html':p.slice(1));
  else if(url.hostname==='lovelysirendigital.com')file=path.join(process.cwd(),p==='/'?'index.html':p.slice(1));
  if(file&&fs.existsSync(file)){
   const type=file.endsWith('.js')?'text/javascript':file.endsWith('.css')?'text/css':file.endsWith('.svg')?'image/svg+xml':'text/html';
   return route.fulfill({contentType:type,body:fs.readFileSync(file)});
  }
  return route.fulfill({status:404,body:''});
 });
 await page.goto('https://account.lovelysirendigital.com/account/');
 await page.getByText('Sign in with your Google account.',{exact:true}).waitFor();
 assert.equal(await page.locator('#google-profile').isVisible(),false);
 await page.getByRole('button',{name:'Continue with Google'}).click();
 await page.getByText('Signed in with Google.',{exact:true}).waitFor();
 assert.equal(await page.locator('#google-email').textContent(),'own@example.test');
 assert.equal(await page.locator('#google-name img').count(),0);
 await page.reload();await page.getByText('Signed in with Google.',{exact:true}).waitFor();
 await page.getByRole('button',{name:'Sign Out',exact:true}).click();
 await page.getByText('Sign in with your Google account.',{exact:true}).waitFor();
 assert.equal(await page.locator('#google-email').textContent(),'');
 for(const [code,text] of [['auth/popup-blocked','Allow the Google sign-in popup and try again.'],['auth/network-request-failed','Could not reach Google. Check your connection and try again.']]){
  await page.evaluate(c=>window.loginError=c,code);await page.getByRole('button',{name:'Continue with Google'}).click();await page.getByText(text,{exact:true}).waitFor();
 }
 for(const url of Object.keys(manifest.paths).filter(p=>p.endsWith('.html')&&!p.includes('session-bridge'))){
  await page.goto('https://account.lovelysirendigital.com'+url);
  await page.getByRole('heading',{name:'Google sign-in',exact:true}).waitFor();
  assert.equal(await page.locator('input[type=password],input[type=date],form').count(),0);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 }
 await page.goto('https://lovelysirendigital.com/');
 await page.locator('.account summary').click();
 assert.equal(await page.locator('.account-list a').count(),1);
 assert.equal(await page.locator('.account-list a').textContent(),'Continue with Google');
 assert.equal(await page.locator('iframe').count(),0);
 assert.equal(requests.some(url=>/api\/company|identity\.resolve|membership\.|purchase\.recognize|customer\.ecosystem|session-bridge/.test(url)),false);
 assert.deepEqual(errors,[]);
 await context.close();console.log(width+'px Google-only sign-in/out/reload, errors, legacy entry and public nav PASS');
 }
 // Real adapter stays limited to Firebase Authentication.
 const adapter=fs.readFileSync('launch/google-auth-adapter.js','utf8');
 assert.equal(/fetch\(|firestore|identity\.resolve|membership|purchase|enroll/i.test(adapter),false);
 console.log('No application membership/commerce dependency in adapter PASS');
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
