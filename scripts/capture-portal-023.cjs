const {chromium}=require('playwright'),fs=require('fs');
(async()=>{const b=await chromium.launch({channel:'chrome',headless:true});fs.mkdirSync('artifacts/release-002/customer',{recursive:true});
for(const [name,viewport] of [['desktop',{width:1440,height:900}],['tablet',{width:768,height:1024}],['mobile',{width:390,height:844}]]){
 const p=await b.newPage({viewport}),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto('http://127.0.0.1:18768/');
 await p.getByRole('button',{name:'Sign in as test player'}).click();
 for(const section of ['Account Overview','My Games','My Purchases','Achievements','Game Statistics','Mailbox','My Avatars','Account Settings','Security and Privacy']){
  await p.getByRole('button',{name:section,exact:true}).click();await p.getByRole('heading',{name:section,exact:true}).waitFor();
 }
 await p.getByRole('button',{name:'Mailbox',exact:true}).click();await p.getByText('Local test message.').waitFor();
 await p.screenshot({path:'artifacts/release-002/customer/'+name+'.png',fullPage:true});
 if(errors.length)throw Error(errors.join(','));if(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth))throw Error('overflow');
 await p.getByRole('button',{name:'Sign out'}).click();await p.getByRole('button',{name:'Sign in as test player'}).waitFor();await p.close();console.log(name+' passed');
}await b.close()})().catch(e=>{console.error(e);process.exitCode=1});
