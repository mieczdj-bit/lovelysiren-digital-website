const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true});
 try{for(const width of [375,768,1440]){
  const p=await b.newPage({viewport:{width,height:900}}),errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.on('response',r=>{if(r.status()>=400&&r.url().startsWith('http://127.0.0.1:18769/'))errors.push(r.status()+' '+r.url());});
  const base='http://127.0.0.1:';
  for(const file of ['index.html','games/road-trip-arcade.html','about.html','studio.html','company.html','support.html','privacy.html','terms.html','delete-account.html','games/road-trip-arcade-privacy.html','account/index.html','account/sign-in.html','account/create.html','account/settings.html','account/forgot-password.html','account/verify-email.html','legal/website-terms/index.html','drafts/road-trip-arcade-privacy-012a.html']){
   const res=await p.goto(base+'18769/'+file);assert.ok(res.ok(),file);
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),file+' overflow');
  }
  await p.goto(base+'18768/');await p.getByRole('button',{name:'Sign in as test player'}).click();
  for(const section of ['Account Overview','My Games','My Purchases','Achievements','Game Statistics','Mailbox','My Avatars','Account Settings','Security and Privacy']){
   await p.getByRole('button',{name:section,exact:true}).click();
   await p.getByRole('heading',{name:section,exact:true}).waitFor();
  }
  await p.getByRole('button',{name:'Account Settings',exact:true}).click();
  const upgrade=p.getByRole('button',{name:'Review membership upgrade'});
  if(await upgrade.count()){
   await upgrade.click();await p.getByRole('checkbox',{name:/I accept/}).check();
   await p.getByRole('button',{name:'Confirm test upgrade'}).click();
   await p.getByText('Synthetic membership upgraded.').waitFor();
  }
  await p.getByRole('button',{name:'Sign out'}).click();
  await p.goto(base+'18767/admin/');await p.getByRole('button',{name:'Sign in as synthetic administrator'}).click();
  await p.getByRole('heading',{name:'Dashboard'}).waitFor();
  for(const name of ['Products','Mail Center','Version History','Achievements & Avatars']){
   await p.getByRole('button',{name,exact:true}).click();
   await p.locator('#content h2').waitFor();
  }
  await p.getByRole('button',{name:'Sign out'}).click();
  await p.getByRole('heading',{name:'Administrator sign-in'}).waitFor();
  assert.deepEqual(errors,[]);await p.close();console.log('PASS acceptance '+width);
 }}finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
