// Read-only aggregate audit. Never print customer or staff identifiers.
import { initializeApp, applicationDefault } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { audit } from './workforce.js';
initializeApp({credential:applicationDefault(),projectId:'tn-spa-bmt-667'});
const db=getFirestore();
const tenants=await db.collection('spaflowTenants').get();
const totals={tenants:tenants.size,records:0,orphanBookings:0,completedWithoutEarnings:0,unclassifiedStaff:0};
for(const tenant of tenants.docs){
 const rows=await tenant.ref.collection('records').get();
 const all=Object.fromEntries(['customers','services','staff','bookings','earnings','attendance','payroll'].map(k=>[k,[]]));
 for(const r of rows.docs){const d=r.data();if(all[d.kind])all[d.kind].push({id:r.id,...d.data});}
 const result=audit(all);totals.records+=rows.size;
 for(const k of Object.keys(result))totals[k]+=result[k];
}
console.log('SpaFlow read-only aggregate audit:',JSON.stringify(totals));
