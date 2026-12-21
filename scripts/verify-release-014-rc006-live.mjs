// Safe negative checks only. No user or service credentials are accepted.
if(process.argv[2]!=='--run')throw Error('Explicit --run required');
const base='https://us-central1-lovelysirendigital-4efeb.cloudfunctions.net/lovelysirenCompanyIdentityApi/';
const encode=x=>Buffer.from(JSON.stringify(x)).toString('base64url');
const now=Math.floor(Date.now()/1000);
const claims={iss:'https://accounts.google.com',aud:base.slice(0,-1),sub:'115455960583015276235',iat:now,exp:now+3600};
const fake=patch=>encode({alg:'none',typ:'JWT'})+'.'+encode({...claims,...patch})+'.invalid';
const cases=[
 ['missing','service.auth-check.v1',{},403],
 ['invalid signature','service.auth-check.v1',{Authorization:'Bearer '+fake({})},403],
 ['forged audience','service.auth-check.v1',{Authorization:'Bearer '+fake({aud:'wrong'})},403],
 ['forged subject','service.auth-check.v1',{Authorization:'Bearer '+fake({sub:'123456'})},403],
 ['forged expired','service.auth-check.v1',{Authorization:'Bearer '+fake({iat:now-7200,exp:now-3600})},403],
 ['browser origin','service.auth-check.v1',{Origin:'https://account.lovelysirendigital.com'},403],
 ...['product.link.complete.v1','statistics.ingest.v1','features.ingest.v1','product.launch.v1',
  'reviewer.access.v1','purchase.apply.v1','purchase.restore.v1'].map(p=>[p,p,{},503])
];
for(const [label,path,headers,expected] of cases){
 const r=await fetch(base+path,{method:'POST',headers:{'Content-Type':'application/json',...headers},
  body:'{}',signal:AbortSignal.timeout(30000)});
 console.log(JSON.stringify({label,status:r.status,expected}));
 if(r.status!==expected)process.exitCode=1;
}
