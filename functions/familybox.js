import { vnDay, fingerprint } from './finance.js';
import { FieldValue, FieldPath } from 'firebase-admin/firestore';

const fail=(httpCode,message)=>{throw Object.assign(new Error(message),{httpCode})};
export const bookingIdPattern=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
export function routedSpa(b,receipt){
 if(!b)return null;
 const id=b.mode==='spa'?(receipt?.spa_id??b.detail?.spaId):b.mode==='home'?b.spaflowPartnerSpaId:null;
 return Number.isSafeInteger(id)&&id>=0?id:null;
}
export function projectOrder(b,r,spaId){
 if(!b||routedSpa(b,r)!==spaId)return null;
 const paid=Number.isSafeInteger(r?.paid_at)&&r.paid_at>0;
 const money=n=>Number.isSafeInteger(n)&&n>=0?n:null;
 return {
  id:b.id,source:'familybox',spaId,mode:b.mode,day:b.day||'',hour:b.hour||'',
  orderValue:Number.isSafeInteger(b.price)&&b.price>=0?b.price:null,startAt:b.start_at||0,endAt:b.end_at||0,customerName:b.name||'',service:b.detail?.label||r?.service||'Dịch vụ',
  status:paid?'paid':b.status||'pending',gross:paid?money(r.amount):null,
  spaAmount:paid?money(r.spa_amount):null,paidAt:paid?r.paid_at:null,
  updatedAt:b.updated_at||0,detached:false,reportVersion:1
 };
}
// Source bookings and receipts remain authoritative. Every delivery re-reads both
// inside a transaction, so retries and out-of-order events cannot double count.
export async function syncFamilyOrder(db,id,previousSpa=null){
 if(!bookingIdPattern.test(id))return;
 const booking=db.doc('bookings/'+id),receipt=db.doc('receipts/'+id);
 await db.runTransaction(async tx=>{
  const route=db.doc('spaflowFamilyBoxRoutes/'+id);
  const [bs,rs,routeSnap]=await Promise.all([tx.get(booking),tx.get(receipt),tx.get(route)]);
  const b=bs.exists?bs.data():null,r=rs.exists?rs.data():null;
  const current=routedSpa(b,r);
  const ids=[...new Set([current,previousSpa,routeSnap.data()?.spaId].filter(x=>Number.isSafeInteger(x)&&x>=0))];
  const [access,...links]=await Promise.all([tx.get(db.doc('system/access')),...ids.map(x=>tx.get(db.doc('spaflowFamilyBoxLinks/'+x)))]);
  const targets=links.flatMap((l,i)=>l.exists?[{spa:ids[i],tenant:l.data().tenant,
    allowed:!!access.data()?.users?.some(u=>u.active&&u.role==='partner'&&u.email===l.data().email&&u.spaId===ids[i])}]:[]);
  const refs=targets.map(x=>db.doc('spaflowTenants/'+x.tenant+'/familyBoxOrders/'+id));
  const existing=await Promise.all(refs.map(ref=>tx.get(ref)));
  const changed=new Set();
  targets.forEach((target,i)=>{
   const old=existing[i].data(),next=target.allowed&&target.spa===current?projectOrder(b,r,target.spa):null;
   const updateReport=(row,sign)=>{
    if(!row?.reportVersion||!row.paidAt||row.detached)return;
    const month=vnDay(new Date(row.paidAt)).slice(0,7);
    tx.set(db.doc('spaflowTenants/'+target.tenant+'/monthlyReports/'+month),{
     familyGross:FieldValue.increment(sign*(row.gross||0)),
     familyShare:FieldValue.increment(sign*(row.spaAmount||0))
    },{merge:true});
   };
   if(next){
    if(fingerprint(old||null)!==fingerprint(next)){updateReport(old,-1);updateReport(next,1);tx.set(refs[i],next);changed.add(target.tenant)}
   }else if(old&&!old.detached){
    updateReport(old,-1);
    // Preserve previously recognized receipts for reconciliation.
    if(old.paidAt)tx.set(refs[i],{...old,detached:true});
    else tx.delete(refs[i]);
    changed.add(target.tenant);
   }
  });
  if(targets.some(x=>x.spa===current&&x.allowed)&&routeSnap.data()?.spaId!==current)tx.set(route,{spaId:current,tenant:targets.find(x=>x.spa===current&&x.allowed).tenant});
  else if(!targets.some(x=>x.spa===current&&x.allowed)&&routeSnap.exists)tx.delete(route);
  for(const tenant of changed)tx.update(db.doc('spaflowTenants/'+tenant),{revision:FieldValue.increment(1)});
 });
}
export async function linkFamilySpa(db,tenant,email,spaId){
 if(!Number.isSafeInteger(spaId)||spaId<0)fail(400,'Mã tiệm Family Box không hợp lệ.');
 await db.runTransaction(async tx=>{
  const tr=db.doc('spaflowTenants/'+tenant),lr=db.doc('spaflowFamilyBoxLinks/'+spaId);
  const [ts,ls,access,business]=await Promise.all([tx.get(tr),tx.get(lr),tx.get(db.doc('system/access')),tx.get(db.doc('system/business'))]);
  const allowed=access.data()?.users?.some(x=>x.active&&x.role==='partner'&&x.email===String(email).toLowerCase()&&x.spaId===spaId);
  const active=business.data()?.spas?.some(x=>x.id===spaId&&x.active);
  if(!ts.exists||!allowed||!active)fail(403,'Email phải được Family Box cấp quyền đối tác cho đúng tiệm.');
  if(ls.exists&&ls.data().tenant!==tenant||ts.data().familyBoxSpaId!=null&&ts.data().familyBoxSpaId!==spaId)fail(409,'Tiệm đã được liên kết. Cần quản trị viên kiểm tra.');
  tx.set(lr,{tenant,spaId,email:String(email).toLowerCase()});tx.update(tr,{familyBoxSpaId:spaId,revision:FieldValue.increment(1)});
 });
}
export async function familyPage(db,tenant,cursor=''){
 const ts=await db.doc('spaflowTenants/'+tenant).get(),spaId=ts.data()?.familyBoxSpaId;
 if(!Number.isSafeInteger(spaId))fail(409,'Chưa liên kết Family Box.');
 const [link,access]=await Promise.all([db.doc('spaflowFamilyBoxLinks/'+spaId).get(),db.doc('system/access').get()]);
 if(link.data()?.tenant!==tenant||!access.data()?.users?.some(u=>u.active&&u.role==='partner'&&u.spaId===spaId&&u.email===link.data()?.email))fail(403,'Liên kết không hợp lệ.');
 const [mode,last='']=String(cursor||'spa:').split(':');
 if(!['spa','home'].includes(mode)||last&&!bookingIdPattern.test(last))fail(400,'Trang không hợp lệ.');
 let q=db.collection('bookings').where(mode==='spa'?'detail.spaId':'spaflowPartnerSpaId','==',spaId).orderBy(FieldPath.documentId()).limit(20);
 if(last)q=q.startAfter(last);
 const page=await q.get();
 for(const doc of page.docs)await syncFamilyOrder(db,doc.id);
 const next=page.size===20?mode+':'+page.docs.at(-1).id:mode==='spa'?'home:':null;
 return {processed:page.size,next};
}

// Firestore event triggers require database metadata permissions at deployment.
// This scheduled cursor also supports projects with a restricted deployer.
// Each source has its own cursor. A receipt can be created long after a
// booking's updated_at, so both streams must be consumed independently.
async function pollStream(db,collection,field,stateId,now){
 const checkpoint=db.doc('spaflowIntegrationState/'+stateId);
 const lease=await db.runTransaction(async tx=>{
  const snap=await tx.get(checkpoint),d=snap.data()||{};
  if(d.leaseUntil>now)return null;
  tx.set(checkpoint,{...d,leaseUntil:now+150000});return d;
 });
 if(!lease)return;
 const lower=lease.cursor?lease.lower:Math.max(0,(lease.time??now-300000)-120000);
 let cursor=lease.cursor||null;
 try{
  let complete=false;
  for(let page=0;page<5;page++){
   let q=db.collection(collection).where(field,'>=',lower)
    .orderBy(field).orderBy(FieldPath.documentId()).limit(50);
   if(cursor)q=q.startAfter(cursor.time,cursor.id);
   const snap=await q.get();
   for(const doc of snap.docs)await syncFamilyOrder(db,doc.id);
   if(snap.size<50){complete=true;break}
   const last=snap.docs.at(-1);cursor={time:last.data()[field],id:last.id};
  }
  await checkpoint.set(complete?{time:now-1000,leaseUntil:0}:{time:lease.time??now,lower,cursor,leaseUntil:0});
 }catch(error){await checkpoint.set({...lease,leaseUntil:0});throw error}
}
export async function pollFamilyOrders(db,now=Date.now()){
 const results=await Promise.allSettled([
  pollStream(db,'bookings','updated_at','familyBox',now),
  pollStream(db,'receipts','paid_at','familyBoxReceipts',now)
 ]);
 const failed=results.filter(x=>x.status==='rejected');
 if(failed.length)throw failed[0].reason;
}
