import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {createHash} from 'node:crypto';
import {createGoogleBasicIdentity} from '../functions/src/google-basic-identity.js';
import {createAccountContext} from '../functions/src/company-context.js';
import {createCompanyLifecycle} from '../functions/src/company-lifecycle.js';
import {createAchievementSharing} from '../functions/src/achievement-sharing.js';
import {createCompanyFeatures} from '../functions/src/company-features.js';
import {createMembershipUpgrade} from '../functions/src/membership-upgrade.js';
import {createCustomerPortal} from '../functions/src/customer-portal.js';
import {createAdminAuth} from '../functions/src/admin-auth.js';
import {createAdminPortal} from '../functions/src/admin-portal.js';
if(process.env.FIRESTORE_EMULATOR_HOST!=='127.0.0.1:18080')throw Error('Isolated emulator required');
const require=createRequire(new URL('../functions/package.json',import.meta.url));
const {initializeApp}=require('firebase-admin/app'),{getFirestore}=require('firebase-admin/firestore');
const projectId='demo-lovelysiren-company',db=getFirestore(initializeApp({projectId}));
const hash=s=>createHash('sha256').update(s).digest('hex'),now=Date.now();
const policy={approved:true,minimumAge:18,termsVersion:'v1',privacyVersion:'v2',documents:{
 terms:{kind:'website-terms',status:'test-fixture',version:'v1',effectiveDate:'2026-01-01',sha256:'a'.repeat(64),url:'https://example.test/terms'},
 privacy:{kind:'website-privacy',status:'test-fixture',version:'v2',effectiveDate:'2026-01-01',sha256:'b'.repeat(64),url:'https://example.test/privacy'}}};
const users={player:'12345678901234567890',other:'22345678901234567890',admin:'32345678901234567890'};
const auth={verifyIdToken:async token=>{const uid=token.replace(':password','');if(!users[uid])throw Error();return {uid,sub:uid,aud:projectId,iss:'https://securetoken.google.com/'+projectId,email:uid+'@example.test',email_verified:true,auth_time:Math.floor(Date.now()/1000),firebase:{sign_in_provider:token.endsWith(':password')?'password':'google.com',identities:{'google.com':[users[uid]]}}}},
 getUser:async uid=>({uid,email:uid+'@example.test',emailVerified:true,providerData:[{providerId:'google.com',uid:users[uid]},{providerId:'password'}]}),deleteUser:async uid=>{delete users[uid]}};
await db.doc('accountControls/basicIdentity').set({enabled:true,mode:'controlled-test',policy});
await db.doc('accountControls/features').set({enabled:true,mode:'controlled-test',standardAvatars:['test-pearl'],premiumAvatars:{'test-shell':10},achievements:{'company.website-visit':{title:'Website visit',points:20}}});
for(const sub of Object.values(users))await db.doc('basicIdentityTestSubjects/'+hash('google.com:'+sub)).set({enabled:true,expiresAt:now+86400000});
const opts={firestore:db,auth,projectId,enabled:()=>true},basic=createGoogleBasicIdentity(opts);
for(const uid of ['player','other'])await basic({birthDate:'1990-01-01',accepted:true,termsVersion:'v1',privacyVersion:'v2'},uid);
const context=createAccountContext(opts),lifecycle=createCompanyLifecycle({...opts,context}),features=createCompanyFeatures({...opts,context,authorizeService:async()=>{throw Error()}});
const membership=createMembershipUpgrade(opts),sharing=createAchievementSharing({db,context,enabled:()=>true});
const portal=createCustomerPortal({...opts,context});
await features.claimStandard({avatarId:'test-pearl'},'player');await features.selectAvatar({avatarId:'test-pearl'},'player');await features.websiteVisit('player');
const account=(await portal.account('player')).lovelySirenId;
await db.doc('adminPermissions/admin').set({enabled:true,roles:['administrator'],sessionExpiresAt:now+86400000});
const sessionAuth=createAdminAuth({db,auth,projectId,enabled:()=>true,verifyProvider:()=>true,verifyMfa:()=>true,verifySessionFactor:()=>true});
const admin=createAdminPortal({db,sessionAuth,enabled:()=>true});
const session=await sessionAuth.start('admin');
const draft=await admin.save('mail',{data:{title:'Synthetic welcome',subject:'Welcome',body:'Local test message.',category:'General Announcement',audience:{kind:'all'},publishAt:now,expiresAt:now+86400000}},session.secret);
await admin.transition('mail',{id:draft.id,action:'publish',confirmed:true},session.secret);
const files={'/':'index.html','/portal.js':'portal.js','/portal.css':'portal.css','/client.js':'client.js'};
http.createServer(async(req,res)=>{
 const send=(s,d)=>{res.writeHead(s,{'content-type':'application/json','cache-control':'no-store'});res.end(JSON.stringify(d))};
 try{
 const path=new URL(req.url,'http://127.0.0.1:18768').pathname;
 if(req.method==='GET'&&files[path]){const f=files[path];res.writeHead(200,{'content-type':f.endsWith('html')?'text/html':f.endsWith('css')?'text/css':'text/javascript','cache-control':'no-store','x-robots-tag':'noindex'});res.end(await readFile(new URL('../staging/customer-portal/'+f,import.meta.url)));return;}
 if(req.method!=='POST'||req.headers.origin!=='http://127.0.0.1:18768'||!req.headers['content-type']?.startsWith('application/json'))return send(403,{error:'forbidden'});
 let raw='';for await(const c of req){raw+=c;if(raw.length>4096)return send(413,{error:'too-large'});}
 const body=JSON.parse(raw||'{}'),token=(req.headers.cookie||'').includes('test_session=player')?'player':null;
 if(path==='/local/login'){res.setHeader('set-cookie','test_session=player; HttpOnly; SameSite=Strict; Path=/');return send(200,{ok:true});}
 if(path==='/local/logout'){res.setHeader('set-cookie','test_session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0');return send(200,{ok:true});}
 if(!token)return send(401,{error:'sign-in-required'});
 const routes={'share-achievement':()=>sharing.create(token,body.key),'website-event':()=>features.websiteVisit(token,body.event,body.product),'features-page':()=>portal.featurePage(token,body.kind,body.after),'mail-action':()=>portal.mailAction(token,body.id,body.kind),'mail-page-action':()=>portal.mailPageAction(token,body.kind,body.after),'mail-bulk':()=>portal.mailBulk(token,body.ids,body.kind),account:()=>portal.account(token),mail:()=>portal.mailbox(token,body.after),releases:()=>portal.releases(body.product,body.after), 'mail-read':()=>portal.markRead(token,body.id),profile:()=>lifecycle.profile(body,token),'upgrade-prepare':()=>membership.prepare({accepted:body.accepted,termsVersion:'v1',privacyVersion:'v2'},token),'upgrade-complete':()=>membership.complete({grant:body.grant},token+':password'),select:()=>features.selectAvatar(body,token),standard:()=>features.claimStandard(body,token),redeem:()=>features.redeemAvatar(body,token),delete:()=>lifecycle.deleteAccount(body,token),resume:()=>lifecycle.resumeDeletion({operationId:body.operationId,secret:body.secret})};
 const action=routes[path.replace('/local/','')];if(!action)return send(404,{error:'not-found'});
 return send(200,await action());
 }catch(e){send(e.status||503,{error:e.code||'temporarily-unavailable'});}
}).listen(18768,'127.0.0.1',()=>console.log('Synthetic portal http://127.0.0.1:18768/'));
