const {chromium}=require('playwright'),fs=require('fs');
(async()=>{const b=await chromium.launch({channel:'chrome',headless:true});fs.mkdirSync('artifacts/ecosystem-025',{recursive:true});
try{
for(const width of [390,768,1440]){
 if(process.argv.includes('--admin'))break;
 const p=await b.newPage({viewport:{width,height:900}}),errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto('http://127.0.0.1:18768/');await p.getByRole('button',{name:'Sign in as test player'}).click();
 await p.getByRole('button',{name:'Achievements',exact:true}).click();await p.getByRole('heading',{name:'Achievements',exact:true}).waitFor();
 await p.screenshot({path:'artifacts/ecosystem-025/customer-'+width+'.png',fullPage:true});
 await p.getByRole('button',{name:'Mailbox',exact:true}).click();await p.getByRole('heading',{name:'Mailbox',exact:true}).waitFor();
 await p.getByRole('button',{name:'My Avatars',exact:true}).click();await p.getByRole('heading',{name:'My Avatars',exact:true}).waitFor();
 if(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth)||errors.length)throw Error('Customer layout: '+errors);
 await p.close();console.log('PASS customer '+width);
}
if(!process.argv.includes('--admin'))return;
for(const width of [390,768,1440]){
 const p=await b.newPage({viewport:{width,height:900}}),errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto('http://127.0.0.1:18767/');await p.getByRole('button',{name:'Sign in as synthetic administrator'}).click();
 await p.getByRole('button',{name:'Mail Center'}).click();await p.getByRole('heading',{name:'Mail Center'}).waitFor();
 await p.screenshot({path:'artifacts/ecosystem-025/admin-'+width+'.png',fullPage:true});
 await p.getByRole('button',{name:'Achievements & Avatars'}).click();await p.getByRole('heading',{name:'Achievement and Avatar Catalog'}).waitFor();
 if(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth)||errors.length)throw Error('Admin layout: '+errors);
 await p.close();console.log('PASS admin '+width);
}
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
