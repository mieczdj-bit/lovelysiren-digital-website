import assert from 'node:assert/strict';
// Read-only denial probes. No valid credentials or customer identifiers are supplied.
const base='https://us-central1-lovelysirendigital-4efeb.cloudfunctions.net/lovelysirenCompanyIdentityApi/';
const cases=[
 ['service.auth-check.v1',403],['product.link.complete.v1',403],
 ['statistics.ingest.v1',403],['features.ingest.v1',403],['ecosystem.game.v1',403],
 ['product.launch.v1',503],['purchase.apply.v1',503],['purchase.restore.v1',503],
 ['reviewer.access.v1',503],['customer.ecosystem-read.v1',403],['product.link.challenge.v1',403]
];
for(const [path,expected] of cases){
 const r=await fetch(base+path,{method:'POST',headers:{'Content-Type':'application/json'},body:'{}',signal:AbortSignal.timeout(30000)});
 console.log(path,r.status);
 assert.equal(r.status,expected,path);
}
