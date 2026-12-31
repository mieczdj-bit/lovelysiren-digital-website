const {chromium}=require('playwright'),{build}=require('esbuild'),assert=require('node:assert/strict');
(async()=>{
 const result=await build({entryPoints:['staging/customer-completion-012/dashboard.js'],bundle:true,write:false,format:'iife',plugins:[{name:'fixture',setup(b){
 b.onResolve({filter:/^\.\/auth\.js$/},()=>({path:'auth',namespace:'fixture'}));
 b.onLoad({filter:/.*/,namespace:'fixture'},()=>({contents:`
 export function notifyProfileChanged(){}
 export async function request(route,body){if(route==='profile.update.v1'){localStorage.setItem('avatar',body.selectedAvatarId);return {};}return {capabilities:{},products:[],items:[],balance:0};}
 export function watchAccount(cb){
 const render=()=>{const mode=window.fixtureMode; if(mode==='out'||mode==='pending'){cb(mode==='pending'?{phase:'loading'}:null);return;}if(mode==='error'){cb({error:true});return;}
 const avatars=[{id:'cartoon-1',label:'Portrait',kind:'standard'},...(mode==='eligible'?Array.from({length:10},(_,i)=>({id:'road-'+(i+1),label:'RTA badge '+(i+1),kind:'game'})):[])];
 cb({state:{signedIn:true},profile:{displayName:'Fixture',avatars,selectedAvatarId:localStorage.getItem('avatar')||'cartoon-1'},signal:new AbortController().signal});};
 queueMicrotask(render);return {reload:async()=>render()};}
 `}));
 }}]});
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
 try{
 for(const width of [375,1440]){
 const page=await browser.newPage({viewport:{width,height:900}});
 await page.route('https://avatar.test/**',r=>{
 if(new URL(r.request().url()).pathname==='/bundle.js')return r.fulfill({contentType:'text/javascript',body:result.outputFiles[0].text});
 return r.fulfill({contentType:'text/html',body:'<div id="customer-dashboard"></div><script>window.fixtureMode=new URLSearchParams(location.search).get("mode")</script><script src="/bundle.js"></script>'});
 });
 for(const mode of ['out','pending','error','unlinked','ineligible','eligible']){
 await page.goto('https://avatar.test/account/?view=avatars&mode='+mode);
 if(['out','pending','error'].includes(mode)){if(mode==='out')await page.getByRole('link',{name:'Sign In',exact:true}).waitFor();else if(mode==='error')await page.getByText('Account information is temporarily unavailable.').waitFor();else await page.getByText('Loading your account…').waitFor();assert.equal(await page.locator('.lsd-avatar-tile').count(),0);}
 else {await page.getByRole('heading',{name:'My Avatars',exact:true}).first().waitFor();assert.equal(await page.locator('.lsd-avatar-tile').count(),mode==='eligible'?11:1);}
 if(mode==='eligible'){
 await page.getByRole('button',{name:'RTA badge 1',exact:false}).first().click();
 await page.waitForFunction(()=>localStorage.getItem('avatar')==='road-1');
 await page.reload();await page.locator('.lsd-avatar-tile[aria-pressed=true]').filter({hasText:'RTA badge 1'}).first().waitFor();
 }
 }
 await page.close();
 }
 console.log('My Avatars desktop/mobile signed-out, pending, failure, unlinked, ineligible, eligible and selection/reload fixtures PASS');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
