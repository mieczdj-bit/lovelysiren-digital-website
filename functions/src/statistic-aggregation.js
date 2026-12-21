import {AccountError} from './accounts.js';
import catalog from './rta-statistics-v1.json' with {type:'json'};

const fail=(status,code)=>{throw new AccountError(status,code);};
export const RTA_STATISTICS=Object.freeze(Object.fromEntries(catalog.statistics.map(s=>[s.id,s])));
const states=new Set('AL AK AZ AR CA CO CT DE FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY'.split(' '));

// Only trusted, linked product backends submit these events. Definitions come from
// the reviewed catalog, never from the caller. Distinct values are retained for union.
export function aggregateStatistic(definition,previous,input){
 const mode=definition?.aggregation;
 if(!['sum-deduplicated-event-deltas','maximum','set-union-US-state-code','distinct-qualifying-values'].includes(mode))fail(403,'stat-unapproved');
 if(previous&&previous.aggregation&&previous.aggregation!==mode)fail(409,'stat-review-required');
 const old=previous?.value??0;
 if(!Number.isSafeInteger(old)||old<0)fail(409,'stat-review-required');
 if(mode==='sum-deduplicated-event-deltas'||mode==='maximum'){
  if(!Number.isSafeInteger(input.value)||input.value<0||input.value>1000000||input.values!==undefined)fail(400,'invalid-input');
  const value=mode==='maximum'?Math.max(old,input.value):old+input.value;
  if(!Number.isSafeInteger(value))fail(409,'stat-overflow');
  return {aggregation:mode,value};
 }
 const allowed=mode==='set-union-US-state-code'?states:new Set(definition.allowedValues||[]);
 if(!allowed.size||allowed.size>500||!Array.isArray(input.values)||!input.values.length||input.values.length>100||input.value!==undefined||
  input.values.some(v=>typeof v!=='string'||!allowed.has(v)))fail(400,'invalid-input');
 const prior=previous?.values??[];
 if(!Array.isArray(prior)||prior.some(v=>!allowed.has(v))||old!==prior.length)fail(409,'stat-review-required');
 const values=[...new Set([...prior,...input.values])].sort();
 return {aggregation:mode,value:values.length,values};
}
