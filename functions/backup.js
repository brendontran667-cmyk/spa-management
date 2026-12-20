import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { Timestamp, GeoPoint, DocumentReference } from 'firebase-admin/firestore';
export const roots=['spaflowTenants','spaflowMembers','spaflowTenantSecurity','spaflowFamilyBoxLinks','spaflowFamilyBoxRoutes','spaflowIntegrationState'];
const magic=Buffer.from('SPAFLOW1');
function encode(v){
 if(v instanceof Timestamp)return ['timestamp',v.seconds,v.nanoseconds];
 if(v instanceof GeoPoint)return ['geo',v.latitude,v.longitude];
 if(v instanceof DocumentReference)return ['ref',v.path];
 if(Buffer.isBuffer(v)||v instanceof Uint8Array)return ['bytes',Buffer.from(v).toString('base64')];
 if(v instanceof Date)return ['date',v.toISOString()];
 if(Array.isArray(v))return ['array',v.map(encode)];
 if(v&&typeof v==='object')return ['map',Object.entries(v).map(([k,x])=>[k,encode(x)])];
 return ['value',v];
}
function decode(v,db){
 const [type,a,b]=v;
 if(type==='timestamp')return new Timestamp(a,b);
 if(type==='geo')return new GeoPoint(a,b);
 if(type==='ref')return db.doc(a);
 if(type==='bytes')return Buffer.from(a,'base64');
 if(type==='date')return new Date(a);
 if(type==='array')return a.map(x=>decode(x,db));
 if(type==='map')return Object.fromEntries(a.map(([k,x])=>[k,decode(x,db)]));
 if(type==='value')return a;
 throw Error('Invalid backup value');
}
export function backupKey(s){
 if(typeof s!=='string'||! /^[A-Za-z0-9+/]{43}=$/.test(s))throw Error('A base64 32-byte backup key is required');
 const key=Buffer.from(s,'base64');if(key.length!==32)throw Error('Invalid key');return key;
}
export function seal(rows,key){
 const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',key,iv);
 const plain=Buffer.from(JSON.stringify(rows));if(plain.length>64*1024*1024)throw Error('Backup exceeds 64 MiB; use managed export');
 const ciphertext=Buffer.concat([cipher.update(plain),cipher.final()]);
 return Buffer.concat([magic,iv,cipher.getAuthTag(),ciphertext]);
}
export function openBackup(bytes,key){
 if(!bytes.subarray(0,magic.length).equals(magic))throw Error('Invalid backup');
 const at=magic.length,decipher=createDecipheriv('aes-256-gcm',key,bytes.subarray(at,at+12));
 decipher.setAuthTag(bytes.subarray(at+12,at+28));
 return JSON.parse(Buffer.concat([decipher.update(bytes.subarray(at+28)),decipher.final()]).toString('utf8'));
}
// Only SpaFlow-owned collections are traversed. A read-only transaction gives
// every query the same Firestore snapshot.
export async function collectBackup(db){
 return db.runTransaction(async tx=>{
  const rows=[];
  async function visit(collection){
   const snap=await tx.get(collection);
   for(const doc of snap.docs){
    rows.push({path:doc.ref.path,data:encode(doc.data())});
    if(rows.length>100000)throw Error('Backup document limit exceeded');
    if(collection.id==='spaflowTenants'){
     for(const sub of await doc.ref.listCollections())await visit(sub);
    }
   }
  }
  for(const root of roots)await visit(db.collection(root));
  return {format:1,createdAt:new Date().toISOString(),rows};
 },{readOnly:true});
}
export async function restoreBackup(db,archive,project){
 if(!/^demo-[a-z0-9-]+$/.test(project)||!/^127\.0\.0\.1:\d+$|^localhost:\d+$/.test(process.env.FIRESTORE_EMULATOR_HOST||''))throw Error('Restore requires a local demo emulator');
 if(archive?.format!==1||!Array.isArray(archive.rows))throw Error('Invalid archive');
 const seen=new Set();
 for(const row of archive.rows){
  const parts=String(row.path).split('/');
  if(parts.length<2||parts.length%2||!roots.includes(parts[0])||parts.some(x=>!x||x==='.'||x==='..')||seen.has(row.path)||parts.length>2&&parts[0]!=='spaflowTenants')throw Error('Invalid backup path');
  seen.add(row.path);
 }
 // Create only. Existing emulator data is never overwritten.
 for(let i=0;i<archive.rows.length;i+=400){
  const batch=db.batch();
  for(const row of archive.rows.slice(i,i+400))batch.create(db.doc(row.path),decode(row.data,db));
  await batch.commit();
 }
 return archive.rows.length;
}
