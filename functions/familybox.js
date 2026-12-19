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
  startAt:b.start_at||0,endAt:b.end_at||0,customerName:b.name||'',service:b.detail?.label||r?.service||'Dịch vụ',
  status:paid?'paid':b.status||'pending',gross:paid?money(r.amount):null,
  spaAmount:paid?money(r.spa_amount):null,paidAt:paid?r.paid_at:null,
  updatedAt:b.updated_at||0,detached:false
 };
}
// Source bookings and receipts remain authoritative. Every delivery re-reads both
// inside a transaction, so retries and out-of-order events cannot double count.
export async function syncFamilyOrder(db,id,previousSpa=null){
 if(!bookingIdPattern.test(id))return;
 const booking=db.doc('bookings/'+id),receipt=db.doc('receipts/'+id);
 await db.runTransaction(async tx=>{
  const [bs,rs]=await Promise.all([tx.get(booking),tx.get(receipt)]);
  const b=bs.exists?bs.data():null,r=rs.exists?rs.data():null;
  const current=routedSpa(b,r);
  const ids=[...new Set([current,previousSpa].filter(x=>Number.isSafeInteger(x)&&x>=0))];
  const [access,...links]=await Promise.all([tx.get(db.doc('system/access')),...ids.map(x=>tx.get(db.doc('spaflowFamilyBoxLinks/'+x)))]);
  const targets=links.flatMap((l,i)=>l.exists&&access.data()?.users?.some(u=>u.active&&u.role==='partner'&&u.email===l.data().email&&u.spaId===ids[i])?[{spa:ids[i],tenant:l.data().tenant}]:[]);
  const refs=targets.map(x=>db.doc('spaflowTenants/'+x.tenant+'/familyBoxOrders/'+id));
  const existing=await Promise.all(refs.map(ref=>tx.get(ref)));
  const changed=new Set();
  targets.forEach((target,i)=>{
   const old=existing[i].data(),next=target.spa===current?projectOrder(b,r,target.spa):null;
   if(next){
    if(JSON.stringify(old)!==JSON.stringify(next)){tx.set(refs[i],next);changed.add(target.tenant)}
   }else if(old&&!old.detached){
    // Preserve previously recognized receipts for reconciliation.
    if(old.paidAt)tx.set(refs[i],{...old,detached:true});
    else tx.delete(refs[i]);
    changed.add(target.tenant);
   }
  });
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
