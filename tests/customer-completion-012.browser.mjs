import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {chromium} from 'playwright';
const bundle=await build({stdin:{contents:`import {renderMailbox} from './staging/customer-completion-012/mailbox.js';
window.mount=()=>renderMailbox(document.querySelector('main'),new AbortController().signal);`,
 resolveDir:process.cwd()},bundle:true,write:false,format:'iife',platform:'browser',
 plugins:[{name:'local-mail-fixture',setup(b){
  b.onResolve({filter:/^\.\/auth\.js$/},()=>({path:'fixture',namespace:'mail-fixture'}));
  b.onLoad({filter:/.*/,namespace:'mail-fixture'},()=>({contents:`
   let read=false,claimed=false;
   export async function request(route,body){
    if(route==='customer.mail-action.v1'){if(body.kind==='read')read=true;if(body.kind==='claim')claimed=true;return {};}
    return {messages:[{id:'fixture',subject:'Local message',body:'Local body',readAt:read?1:null,
     attachments:[{kind:'pearls',amount:5}],claimed}],hasMore:false};
   }`}));
 }}]});
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
 const page=await browser.newPage();await page.setContent('<main></main>');
 await page.addScriptTag({content:bundle.outputFiles[0].text});await page.evaluate(()=>window.mount());
 await page.getByText('Unread',{exact:true}).waitFor();
 await page.getByRole('button',{name:'Mark as read'}).click();await page.getByText('Read',{exact:true}).waitFor();
 await page.getByRole('button',{name:'Claim reward'}).click();await page.getByText('Rewards claimed').waitFor();
 assert.equal(await page.getByRole('button',{name:'Claim reward'}).count(),0);
 console.log('PASS: mailbox read and claim presentation');
}finally{await browser.close();}
