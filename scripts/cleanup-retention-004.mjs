import {createRequire} from 'node:module';
import {pruneTemporaryRecords} from '../functions/src/retention.js';
const require=createRequire(new URL('../functions/package.json',import.meta.url));
const {initializeApp}=require('firebase-admin/app'),{getFirestore}=require('firebase-admin/firestore');
const args=process.argv.slice(2),project=args.find(a=>a.startsWith('--project='))?.slice(10);
const apply=args.includes('--apply'),approval=args.find(a=>a.startsWith('--approval='))?.slice(11);
const limitArg=args.find(a=>a.startsWith('--limit=')),limit=limitArg?Number(limitArg.slice(8)):100;
if(args.some(a=>!/^--(?:project=[a-z0-9-]+|limit=\d+|approval=[A-Za-z0-9._-]+|apply)$/.test(a))||
 !project||!Number.isInteger(limit)||limit<1||limit>200||apply&&!/^[A-Za-z0-9._-]{8,100}$/.test(approval||''))
 throw Error('Explicit project, bounded limit and approval reference for apply required');
if(process.env.FIRESTORE_EMULATOR_HOST&&(!project.startsWith('demo-')||!/^127\.0\.0\.1:\d+$/.test(process.env.FIRESTORE_EMULATOR_HOST)))
 throw Error('Emulator requires a demo project and loopback host');
if(!process.env.FIRESTORE_EMULATOR_HOST&&project.startsWith('demo-'))throw Error('Demo project requires emulator');
if(!process.env.FIRESTORE_EMULATOR_HOST&&project!=='lovelysirendigital-4efeb')
 throw Error('Only the reviewed company project is permitted');
const db=getFirestore(initializeApp({projectId:project}));
console.log(JSON.stringify(await pruneTemporaryRecords(db,{limit,dryRun:!apply}),null,2));
await db.terminate();
