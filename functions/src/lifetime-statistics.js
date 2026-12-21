import {createHash} from 'node:crypto';
import {AccountError} from './accounts.js';
import {assertEcosystemAccess} from './ecosystem-access.js';
import {serviceControlAllowed} from './service-control.js';
import {aggregateStatistic,RTA_STATISTICS} from './statistic-aggregation.js';
const hash=s=>createHash('sha256').update(s).digest('hex');
const fail=(s,c)=>{throw new AccountError(s,c);};

export function createLifetimeStatistics({firestore:db,authorizeService,enabled=()=>false,clock=Date.now}){
 return async(input,authorization)=>{
  if(!enabled())fail(503,'not-ready');
  const service=await authorizeService(authorization);
  if(!input||Array.isArray(input)||Object.keys(input).some(k=>!['lovelySirenId','eventId','statId','value','values'].includes(k))||
   !/^lsid_[0-9a-f-]{36}$/.test(input.lovelySirenId||'')||typeof input.eventId!=='string'||
   !/^[a-z0-9][a-z0-9._-]{0,63}$/.test(input.eventId)||typeof input.statId!=='string'||service.product!=='rta'||!Object.hasOwn(RTA_STATISTICS,input.statId))fail(400,'invalid-input');
  const id=input.lovelySirenId,definition=RTA_STATISTICS[input.statId],key='rta.lifetime.'+input.statId;
  const eventHash=hash(id+':rta:lifetime:'+input.eventId),fingerprint=hash(JSON.stringify([input.statId,input.value??null,input.values??null]));
  return db.runTransaction(async tx=>{
   const [control,identity,owner,event,prior]=await tx.getAll(db.doc('accountControls/features'),db.doc('lovelySirenIdentities/'+id),
    db.doc('companyProductOwners/'+hash('rta:'+id)),db.doc('companyEventRecords/'+eventHash),db.doc('companyStatisticRecords/'+hash(id+':'+key)));
   const cfg=control.data();if(!serviceControlAllowed(cfg,clock())||!cfg.products?.includes('rta'))fail(503,'not-ready');
   if(!['basic','full'].includes(identity.data()?.membership)||owner.data()?.lsid!==id)fail(403,'product-not-linked');
   assertEcosystemAccess(identity.data(),'statistics');
   if(event.exists){if(event.data().fingerprint!==fingerprint)fail(409,'event-conflict');return {duplicate:true,value:prior.data()?.value??null};}
   const result=aggregateStatistic(definition,prior.data(),input);
   tx.set(prior.ref,{lsid:id,key,statId:input.statId,...result});
   tx.create(event.ref,{lsid:id,fingerprint});return {duplicate:false,value:result.value};
  });
 };
}
