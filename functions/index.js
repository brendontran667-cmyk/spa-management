import { onRequest } from 'firebase-functions/v2/https';
import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { createHash, randomUUID } from 'node:crypto';

initializeApp();
const db=getFirestore();
const kinds=['customers','services','staff','bookings'];
const statuses=['Chờ xác nhận','Đã xác nhận','Hoàn thành','Đã hủy'];
const memberRef=uid=>db.collection('spaflowMembers').doc(createHash('sha256').update(uid).digest('hex'));
const tenantRef=id=>db.collection('spaflowTenants').doc(id);
const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Ho_Chi_Minh',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const fail=(code,message)=>{throw Object.assign(new Error(message),{httpCode:code})};
function str(v,label,max=120,required=true){
  const s=typeof v==='string'?v.trim():'';
  if((required&&!s)||s.length>max) fail(400,'Vui lòng kiểm tra '+label+'.');
  return s;
}
function num(v,label,max){
  const n=Number(v);
  if(!Number.isSafeInteger(n)||n<0||n>max) fail(400,'Giá trị '+label+' không hợp lệ.');
  return n;
}
function validate(kind,b,all,key){
  if(!b||typeof b!=='object'||Array.isArray(b)) fail(400,'Dữ liệu không hợp lệ.');
  if(kind==='customers'){
    const birthDate=Object.hasOwn(b,'birthDate')?b.birthDate:all.customers.find(x=>x.id===key)?.birthDate;
    if(!validBirthDate(birthDate,today())) fail(400,'Ngày sinh không hợp lệ hoặc nằm trong tương lai.');
    return {name:str(b.name,'tên khách'),phone:str(b.phone,'số điện thoại',30,false),birthDate:birthDate||'',notes:str(b.notes,'ghi chú',1000,false)};
  }
  if(kind==='services'){
    const duration=num(b.duration,'thời lượng',480);
    if(duration<5) fail(400,'Thời lượng tối thiểu 5 phút.');
    return {name:str(b.name,'tên dịch vụ'),category:str(b.category,'nhóm dịch vụ'),duration,price:num(b.price,'giá',1000000000)};
  }
  if(kind==='staff'){
    const status=str(b.status,'trạng thái');
    if(!['Đang làm việc','Tạm nghỉ'].includes(status)) fail(400,'Trạng thái không hợp lệ.');
    return {name:str(b.name,'tên nhân viên'),phone:str(b.phone,'số điện thoại',30,false),specialty:str(b.specialty,'chuyên môn'),status};
  }
  const customerId=str(b.customerId,'khách hàng'),serviceId=str(b.serviceId,'dịch vụ'),staffId=str(b.staffId,'nhân viên');
  const service=all.services.find(x=>x.id===serviceId),staff=all.staff.find(x=>x.id===staffId);
  if(!service||!staff||!all.customers.some(x=>x.id===customerId)) fail(400,'Khách hàng, dịch vụ hoặc nhân viên không tồn tại.');
  const date=str(b.date,'ngày'),time=str(b.time,'giờ'),status=str(b.status,'trạng thái');
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date||!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)||!statuses.includes(status)) fail(400,'Ngày, giờ hoặc trạng thái không hợp lệ.');
  const minutes=t=>Number(t.slice(0,2))*60+Number(t.slice(3));
  if(minutes(time)+service.duration>1440) fail(400,'Lịch hẹn vượt quá ngày.');
  if(status!=='Đã hủy'){
    if(staff.status==='Tạm nghỉ') fail(400,'Nhân viên đang tạm nghỉ.');
    if(all.bookings.some(x=>x.id!==key&&x.staffId===staffId&&x.date===date&&x.status!=='Đã hủy'&&minutes(time)<minutes(x.time)+(all.services.find(s=>s.id===x.serviceId)?.duration||60)&&minutes(x.time)<minutes(time)+service.duration)) fail(409,'Nhân viên đã có lịch trong khoảng giờ này.');
  }
  const old=all.bookings.find(x=>x.id===key);
  return {customerId,serviceId,staffId,date,time,status,price:old?.serviceId===serviceId?old.price:service.price,notes:str(b.notes,'ghi chú',1000,false)};
}
function unpack(snap){
  const all=Object.fromEntries(kinds.map(k=>[k,[]]));
  for(const doc of snap.docs){const d=doc.data();if(kinds.includes(d.kind)) all[d.kind].push({id:doc.id,...d.data});}
  return all;
}
export const spaflowApi=onRequest({region:'asia-southeast1',maxInstances:10},async(req,res)=>{
  res.set('Cache-Control','no-store');
  try{
    const path=(req.path||'').replace(/\/$/,'');
    if(path==='/api/config'&&req.method==='GET') return res.json({demo:false,today:today(),firebase:true});
    const token=/^Bearer (.+)$/.exec(req.get('authorization')||'')?.[1];
    if(!token) fail(401,'Vui lòng đăng nhập.');
    let user;
    try{user=await getAuth().verifyIdToken(token,true);}catch{fail(401,'Phiên đăng nhập hết hạn.');}
    if(!user.email_verified) fail(403,'Vui lòng xác minh email trước khi sử dụng.');
    const member=memberRef(user.uid);
    if(path==='/api/workspace'&&req.method==='POST'){
      const name=str(req.body?.name,'tên tiệm');
      const tenant=randomUUID();
      await db.runTransaction(async tx=>{
        const existing=await tx.get(member);
        if(existing.exists) fail(409,'Tài khoản đã có không gian tiệm.');
        tx.create(tenantRef(tenant),{name,revision:0,createdAt:FieldValue.serverTimestamp()});
        tx.create(member,{tenant,role:'admin',uid:user.uid});
      });
      return res.status(201).json({ok:true});
    }
    const m=await member.get();
    if(!m.exists) fail(409,'Tài khoản chưa có không gian tiệm.');
    const {tenant,role}=m.data();
    const t=tenantRef(tenant), records=t.collection('records');
    if(path==='/api/state'&&req.method==='GET'){
      const [ts,rs]=await Promise.all([t.get(),records.get()]);
      if(!ts.exists) fail(404,'Không tìm thấy tiệm.');
      return res.json({user:{id:user.uid,name:user.name||user.email,email:user.email,role,tenant_id:tenant,tenant_name:ts.data().name},today:today(),...unpack(rs)});
    }
    const match=path.match(/^\/api\/(customers|services|staff|bookings)(?:\/([a-f0-9-]+))?$/);
    if(!match||!['POST','PUT','DELETE'].includes(req.method)) fail(404,'Không tìm thấy chức năng.');
    if(role!=='admin') fail(403,'Chỉ quản trị viên được chỉnh sửa.');
    const [,kind,key]=match;
    if((req.method==='POST'&&key)||(req.method!=='POST'&&!key)) fail(400,'Đường dẫn không hợp lệ.');
    const record=records.doc(key||randomUUID());
    const result=await db.runTransaction(async tx=>{
      // Every write also updates the tenant revision to serialize conflicting changes.
      const [ts,ms,rs]=await Promise.all([tx.get(t),tx.get(member),tx.get(records)]);
      if(!ts.exists||!ms.exists||ms.data().tenant!==tenant||ms.data().role!=='admin') fail(403,'Không có quyền.');
      const all=unpack(rs), existing=key?all[kind].find(x=>x.id===key):null;
      if(key&&!existing) fail(404,'Không tìm thấy dữ liệu.');
      if(req.method==='DELETE'){
        const ref={customers:'customerId',services:'serviceId',staff:'staffId'}[kind];
        if(ref&&all.bookings.some(x=>x[ref]===key)) fail(409,'Dữ liệu đã có lịch hẹn liên quan.');
        tx.delete(record);
      }else{
        const data=validate(kind,req.body,all,key);
        tx.set(record,{kind,data});
        tx.update(t,{revision:FieldValue.increment(1)});
        return {id:record.id,...data};
      }
      tx.update(t,{revision:FieldValue.increment(1)});
      return {ok:true};
    });
    return res.status(req.method==='POST'?201:200).json(result);
  }catch(e){
    if(!e.httpCode) console.error('SpaFlow request failed',e);
    return res.status(e.httpCode||500).json({error:e.httpCode?e.message:'Có lỗi xảy ra. Vui lòng thử lại.'});
  }
});
import { validBirthDate } from './birth-date.js';
