const {chromium}=require('playwright'),fs=require('node:fs'),assert=require('node:assert/strict'),crypto=require('node:crypto');
(async()=>{
 const bytes=fs.readFileSync(process.env.LSD_DASHBOARD_CANDIDATE);
 assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),'f2509dc16b7eb471a66476a25c453766841b4d43b871f961fc3827ca526683e0');
 let bundle=bytes.toString();
 const observer='function ii(onChange=()=>{}) {',request='async function L(n,e={},t){';
 assert.equal(bundle.split(observer).length,2);assert.equal(bundle.split(request).length,2);
 bundle=bundle.replace(observer,observer+'return window.fixtureSession(onChange);').replace(request,request+'return window.fixtureRequest(n,e);');
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
 try{
 for(const width of [375,1440]){
 const page=await browser.newPage({viewport:{width,height:900}});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(()=>{
 window.fixtureRequest=async(route,body)=>{if(route==='profile.update.v1')localStorage.setItem('avatar',body.selectedAvatarId);return {capabilities:{},items:[],products:[],balance:0};};
 window.fixtureSession=callback=>{
 const render=()=>{const mode=new URLSearchParams(location.search).get('mode');
 if(mode==='out'){callback({phase:'signed-out'});return;}
 if(mode==='pending'){callback({phase:'loading'});return;}
 if(mode==='error'){callback({phase:'error',error:true});return;}
 const avatars=[{id:'cartoon-1',label:'Portrait',kind:'standard'},...(mode==='eligible'?Array.from({length:10},(_,i)=>({id:'road-'+(i+1),label:'RTA badge '+(i+1),kind:'game'})):[])];
 callback({state:{signedIn:true},profile:{displayName:'Fixture',avatars,selectedAvatarId:localStorage.getItem('avatar')||'cartoon-1'},signal:new AbortController().signal});};
 queueMicrotask(render);return {reload:async()=>render()};};
 });
 await page.route('https://candidate.test/**',r=>new URL(r.request().url()).pathname==='/bundle.js'?r.fulfill({contentType:'text/javascript',body:bundle}):r.fulfill({contentType:'text/html',body:'<meta charset=utf-8><div id="customer-dashboard"></div><script src="/bundle.js"></script>'}));
 for(const mode of ['out','pending','error','unlinked','ineligible','eligible']){
 await page.goto('https://candidate.test/account/?view=avatars&mode='+mode);
 if(mode==='out')await page.getByRole('link',{name:'Sign In',exact:true}).waitFor();
 else if(mode==='pending')await page.getByText('Loading your account…').waitFor();
 else if(mode==='error'){await page.getByRole('button',{name:'Try again'}).waitFor();assert.equal(await page.getByRole('link',{name:'Sign In',exact:true}).count(),0);}
 else{await page.locator('h2').filter({hasText:'My Avatars'}).waitFor();assert.equal(await page.locator('.lsd-avatar-tile').count(),mode==='eligible'?11:1);}
 if(mode==='eligible'){
 await page.locator('.lsd-avatar-tile').filter({hasText:'RTA badge 1'}).first().click();
 await page.waitForFunction(()=>localStorage.getItem('avatar')==='road-1');
 await page.reload();await page.locator('[aria-pressed=true]').filter({hasText:'RTA badge 1'}).waitFor();
 }
 }
 assert.deepEqual(errors,[]);await page.close();
 }
 console.log('Pinned compiled dashboard mobile/desktop all six states and avatar selection/reload PASS; Auth/API seam fixtures only');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
