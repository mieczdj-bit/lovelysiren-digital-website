// Independent, opt-in authorization. Neither scope authorizes game ingestion.
export function customerActivityAllowed(env, identityEnabled, scope, now=Date.now()){
 if(!identityEnabled())return false;
 const scopes={
  achievements:['COMPANY_CUSTOMER_WEBSITE_ACHIEVEMENTS_ENABLED','customerWebsiteAchievementsAuthorization','website-events-v1'],
  mailbox:['COMPANY_CUSTOMER_MAILBOX_ENABLED','customerMailboxAuthorization','self-mailbox-v1']
 };
 if(!Object.hasOwn(scopes,scope))return false;
 const [flag,key,mode]=scopes[scope];
 if(env[flag]!=='true')return false;
 let config;try{config=JSON.parse(env.COMPANY_RELEASE_CONFIG||'');}catch{return false;}
 const a=config[key];
 return a?.mode===mode&&typeof a.reference==='string'&&/^[A-Za-z0-9._-]{8,100}$/.test(a.reference)&&
  Number.isSafeInteger(a.approvedAt)&&a.approvedAt>0&&a.approvedAt<=now;
}
