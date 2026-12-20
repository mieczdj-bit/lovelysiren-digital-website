const {chromium}=require('playwright');
const {readFileSync}=require('node:fs');
const path=require('node:path');
const source=readFileSync(path.join(__dirname,'../admin-local/portal.js'),'utf8').replaceAll('\r','');
const start=source.indexOf('if(isMail){\n field(form,');
const end=source.indexOf('\nelse{field(form,',start);
if(start<0||end<0)throw Error('Mail form source changed');
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{})});
 try{
  const page=await browser.newPage();await page.setContent('<form></form>');
  const result=await page.evaluate(code=>{
   const form=document.querySelector('form'),categories=['General'],isMail=true;
   function field(form,label,name,value='',type='text',options){
    const wrap=document.createElement('label'),n=document.createElement(options?'select':type==='textarea'?'textarea':'input');
    n.name=name;if(!options&&type!=='textarea')n.type=type;
    if(options)for(const [v,t] of options){const o=document.createElement('option');o.value=v;o.textContent=t;n.append(o);}
    n.value=value;wrap.append(n);form.append(wrap);return n;
   }
   new Function('form','categories','isMail','field',code)(form,categories,isMail,field);
   const audience=form.elements.audience,names=['accountId','products','skus','from','to'],checks=[];
   for(const [kind,expected] of [['all',[]],['account',['accountId']],['products',['products']],['entitlements',['skus']],['created',['from','to']]]){
    audience.value=kind;audience.dispatchEvent(new Event('change'));
    checks.push(names.every(n=>(form.elements[n].parentElement.style.display!=='none')===expected.includes(n)&&form.elements[n].required===expected.includes(n)));
   }
   return {checks,accountImmediatelyAfterAudience:audience.parentElement.nextElementSibling===form.elements.accountId.parentElement};
  },source.slice(start,end));
  if(!result.checks.every(Boolean)||!result.accountImmediatelyAfterAudience)throw Error(JSON.stringify(result));
  console.log('Mail audience fields passed');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
