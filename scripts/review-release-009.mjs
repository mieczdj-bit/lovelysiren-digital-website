import {readFileSync,realpathSync} from 'node:fs';
import {relative,isAbsolute,sep} from 'node:path';
import {validateReleaseConfig,GATES} from '../functions/src/release-configuration.js';

const file=process.argv[2];
if(!file)throw Error('Supply the private review configuration path outside Git');
const path=realpathSync(file),rel=relative(realpathSync('.'),path);
if(!rel||(!rel.startsWith('..'+sep)&&rel!=='..'&&!isAbsolute(rel)))throw Error('Private configuration must remain outside Git');
const c=JSON.parse(readFileSync(path,'utf8'));
const errors=validateReleaseConfig(c);
if(c.activationAuthorization!=null)errors.push('Review draft must have no activation authorization');
if(!GATES.every(k=>c.gates?.[k]===false))errors.push('All gates must remain disabled in the draft');
if(c.reviewPlan?.publicEnrollment!==false)errors.push('Public enrollment must remain disabled');
console.log(JSON.stringify({status:errors.length?'review-incomplete':'review-ready',errors:[...new Set(errors)]},null,2));
if(errors.length)process.exitCode=1;