import {AdminError} from './admin-portal.js';
// Deliberately unexported from the deployed functions entry point.
// Mount only after the admin host, origin and runtime identity are approved.
export function createAdminSessionHandler({sessionAuth,allowedOrigin}){
 return async (req,res)=>{
  res.set('Cache-Control','no-store');res.set('X-Content-Type-Options','nosniff');
  try{
   if(!allowedOrigin||req.get('Origin')!==allowedOrigin||req.method!=='POST'||!req.is('application/json')||req.rawBody?.length>1024)throw new AdminError(403,'not-authorized');
   const path=req.path.replace(/^\/admin\/api\//,'').replace(/^\/+|\/+$/g,'');
   const cookie=(req.get('Cookie')||'').split('; ').find(v=>v.startsWith('__session='))?.slice('__session='.length)||'';
   if(path==='auth-failed'){await sessionAuth.failed('');return res.json({ok:true});}
   if(path==='logout'){await sessionAuth.logout(cookie);res.set('Set-Cookie','__session=; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=0');return res.json({ok:true});}
   const bearer=req.get('Authorization')||'';
   if(!/^Bearer [A-Za-z0-9_.-]{20,10000}$/.test(bearer))throw new AdminError(401,'sign-in-required');
   if(path==='eligibility')return res.json(await sessionAuth.eligibility(bearer.slice(7)));
   if(path==='mfa-permission')return res.json(await sessionAuth.enrollmentPermission(bearer.slice(7),req.body?.phoneNumber));
   if(path!=='session')throw new AdminError(404,'not-found');
   const session=await sessionAuth.start(bearer.slice(7));
   res.set('Set-Cookie',`__session=${session.secret}; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=${Math.max(0,Math.floor((session.expiresAt-Date.now())/1000))}`);
   return res.json({expiresAt:session.expiresAt});
  }catch(e){
   if(req.method==='POST'&&allowedOrigin&&req.get('Origin')===allowedOrigin&&req.path.replace(/^\/admin\/api\//,'').replace(/^\/+|\/+$/g,'')==='session'){
    try{await sessionAuth.failed((req.get('Authorization')||'').replace(/^Bearer /,''));}catch{}
   }
   return res.status(e instanceof AdminError?e.status:503).json({error:e instanceof AdminError?e.code:'temporarily-unavailable'});
  }
 };
}
