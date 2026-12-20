export function nameKey(name){
 return String(name||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d').replace(/Đ/g,'D').toLowerCase().trim();
}
export function customerIndex(c){
 return {nameKey:nameKey(c.name),birthKey:/^\d{4}-\d{2}-\d{2}$/.test(c.birthDate||'')?c.birthDate.slice(5):''};
}
export function birthdayKeys(today){
 const keys=new Set();
 for(let i=0;i<=7;i++){
  const d=new Date(today+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+i);keys.add(d.toISOString().slice(5,10));
  if(d.getUTCMonth()===1&&d.getUTCDate()===28&&new Date(Date.UTC(d.getUTCFullYear(),2,0)).getUTCDate()===28)keys.add('02-29');
 }
 return [...keys];
}
export function uniqueDocs(docs){return [...new Map(docs.map(d=>[d.ref.path,d])).values()]}
export async function bookingCustomers(reader,records,bookings){
 const ids=[...new Set(bookings.map(b=>b.customerId).filter(id=>typeof id==='string'&&/^[a-f0-9-]{36}$/.test(id)))];
 if(!ids.length)return [];
 const refs=ids.map(id=>records.doc(id));
 const docs=await reader.getAll(...refs);
 return docs.filter(d=>d.exists&&d.data().kind==='customers');
}
// Migrate one bounded page per invocation. New customer writes already carry
// the index fields, so transaction retries safely handle concurrent edits.
export async function migrateDirectory(db,FieldPath){
 const state=db.doc('spaflowIntegrationState/directory');
 await db.runTransaction(async tx=>{
  const checkpoint=await tx.get(state),c=checkpoint.data()||{};
  let tenant=c.activeTenant;
  if(!tenant){
   let q=db.collection('spaflowTenants').orderBy(FieldPath.documentId()).limit(1);
   if(c.lastTenant)q=q.startAfter(c.lastTenant);
   const next=await tx.get(q);if(next.empty)return;
   tenant=next.docs[0].id;
   if(next.docs[0].data().directoryReady){tx.set(state,{lastTenant:tenant,activeTenant:null,after:null});return}
  }
  const ref=db.doc('spaflowTenants/'+tenant);
  let q=ref.collection('records').where('kind','==','customers').orderBy(FieldPath.documentId()).limit(100);
  if(c.after)q=q.startAfter(c.after);
  const [page,tenantSnap]=await Promise.all([tx.get(q),tx.get(ref)]);
  for(const doc of page.docs){
   const value=customerIndex(doc.data().data);
   tx.update(doc.ref,{'data.nameKey':value.nameKey,'data.birthKey':value.birthKey});
  }
  if(page.size<100){
   tx.update(ref,{directoryReady:true,revision:(tenantSnap.data().revision||0)+1});
   tx.set(state,{lastTenant:tenant,activeTenant:null,after:null});
  }else tx.set(state,{lastTenant:c.lastTenant||null,activeTenant:tenant,after:page.docs.at(-1).id});
 });
}
