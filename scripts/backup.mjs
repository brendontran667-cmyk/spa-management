import { createRequire } from 'node:module';
const require=createRequire(new URL('../functions/package.json',import.meta.url));
const { initializeApp, applicationDefault }=require('firebase-admin/app');
const { getFirestore }=require('firebase-admin/firestore');
import { readFileSync, writeFileSync } from 'node:fs';
import { backupKey, seal, openBackup, collectBackup, restoreBackup } from '../functions/backup.js';
const [action,project,file]=process.argv.slice(2);
if(!['export','restore','verify'].includes(action)||!project||!file)throw Error('Usage: backup.mjs export|restore|verify PROJECT FILE');
if(action!=='verify'&&(!/^demo-[a-z0-9-]+$/.test(project)||!/^((127\.0\.0\.1)|(localhost)):\d+$/.test(process.env.FIRESTORE_EMULATOR_HOST||'')))throw Error('Direct export and restore are emulator-only');
const key=backupKey(process.env.SPAFLOW_BACKUP_KEY);
if(action==='verify'){
 const archive=openBackup(readFileSync(file),key);
 if(archive.format!==1||!Array.isArray(archive.rows))throw Error('Invalid archive');
 console.log(JSON.stringify({action,documents:archive.rows.length}));
 process.exit(0);
}
initializeApp({projectId:project,...(process.env.FIRESTORE_EMULATOR_HOST?{}:{credential:applicationDefault()})});
const db=getFirestore();
if(action==='export'){
 const archive=await collectBackup(db);
 writeFileSync(file,seal(archive,key),{mode:0o600,flag:'wx'});
 console.log(JSON.stringify({action,documents:archive.rows.length}));
}else{
 const count=await restoreBackup(db,openBackup(readFileSync(file),key),project);
 console.log(JSON.stringify({action,documents:count}));
}
