import assert from 'node:assert/strict';
const base='https://us-central1-lovelysirendigital-4efeb.cloudfunctions.net/lovelysirenCompanyIdentityApi/';
const now=Math.floor(Date.now()/1000),encode=x=>Buffer.from(JSON.stringify(x)).toString('base64url');
const claims={iss:'https://accounts.google.com',aud:base.slice(0,-1),sub:'115455960583015276235',iat:now,exp:now+3600};
const fake=patch=>encode({alg:'none',typ:'JWT'})+'.'+encode({...claims,...patch})+'.invalid';
for(const [label,patch] of [['invalid-signature',{}],['wrong-audience',{aud:'wrong'}],['wrong-subject',{sub:'123456'}],['expired',{iat:now-7200,exp:now-3600}]]){
 const r=await fetch(base+'service.auth-check.v1',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+fake(patch)},body:'{}',signal:AbortSignal.timeout(30000)});
 console.log(label,r.status);assert.equal(r.status,403);
}
