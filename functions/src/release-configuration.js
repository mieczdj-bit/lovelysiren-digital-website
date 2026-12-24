export const GATES=Object.freeze(['BASIC_IDENTITY_ENABLED','COMPANY_PUBLIC_ENROLLMENT_ENABLED','COMPANY_IDENTITY_ENABLED','COMPANY_LIFECYCLE_ENABLED','COMPANY_FEATURES_ENABLED','COMPANY_LINKS_ENABLED','PURCHASE_LINKS_ENABLED','COMPANY_PORTAL_ENABLED','COMPANY_ADMIN_ENABLED','COMPANY_PUBLIC_READ_ENABLED','COMPANY_REVIEWER_ACCESS_ENABLED']);
const evidence=['projectOwnership','iamAndInheritedGrants','rtaIsolation','identityPlatformAndMfa','policyPublication','budgetAndQuotas','rollbackRevision'];
const roles=['api','authGuard','admin','publicRead'];
const nonempty=s=>typeof s==='string'&&s.trim().length>=8&&!/replace|example|placeholder|todo/i.test(s);
function origin(s){
 try {const u=new URL(s);return u.protocol==='https:'&&u.origin===s&&!u.username&&!u.password&&!u.port&&!u.hostname.endsWith('.localhost')&&!/^\d/.test(u.hostname)&&u.hostname.includes('.')&&!u.hostname.includes('*');}catch{return false;}
}
function audience(s){
 try{const u=new URL(s);return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&!u.search&&!u.hash&&
  origin(u.origin)&&!s.endsWith('/');}catch{return false;}
}
export function validateReleaseConfig(c,{adminOnly=false,playerIdentityOnly=false}={}){
 const errors=[],check=(ok,msg)=>{if(!ok)errors.push(msg);};
 if(!c||typeof c!=='object'||Array.isArray(c))return ['Configuration object required'];
 check(c.projectId==='lovelysirendigital-4efeb','Unexpected company project');
 check(c.region==='us-central1'&&c.runtime==='nodejs22'&&c.database==='(default)'&&c.minInstances===0&&c.maxInstances===1,'Unexpected runtime or resource limits');
 const f=c.firebasePublic;
 check(f?.projectId===c.projectId&&f?.authDomain===c.projectId+'.firebaseapp.com'&&
  ['apiKey','appId'].every(k=>typeof f?.[k]==='string'&&f[k].length>8&&!/replace|example/i.test(f[k])),
  'Verified public Firebase web configuration required');
 const p=c.policies;
 check(p?.approved===true&&p.minimumAge===18&&['terms','privacy'].every(k=>{
  const d=p.documents?.[k],v=p[k+'Version'];
  return d?.status==='published'&&d.kind===(k==='terms'?'website-terms':'website-privacy')&&
   typeof v==='string'&&d.version===v&&/^\d{4}-\d{2}-\d{2}$/.test(d.effectiveDate||'')&&
   Number.isFinite(Date.parse(d.effectiveDate))&&Date.parse(d.effectiveDate)<=Date.now()&&
   /^[a-f0-9]{64}$/.test(d.sha256||'')&&d.url==='https://lovelysirendigital.com/'+(k==='terms'?'terms':'privacy')+'.html';
 }), 'Approved published policy records required');
 const accounts=roles.map(k=>c.serviceAccounts?.[k]);
 check(accounts.every(a=>typeof a==='string'&&/^[a-z][a-z0-9-]{4,28}[a-z0-9]@lovelysirendigital-4efeb\.iam\.gserviceaccount\.com$/.test(a))&&new Set(accounts).size===4,'Four distinct company runtime identities required');
 check(origin(c.adminOrigin),'Exact HTTPS admin origin required');
 for(const k of ['customerOrigins','publicOrigins'])check(Array.isArray(c[k])&&c[k].length>0&&c[k].every(origin)&&new Set(c[k]).size===c[k].length,'Exact HTTPS '+k+' required');
 check(Array.isArray(c.customerOrigins)&&!c.customerOrigins.includes(c.adminOrigin),'Admin origin must be separate');
 const callers=c.serviceCallers;
 // Administrator-only testing has no dependency on an RTA service identity.
 // An empty allowlist remains closed at the trusted-service boundary.
 const noCallers=(adminOnly||playerIdentityOnly)&&c.serviceAudience===null&&Array.isArray(callers)&&callers.length===0;
 check(noCallers||audience(c.serviceAudience),'Exact HTTPS service audience required');
 check(noCallers||Array.isArray(callers)&&callers.length>0&&callers.every(x=>x&&/^\d{6,30}$/.test(x.subject||'')&&typeof x.email==='string'&&/^[a-z][a-z0-9-]+@[a-z0-9.-]+\.iam\.gserviceaccount\.com$/.test(x.email)&&/^[a-z0-9-]{1,40}$/.test(x.product||''))&&new Set(callers.map(x=>x?.subject)).size===callers.length,'Reviewed unique service callers required');
 check(c.gates&&Object.keys(c.gates).length===GATES.length&&GATES.every(k=>c.gates[k]===false),'Initial release gates must all be false');
 for(const key of evidence)check(nonempty(c.reviewEvidence?.[key]),'Missing review evidence: '+key);
 return errors;
}

// Deployment configuration is inert until an independent, scoped activation
// authorization is supplied to the runtime. Never accept browser flags here.
export function permanentAdminReference(config,now=Date.now()){
 const a=config?.permanentAdministratorAuthorization;
 return a?.mode==='permanent'&&a.email==='lovelysirendigital@gmail.com'&&
  typeof a.reference==='string'&&/^[A-Za-z0-9._-]{8,100}$/.test(a.reference)&&
  Number.isSafeInteger(a.approvedAt)&&a.approvedAt>0&&a.approvedAt<=now
  ?a.reference:null;
}
export function publicEnrollmentReference(config,now=Date.now()){
 const a=config?.publicEnrollmentAuthorization;
 return a?.mode==='public-enrollment'&&typeof a.reference==='string'&&/^[A-Za-z0-9._-]{8,100}$/.test(a.reference)&&
  Number.isSafeInteger(a.approvedAt)&&a.approvedAt>0&&a.approvedAt<=now&&
  Array.isArray(a.gates)&&a.gates.length===2&&a.gates.includes('BASIC_IDENTITY_ENABLED')&&
  a.gates.includes('COMPANY_PUBLIC_ENROLLMENT_ENABLED')&&
  a.termsVersion===config?.policies?.termsVersion&&a.privacyVersion===config?.policies?.privacyVersion
  ?a.reference:null;
}
export const CONTROLLED_PLAYER_GATES=Object.freeze(['BASIC_IDENTITY_ENABLED','COMPANY_IDENTITY_ENABLED','COMPANY_LIFECYCLE_ENABLED']);
export function controlledPlayerReference(config,now=Date.now()){
 const a=config?.controlledPlayerAuthorization;
 return a?.mode==='controlled-accounts'&&typeof a.reference==='string'&&/^[A-Za-z0-9._-]{8,100}$/.test(a.reference)&&
  Number.isSafeInteger(a.approvedAt)&&a.approvedAt>0&&a.approvedAt<=now&&Array.isArray(a.gates)&&
  a.gates.length===CONTROLLED_PLAYER_GATES.length&&CONTROLLED_PLAYER_GATES.every(g=>a.gates.includes(g))?a.reference:null;
}

export function validateRuntimeActivation(env, now=Date.now(), {allowExpiredTemporary=false}={}){
 const requested=GATES.filter(k=>env[k]==='true');
 if(!requested.length)return [];
 let c;try{c=JSON.parse(env.COMPANY_RELEASE_CONFIG||'');}catch{return ['Reviewed release configuration required'];}
 const adminOnly=requested.length===1&&requested[0]==='COMPANY_ADMIN_ENABLED';
 // An independently approved admin gate may coexist with player identity gates.
 // This scope still excludes every trusted-service and public gate.
 const playerIdentityOnly=requested.every(k=>['BASIC_IDENTITY_ENABLED','COMPANY_PUBLIC_ENROLLMENT_ENABLED',
  'COMPANY_IDENTITY_ENABLED','COMPANY_LIFECYCLE_ENABLED','COMPANY_ADMIN_ENABLED'].includes(k));
 const errors=validateReleaseConfig(c,{adminOnly,playerIdentityOnly});
 const dependencies={
  COMPANY_PUBLIC_ENROLLMENT_ENABLED:['BASIC_IDENTITY_ENABLED'],
  COMPANY_LIFECYCLE_ENABLED:['COMPANY_IDENTITY_ENABLED'],
  COMPANY_FEATURES_ENABLED:['COMPANY_IDENTITY_ENABLED'],
  COMPANY_LINKS_ENABLED:['COMPANY_IDENTITY_ENABLED'],
  PURCHASE_LINKS_ENABLED:['COMPANY_IDENTITY_ENABLED'],
  COMPANY_REVIEWER_ACCESS_ENABLED:['COMPANY_IDENTITY_ENABLED','COMPANY_LINKS_ENABLED'],
  COMPANY_PORTAL_ENABLED:['COMPANY_IDENTITY_ENABLED','COMPANY_FEATURES_ENABLED','COMPANY_LIFECYCLE_ENABLED']
 };
 for(const gate of requested)for(const dependency of dependencies[gate]||[])
  if(!requested.includes(dependency))errors.push(gate+' requires '+dependency);
 if(requested.includes('COMPANY_REVIEWER_ACCESS_ENABLED')&&
  (c?.serviceAudience!=='https://us-central1-lovelysirendigital-4efeb.cloudfunctions.net/lovelysirenCompanyIdentityApi'||
   !Array.isArray(c.serviceCallers)||c.serviceCallers.filter(x=>x?.product==='rta').length!==1))
  errors.push('Reviewed RTA caller and company audience required for reviewer access');
 const permanent=permanentAdminReference(c,now);
 const publicEnrollment=publicEnrollmentReference(c,now);
 const controlled=controlledPlayerReference(c,now);
 if(c?.permanentAdministratorAuthorization&&!permanent)errors.push('Invalid permanent administrator authorization');
 if(c?.publicEnrollmentAuthorization&&!publicEnrollment)errors.push('Invalid public enrollment authorization');
 if(c?.controlledPlayerAuthorization&&!controlled)errors.push('Invalid controlled player authorization');
 if(permanent&&!requested.includes('COMPANY_ADMIN_ENABLED'))errors.push('Permanent administrator gate required');
 if(controlled&&CONTROLLED_PLAYER_GATES.some(k=>!requested.includes(k)))errors.push('Controlled player gates required');
 const temporary=requested.filter(k=>!(permanent&&k==='COMPANY_ADMIN_ENABLED')&&
  !(publicEnrollment&&k==='COMPANY_PUBLIC_ENROLLMENT_ENABLED')&&!(controlled&&CONTROLLED_PLAYER_GATES.includes(k)));
 const approval=c?.activationAuthorization;
 if(temporary.length&&(!approval||typeof approval.reference!=='string'||!nonempty(approval.reference)||
   !Number.isSafeInteger(approval.expiresAt)||(!allowExpiredTemporary&&approval.expiresAt<=now)||
   !Array.isArray(approval.gates)||temporary.some(k=>!approval.gates.includes(k))||
   permanent&&approval.gates.includes('COMPANY_ADMIN_ENABLED')))
  errors.push('Current scoped activation authorization required');
 const mapping={api:'ACCOUNT_API_SERVICE_ACCOUNT',authGuard:'ACCOUNT_AUTH_GUARD_SERVICE_ACCOUNT',admin:'COMPANY_ADMIN_SERVICE_ACCOUNT',publicRead:'COMPANY_PUBLIC_SERVICE_ACCOUNT'};
 for(const [role,key] of Object.entries(mapping))if(c?.serviceAccounts?.[role]!==env[key])errors.push('Runtime identity mismatch: '+role);
 if(c?.adminOrigin!==env.COMPANY_ADMIN_ORIGIN||JSON.stringify(c?.customerOrigins)!==env.BASIC_IDENTITY_ORIGINS||
   JSON.stringify(c?.publicOrigins)!==env.COMPANY_PUBLIC_ORIGINS||
   (c?.serviceAudience??null)!==(env.IDENTITY_SERVICE_AUDIENCE||null)||JSON.stringify(c?.serviceCallers)!==env.IDENTITY_SERVICE_CALLERS)
  errors.push('Runtime origin or caller configuration mismatch');
 return errors;
}

// Permanent administration survives expiry of independently approved player gates.
export function releaseGateEnabled(env,gate,now=Date.now()){
 if(!GATES.includes(gate)||env[gate]!=='true')return false;
 if(validateRuntimeActivation(env,now,{allowExpiredTemporary:true}).length)return false;
 const c=JSON.parse(env.COMPANY_RELEASE_CONFIG||'');
 if(gate==='COMPANY_ADMIN_ENABLED'&&permanentAdminReference(c,now))return true;
 if(gate==='COMPANY_PUBLIC_ENROLLMENT_ENABLED'&&publicEnrollmentReference(c,now))return true;
 if(CONTROLLED_PLAYER_GATES.includes(gate)&&controlledPlayerReference(c,now))return true;
 return Number.isSafeInteger(c.activationAuthorization?.expiresAt)&&c.activationAuthorization.expiresAt>now;
}
