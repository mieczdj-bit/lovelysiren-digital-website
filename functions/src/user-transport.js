// Native requests have no browser Origin. Only these user operations may use
// that transport, and every handler still verifies a company Firebase token.
const nativeOperations=new Set([
 'identity.basic.v1','identity.resolve.v1','membership.prepare.v1','membership.complete.v1',
 'product.link.challenge.v1','profile.read.v1','profile.update.v1','policy.accept.v1',
 'registration.status.v1','registration.resend.v1','provider.google-prepare.v1','provider.google-complete.v1',
 'account.delete.v1','features.profile.v1','avatar.select.v1','avatar.standard.v1'
]);
export function userTransport({origin,cookie,method,authorization,path,origins}){
 if(origin)return Array.isArray(origins)&&origins.includes(origin)?'browser':null;
 if(cookie||method!=='POST'||!nativeOperations.has(path)||
    !/^Bearer [A-Za-z0-9_.-]{20,10000}$/.test(authorization||''))return null;
 return 'native';
}
