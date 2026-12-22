import { collectBackup, seal, backupKey } from './backup.js';
import { validateBranding } from './branding.js';
import { isAllowedSpaFlowOrigin } from './cors.js';
import { createBackupHandler } from './backup-endpoint.js';
import { customerIndex, nameKey, birthdayKeys, uniqueDocs, bookingCustomers, migrateDirectory } from './directory.js';
import { reserve, roomList } from './scheduling.js';
import { cashEntry, cashTotals, requestKey, fingerprint, salaryAdjustment, vnDay } from './finance.js';
import { orderData } from './order-queries.js';
import { financialEvent } from './financial-audit.js';
import { onSchedule } from 'firebase-functions/v2/scheduler';
import { linkFamilySpa, familyPage, pollFamilyOrders } from './familybox.js';
import { releaseVersion } from './release.js';
import { deviceKinds, deviceRegistration, deviceDecision, deviceClock, deviceSelf, deviceAlerts } from './devices.js';
import { deletionSections, deletionPlan, statusCorrection, directIp, manualAttendance } from './maintenance.js';
import { onRequest } from 'firebase-functions/v2/https';
import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, FieldValue, FieldPath } from 'firebase-admin/firestore';
import { createHash, randomUUID } from 'node:crypto';
import { hashToken, sections, pinHash, checkPin, newUnlock, unlockLifetime, validUnlock, activityProjection } from './access.js';
import { businessKinds, salaryHistory, staffFields, guardStaff, bookingEarning, totals, audit, workforcePlan, selfProjection, vnTime, trustedClientIp, networkHash, makeNetwork, addNetwork, networkStatus } from './workforce.js';
import { validBirthDate } from './birth-date.js';
import { prepareOrder, nextOrderStatus } from './orders.js';

initializeApp();
const db=getFirestore();
const kinds=['customers','services','staff','bookings','cash','adjustments',...businessKinds,...deviceKinds];
const defaultRooms=[{id:'default',name:'Phòng chung'}];
const shopRooms=t=>t?.rooms||defaultRooms;
const staffPermissions=m=>({createOrders:true,changeStatus:true,completeOrders:false,fillContacts:true,...m.permissions});
const allow=(m,p)=>m.role==='admin'||staffPermissions(m)[p]===true;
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
function validate(kind,b,all,key,rooms=[]){
  if(!b||typeof b!=='object'||Array.isArray(b)) fail(400,'Dữ liệu không hợp lệ.');
  if(kind==='customers'){
    const birthDate=Object.hasOwn(b,'birthDate')?b.birthDate:all.customers.find(x=>x.id===key)?.birthDate;
    if(!validBirthDate(birthDate,today())) fail(400,'Ngày sinh không hợp lệ hoặc nằm trong tương lai.');
    const customer={name:str(b.name,'tên khách'),phone:str(b.phone,'số điện thoại',30,false),birthDate:birthDate||'',notes:str(b.notes,'ghi chú',1000,false)};
    return {...customer,...customerIndex(customer)};
  }
  if(kind==='services'){
    const duration=num(b.duration,'thời lượng',480);
    if(duration<5) fail(400,'Thời lượng tối thiểu 5 phút.');
    return {name:str(b.name,'tên dịch vụ'),category:str(b.category,'nhóm dịch vụ'),duration,price:num(b.price,'giá',1000000000)};
  }
  if(kind==='staff'){
    const status=str(b.status,'trạng thái');
    if(!['Đang làm việc','Tạm nghỉ'].includes(status)) fail(400,'Trạng thái không hợp lệ.');
    return {name:str(b.name,'tên nhân viên'),phone:str(b.phone,'số điện thoại',30,false),specialty:str(b.specialty,'chuyên môn'),status,...staffFields(b)};
  }
  const customerId=str(b.customerId,'khách hàng'),serviceId=str(b.serviceId,'dịch vụ'),staffId=str(b.staffId,'nhân viên');
  const service=all.services.find(x=>x.id===serviceId),staff=all.staff.find(x=>x.id===staffId);
  if(!service||!staff||!all.customers.some(x=>x.id===customerId)) fail(400,'Khách hàng, dịch vụ hoặc nhân viên không tồn tại.');
  const date=str(b.date,'ngày'),time=str(b.time,'giờ'),status=str(b.status,'trạng thái');
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date||!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)||!statuses.includes(status)) fail(400,'Ngày, giờ hoặc trạng thái không hợp lệ.');
  const old=all.bookings.find(x=>x.id===key);
  const duration=old?.serviceId===serviceId?(old.duration||service.duration):service.duration;
  const allocation=status==='Đã hủy'?{duration,roomId:old?.roomId||''}:reserve({
    booking:{date,time,duration,roomId:b.roomId??old?.roomId??''},service,staff,
    bookings:all.bookings,services:all.services,rooms,excludeId:key
  });
  return {customerId,serviceId,staffId,date,time,status,...allocation,price:old?.serviceId===serviceId?old.price:service.price,notes:str(b.notes,'ghi chú',1000,false),source:old?.source||'direct'};
}
function unpack(snap){
  const all=Object.fromEntries(kinds.map(k=>[k,[]]));
  for(const doc of snap.docs){const d=doc.data();if(kinds.includes(d.kind)) all[d.kind].push({id:doc.id,...d.data});}
  return all;
}
async function familyAccess(tenant,shop){
 const id=shop?.familyBoxSpaId;if(!Number.isSafeInteger(id))return false;
 const [link,access]=await Promise.all([db.doc('spaflowFamilyBoxLinks/'+id).get(),db.doc('system/access').get()]);
 return link.data()?.tenant===tenant&&!!access.data()?.users?.some(u=>u.active&&u.role==='partner'&&u.spaId===id&&u.email===link.data()?.email);
}
async function statusSnapshot(tx,records,id){
 const booking=await tx.get(records.doc(id));
 if(!booking.exists||booking.data().kind!=='bookings')return {docs:[]};
 const b=booking.data().data;
 const [day,staff,financial,services,assigned]=await Promise.all([
  tx.get(records.where('data.date','==',b.date)),
  tx.get(records.where('data.staffId','==',b.staffId)),
  tx.get(records.where('data.bookingId','==',id)),
  tx.get(records.where('kind','==','services')),tx.get(records.doc(b.staffId))
 ]);
 return {docs:uniqueDocs([booking,...day.docs,...staff.docs,...financial.docs,...services.docs,...(assigned.exists?[assigned]:[])])};
}
function protectFinancial(all,plan){
 const bookings=new Set(plan.items.filter(x=>x.kind==='bookings').map(x=>x.id));
 const staff=new Set(plan.items.filter(x=>x.kind==='staff').map(x=>x.id));
 if(all.cash.some(x=>bookings.has(x.bookingId))||all.adjustments.some(x=>staff.has(x.staffId)))fail(409,'Dữ liệu có giao dịch hoặc điều chỉnh lương. Hãy giữ để đối soát.');
}
function requestRef(t,key){return t.collection('orderRequests').doc(requestKey(key))}
async function priorRequest(tx,t,body){
 if(!body?.requestId)return null;
 const ref=requestRef(t,body.requestId),snap=await tx.get(ref);
 const {requestId,...payload}=body,hash=fingerprint(payload);
 if(snap.exists){if(snap.data().hash!==hash)fail(409,'Mã yêu cầu đã được dùng cho nội dung khác.');return {existing:snap.data().bookingId}}
 return {ref,hash};
}
function waitForRevision(ref,since,res){
  return new Promise((resolve,reject)=>{
    let unsubscribe=()=>{},done=false;
    const finish=(value,error)=>{
      if(done)return;done=true;clearTimeout(timer);unsubscribe();res.off('close',closed);
      if(error)reject(error);else resolve(value);
    };
    const closed=()=>finish(null);
    const timer=setTimeout(()=>finish(since),20000);
    res.once('close',closed);
    unsubscribe=ref.onSnapshot(s=>{
      if(!s.exists){finish(null);return}
      const revision=s.data().revision||0;
      if(revision!==since)finish(revision);
    },e=>finish(null,e));
    if(done)unsubscribe();
  });
}
const securityRef=tenant=>db.collection('spaflowTenantSecurity').doc(tenant);
const unlockRef=token=>db.collection('spaflowUnlocks').doc(hashToken(token));
const uuidPattern=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
async function requireUnlock(req,user,tenant,section){
  if(!sections.includes(section))fail(400,'Mục không hợp lệ.');
  const token=req.get('x-spaflow-unlock');
  if(!token||!/^[A-Za-z0-9_-]{43}$/.test(token))fail(423,'Cần nhập PIN của chủ tiệm.');
  const [u,s]=await Promise.all([unlockRef(token).get(),securityRef(tenant).get()]);
  if(!u.exists||!s.exists||!validUnlock(u.data(),user.uid,tenant,section,s.data().version))fail(423,'Phiên mở khóa đã hết hạn.');
}
async function publicRate(req,tenant){
  const key=hashToken(tenant+'|'+(req.ip||req.socket.remoteAddress||'unknown'));
  const ref=db.collection('spaflowPublicLimits').doc(key);
  const allowed=await db.runTransaction(async tx=>{
    const snap=await tx.get(ref), now=Date.now(), d=snap.data();
    const hits=d&&d.until>now?d.hits:0;
    if(hits>=10)return false;
    tx.set(ref,{hits:hits+1,until:d&&d.until>now?d.until:now+900000});
    return true;
  });
  if(!allowed)fail(429,'Bạn đã gửi quá nhiều yêu cầu. Vui lòng thử lại sau.');
}
export const spaflowApi=onRequest({region:'asia-southeast1',maxInstances:10},async(req,res)=>{
  const started=Date.now();
  res.once('finish',()=>console.log(JSON.stringify({event:'spaflow_request',route:(req.path||'').replace(/[a-f0-9]{8}-[a-f0-9-]{27,}/g,':id').replace(/\/[A-Za-z0-9_-]{32,}/g,'/:id'),status:res.statusCode,latencyMs:Date.now()-started})));
  res.set('Cache-Control','no-store');
  const corsPath=['/api/workforce/network','/api/workforce/clock','/api/workforce/device','/api/workforce/network-check','/api/owner/network'].includes(req.path);
  if(corsPath){
    const emulator=!!process.env.FIRESTORE_EMULATOR_HOST&&String(process.env.GCLOUD_PROJECT||'demo-spaflow-review').startsWith('demo-');
    if(!emulator&&req.get('host')!=='spaflowapi-es4m5ubgsq-as.a.run.app')return res.status(403).json({error:'Vui lòng sử dụng kết nối chấm công trực tiếp.'});
    const origin=req.get('origin');
    if(origin&&!isAllowedSpaFlowOrigin(origin))return res.status(403).json({error:'Nguồn yêu cầu không hợp lệ.'});
    if(origin){res.set('Access-Control-Allow-Origin',origin);res.set('Vary','Origin');res.set('Access-Control-Allow-Headers','Authorization, Content-Type, X-SpaFlow-Unlock');res.set('Access-Control-Allow-Methods','GET, POST, OPTIONS');}
    if(req.method==='OPTIONS')return res.status(204).end();
  }
  try{
    const path=(req.path||'').replace(/\/$/,'');
    // Enabled only during deployment-time ingress verification.
    if(path==='/api/network-probe'&&req.method==='GET'){
      const secret=process.env.SPAFLOW_NETWORK_PROBE;
      if(!secret||hashToken(req.get('x-spaflow-probe')||'')!==hashToken(secret))fail(404,'Không tìm thấy chức năng.');
      return res.json({forwardedFor:req.get('x-forwarded-for')||'',host:req.get('host')||''});
    }
    if(path==='/api/version'&&req.method==='GET')return res.json({version:releaseVersion});
    if(path==='/api/config'&&req.method==='GET')return res.json({demo:false,today:today(),firebase:true});
    const publicLogo=path.match(/^\/api\/public\/shops\/([a-f0-9-]+)\/logo$/);
    if(publicLogo&&req.method==='GET'){
      const tenant=publicLogo[1];if(!uuidPattern.test(tenant))fail(404,'Không tìm thấy tiệm.');
      const shop=await tenantRef(tenant).get();
      if(!shop.exists||!shop.data().onlineEnabled)fail(404,'Tiệm chưa mở đặt lịch online.');
      const brand=await tenantRef(tenant).collection('branding').doc('current').get();
      return res.json({logo:brand.data()?.logo||null,version:brand.data()?.version||null});
    }
    const publicShop=path.match(/^\/api\/public\/shops\/([a-f0-9-]+)$/);
    if(publicShop&&req.method==='GET'){
      const tenant=publicShop[1];if(!uuidPattern.test(tenant))fail(404,'Không tìm thấy tiệm.');
      const t=await tenantRef(tenant).get();
      if(!t.exists||!t.data().onlineEnabled)fail(404,'Tiệm chưa mở đặt lịch online.');
      const rs=await tenantRef(tenant).collection('records').where('kind','==','services').get();
      return res.json({name:t.data().name,brandVersion:t.data().brandVersion||null,today:today(),services:rs.docs.map(d=>({id:d.id,name:d.data().data.name,duration:d.data().data.duration,price:d.data().data.price}))});
    }
    if(path==='/api/public/book'&&req.method==='POST'){
      const tenant=str(req.body?.tenant,'tiệm');
      if(!uuidPattern.test(tenant))fail(404,'Không tìm thấy tiệm.');
      const shop=await tenantRef(tenant).get();
      if(!shop.exists||!shop.data().onlineEnabled)fail(404,'Tiệm chưa mở đặt lịch online.');
      await publicRate(req,tenant);
      const t=tenantRef(tenant), records=t.collection('records');
      await db.runTransaction(async tx=>{
        const [ts,all,prior]=await Promise.all([tx.get(t),orderData(tx,records,req.body,unpack),priorRequest(tx,t,req.body)]);
        if(prior?.existing)return;
        if(!ts.exists||!ts.data().onlineEnabled)fail(404,'Tiệm chưa mở đặt lịch online.');
        const {newCustomer,booking}=prepareOrder(req.body,all,today(),{publicOrder:true,rooms:shopRooms(ts.data())});
        if(newCustomer)tx.create(records.doc(newCustomer.id),{kind:'customers',data:(({id,...d})=>({...d,...customerIndex(d)}))(newCustomer)});
        tx.create(records.doc(booking.id),{kind:'bookings',data:(({id,...d})=>d)(booking)});
        if(prior)tx.create(prior.ref,{hash:prior.hash,bookingId:booking.id,at:Date.now()});
        tx.update(t,{revision:FieldValue.increment(1)});
      });
      return res.status(201).json({ok:true});
    }
    const token=/^Bearer (.+)$/.exec(req.get('authorization')||'')?.[1];
    if(!token)fail(401,'Vui lòng đăng nhập.');
    let user;
    try{user=await getAuth().verifyIdToken(token,true);}catch{fail(401,'Phiên đăng nhập hết hạn.');}
    if(!user.email_verified)fail(403,'Vui lòng xác minh email trước khi sử dụng.');
    const member=memberRef(user.uid);
    if(path==='/api/workspace'&&req.method==='POST'){
      const name=str(req.body?.name,'tên tiệm'),tenant=randomUUID();
      await db.runTransaction(async tx=>{
        const existing=await tx.get(member);
        if(existing.exists)fail(409,'Tài khoản đã có không gian tiệm.');
        tx.create(tenantRef(tenant),{name,revision:0,onlineEnabled:false,rooms:defaultRooms,directoryReady:true,createdAt:FieldValue.serverTimestamp()});
        tx.create(member,{tenant,role:'admin',uid:user.uid});
      });
      return res.status(201).json({ok:true});
    }
    const m=await member.get();
    if(!m.exists)fail(409,'Tài khoản chưa có không gian tiệm.');
    const {tenant,role}=m.data(),t=tenantRef(tenant),records=t.collection('records'),security=securityRef(tenant);
    if(path==='/api/brand/logo'&&req.method==='GET'){
      const brand=await t.collection('branding').doc('current').get();
      return res.json({logo:brand.data()?.logo||null,version:brand.data()?.version||null});
    }
    if(path==='/api/owner/branding'&&req.method==='POST'){
      if(role!=='admin')fail(403,'Chỉ chủ tiệm được thay đổi.');
      await requireUnlock(req,user,tenant,'settings');
      const change=validateBranding(req.body);
      await db.runTransaction(async tx=>{
        const [shop,memberSnap]=await Promise.all([tx.get(t),tx.get(member)]);
        if(!shop.exists||!memberSnap.exists||memberSnap.data().tenant!==tenant||memberSnap.data().role!=='admin')fail(403,'Không có quyền.');
        const updates={name:change.name,revision:FieldValue.increment(1)};
        if(Object.hasOwn(change,'logo')){
          const ref=t.collection('branding').doc('current');
          if(change.logo){const version=randomUUID();tx.set(ref,{logo:change.logo,version});updates.brandVersion=version;}
          else{tx.delete(ref);updates.brandVersion=null;}
        }
        tx.update(t,updates);
      });
      return res.json({ok:true});
    }
    if(path==='/api/sync'&&req.method==='GET'){
      const since=Number(req.query.since);
      const revision=req.query.wait==='1'&&Number.isSafeInteger(since)&&since>=0
        ?await waitForRevision(t,since,res):((await t.get()).data()?.revision||0);
      if(revision===null){if(res.destroyed)return;fail(404,'Không tìm thấy tiệm.')}
      return res.json({revision});
    }
    if(path==='/api/state'&&req.method==='GET'){
      const day=today(),end=new Date(day+'T00:00:00Z');end.setUTCDate(end.getUTCDate()+7);
      const ready=(await t.get()).data()?.directoryReady===true;
      const base=records.where('kind','in',['services','staff','devices']);
      const directory=ready?records.where('kind','==','customers').orderBy(FieldPath.documentId()).limit(50):records.where('kind','==','customers');
      const dates=records.where('data.date','>=',day).where('data.date','<=',end.toISOString().slice(0,10));
      const events=records.where('data.at','>',new Date(Date.now()-86400000).toISOString());
      const birthdays=ready?records.where('data.birthKey','in',birthdayKeys(day)):null;
      const all=await db.runTransaction(async tx=>{
       const [ts,rs,cs,ds,es,ss,bs]=await Promise.all([tx.get(t),tx.get(base),tx.get(directory),tx.get(dates),
        role==='admin'?tx.get(events):Promise.resolve({docs:[]}),tx.get(security),birthdays?tx.get(birthdays):Promise.resolve({docs:[]})]);
       if(!ts.exists)fail(404,'Không tìm thấy tiệm.');
       const bookings=ds.docs.filter(d=>d.data().kind==='bookings').map(d=>({id:d.id,...d.data().data}));
       const customers=await bookingCustomers(tx,records,bookings);
       return {ts,ss,all:unpack({docs:uniqueDocs([...rs.docs,...cs.docs,...customers,...bs.docs.filter(d=>d.data().kind==='customers'),...ds.docs.filter(d=>d.data().kind==='bookings'||d.data().kind==='attendance'&&d.data().data.date===day),...es.docs.filter(d=>d.data().kind==='deviceEvents')])})};
      },{readOnly:true});
      const {ts,ss}=all;const data=all.all;
      const external=await familyAccess(tenant,ts.data())?await t.collection('familyBoxOrders').where('day','>=',today()).where('day','<=',end.toISOString().slice(0,10)).get():{docs:[]};
      const familyBoxActivity=external.docs.map(d=>d.data()).filter(x=>!x.detached).map(({id,source,day,hour,customerName,service,status})=>({id,source,day,hour,customerName,service,status}));
      return res.json({familyBoxActivity,user:{id:user.uid,name:user.name||user.email,email:user.email,role,permissions:role==='admin'?{}:staffPermissions(m.data()),tenant_id:tenant,tenant_name:ts.data().name},brandVersion:ts.data().brandVersion||null,syncRevision:ts.data().revision||0,today:today(),pinConfigured:ss.exists,onlineEnabled:!!ts.data().onlineEnabled,rooms:shopRooms(ts.data()),directoryReady:!!ts.data().directoryReady,...activityProjection(data,today()),deviceAlerts:role==='admin'?deviceAlerts(data):null,workforce:{...selfProjection(data,user.email,today()),...deviceSelf(data,{uid:user.uid,email:user.email})}});
    }
    if(path==='/api/pin/set'&&req.method==='POST'){
      if(role!=='admin')fail(403,'Chỉ chủ tiệm được đặt PIN.');
      if(!user.auth_time||Date.now()/1000-user.auth_time>300)fail(401,'Vui lòng xác thực lại mật khẩu.');
      const hash=pinHash(req.body?.pin);
      await db.runTransaction(async tx=>{
        const s=await tx.get(security);
        tx.set(security,{hash,version:(s.data()?.version||0)+1,attempts:0,lockedUntil:0});
      });
      return res.json({ok:true});
    }
    if(path==='/api/pin/unlock'&&req.method==='POST'){
      if(role!=='admin')fail(403,'Chỉ chủ tiệm được mở khóa.');
      const section=req.body?.section;
      if(!sections.includes(section))fail(400,'Mục không hợp lệ.');
      const raw=newUnlock();
      const result=await db.runTransaction(async tx=>{
        const s=await tx.get(security);
        if(!s.exists)return 'setup';
        const d=s.data(),now=Date.now();
        if(d.lockedUntil>now)return 'locked';
        if(!checkPin(req.body?.pin,d.hash)){
          const attempts=(d.lockedUntil&&d.lockedUntil<=now?0:d.attempts||0)+1;
          tx.update(security,{attempts,lockedUntil:attempts>=5?now+900000:0});
          return 'wrong';
        }
        tx.update(security,{attempts:0,lockedUntil:0});
        tx.set(unlockRef(raw),{uid:user.uid,tenant,section,version:d.version,expires:now+unlockLifetime});
        return 'ok';
      });
      if(result==='setup')fail(409,'Chủ tiệm cần thiết lập PIN.');
      if(result==='locked')fail(429,'PIN bị khóa 15 phút do nhập sai nhiều lần.');
      if(result==='wrong')fail(403,'PIN chưa đúng.');
      return res.json({unlock:raw});
    }
    if(path==='/api/owner/state'&&req.method==='GET'){
      if(role!=='admin')fail(403,'Chỉ chủ tiệm được truy cập.');
      const section=req.query.section;
      await requireUnlock(req,user,tenant,section);
      const sectionKinds={attendance:['attendance','devices','deviceEvents','staff'],payroll:['earnings','payroll','staff','bookings','customers','services','adjustments'],staff:['staff','earnings','payroll','adjustments'],settings:[],revenue:[],customers:[],services:[],bookings:[]};
      const selected=sectionKinds[section];
      const [ts,rs]=await db.runTransaction(tx=>Promise.all([tx.get(t),tx.get(selected.length?records.where('kind','in',selected):records.where('kind','==','__none__'))]),{readOnly:true});
      const all=unpack(rs);
      if(section==='attendance')return res.json({attendance:all.attendance,devices:all.devices.map(({uid,...d})=>d),deviceEvents:[...all.deviceEvents].sort((a,b)=>b.at.localeCompare(a.at)).slice(0,200),staff:all.staff.map(({id,name,employmentType,shiftStart,shiftEnd})=>({id,name,employmentType,shiftStart,shiftEnd}))});
      if(section==='payroll'){
        const log=await t.collection('financialAudit').orderBy('at','desc').limit(100).get();
        return res.json({financialAudit:log.docs.map(d=>d.data()),earnings:all.earnings,payroll:all.payroll,adjustments:all.adjustments,staff:all.staff.map(({id,name,employmentType,baseSalary})=>({id,name,employmentType,baseSalary})),audit:audit(all)});
      }
      if(section==='staff')return res.json({staff:all.staff.map(x=>({...x,earnings:totals(all)[x.id]}))});
      if(section==='settings'){
        const [members,health]=await Promise.all([db.collection('spaflowMembers').where('tenant','==',tenant).get(),db.doc('spaflowIntegrationState/health').get()]);
        return res.json({familyBoxSpaId:ts.data().familyBoxSpaId??null,networkConfigured:!!ts.data().network?.ipHash,networkSubnet:!!ts.data().network?.subnetHash,networkProxyReady:process.env.SPAFLOW_DIRECT_IP_VERIFIED==='true',integrationHealth:health.data()||{},onlineEnabled:!!ts.data().onlineEnabled,rooms:shopRooms(ts.data()),members:members.docs.map(d=>({uid:d.data().uid,role:d.data().role,email:d.data().email||'',permissions:staffPermissions(d.data())}))});
      }
      if(section==='revenue'){
        const external=await familyAccess(tenant,ts.data())?await t.collection('familyBoxOrders').where('paidAt','>',0).orderBy('paidAt','desc').limit(50).get():{docs:[]};
        return res.json({bookings:[],familyBoxOrders:external.docs.map(d=>d.data())});
      }
      return res.json({[section]:all[section]});
    }
    if(path==='/api/workforce/network-check'&&req.method==='GET'){
      const ts=await t.get();
      if(!ts.exists)fail(404,'Không tìm thấy tiệm.');
      return res.json(networkStatus(directIp(req.get('x-forwarded-for'),process.env.SPAFLOW_DIRECT_IP_VERIFIED),ts.data().network));
    }
    if(path==='/api/workforce/network'&&req.method==='GET'){
      if(role!=='admin')fail(403,'Chỉ chủ tiệm được truy cập.');
      await requireUnlock(req,user,tenant,'settings');
      const ip=directIp(req.get('x-forwarded-for'),process.env.SPAFLOW_DIRECT_IP_VERIFIED);
      return res.json({ready:!!ip,ip});
    }
    if(path==='/api/owner/attendance/manual'&&req.method==='POST'){
      if(role!=='admin')fail(403,'Chỉ chủ tiệm được chỉnh chấm công.');
      await requireUnlock(req,user,tenant,'attendance');
      await db.runTransaction(async tx=>{
        const [ts,ms,rs]=await Promise.all([tx.get(t),tx.get(member),tx.get(records)]);
        if(!ts.exists||!ms.exists||ms.data().tenant!==tenant||ms.data().role!=='admin')fail(403,'Không có quyền.');
        const {id,...data}=manualAttendance(unpack(rs),req.body,today(),user.uid);
        tx.set(records.doc(id),{kind:'attendance',data});
        tx.create(t.collection('financialAudit').doc(),financialEvent('manual-attendance',user.uid,{id,reason:data.manualReason}));
        tx.update(t,{revision:FieldValue.increment(1)});
      });
      return res.json({ok:true});
    }
    if(path==='/api/activity/customer-search'&&req.method==='GET'){
      const q=nameKey(req.query.q);if(q.length<2||q.length>80)return res.json({customers:[]});
      const ready=(await t.get()).data()?.directoryReady;
      const rows=ready?await records.where('data.nameKey','>=',q).where('data.nameKey','<=',q+'\uf8ff').limit(30).get()
       :await records.where('kind','==','customers').get();
      return res.json({customers:rows.docs.filter(d=>d.data().kind==='customers'&&nameKey(d.data().data.name).startsWith(q)).slice(0,30).map(d=>{
       const c=d.data().data;return {id:d.id,name:c.name,needsPhone:!c.phone,needsBirthDate:!c.birthDate};
      })});
    }
    if(path==='/api/owner/rooms'&&req.method==='POST'){
      if(role!=='admin')fail(403,'Chỉ chủ tiệm được thay đổi.');
      await requireUnlock(req,user,tenant,'settings');
      const rooms=roomList(req.body?.rooms);
      if(!rooms.length)fail(400,'Cần ít nhất một phòng.');
      await db.runTransaction(async tx=>{
        const [ts,rs]=await Promise.all([tx.get(t),tx.get(records.where('kind','==','bookings'))]);
        if(!ts.exists)fail(404,'Không tìm thấy tiệm.');
        const ids=new Set(rooms.map(r=>r.id));
        if(unpack(rs).bookings.some(b=>b.date>=today()&&b.status!=='Đã hủy'&&b.roomId&&!ids.has(b.roomId)))fail(409,'Phòng còn lịch sắp tới. Hãy chuyển lịch trước.');
        tx.update(t,{rooms,revision:FieldValue.increment(1)});
      });
      return res.json({ok:true});
    }
    const permissionRoute=path.match(/^\/api\/owner\/members\/([A-Za-z0-9_-]+)\/permissions$/);
    if(permissionRoute&&req.method==='POST'){
      if(role!=='admin')fail(403,'Chỉ chủ tiệm được thay đổi.');
      await requireUnlock(req,user,tenant,'settings');
      const permissions={};
      for(const k of ['createOrders','changeStatus','completeOrders','fillContacts']){
        if(typeof req.body?.[k]!=='boolean')fail(400,'Quyền không hợp lệ.');
        permissions[k]=req.body[k];
      }
      await db.runTransaction(async tx=>{
        const ref=memberRef(permissionRoute[1]),m=await tx.get(ref);
        if(!m.exists||m.data().tenant!==tenant||m.data().role!=='staff')fail(404,'Không tìm thấy nhân viên.');
        tx.update(ref,{permissions});tx.create(t.collection('financialAudit').doc(),financialEvent('member-permissions',user.uid,{member:permissionRoute[1],permissions}));
        tx.update(t,{revision:FieldValue.increment(1)});
      });
      return res.json({ok:true});
    }
    if(path==='/api/owner/finance/cash'&&req.method==='POST'){
      if(role!=='admin')fail(403,'Chỉ chủ tiệm được ghi giao dịch.');
      await requireUnlock(req,user,tenant,'revenue');
      const key=requestKey(req.body?.requestId),ref=t.collection('cashRequests').doc(key),bookingRef=records.doc(requestKey(req.body?.bookingId));
      await db.runTransaction(async tx=>{
        const [ts,old,booking,rows]=await Promise.all([tx.get(t),tx.get(ref),tx.get(bookingRef),tx.get(records.where('data.bookingId','==',req.body.bookingId))]);
        const hash=fingerprint(req.body);
        if(old.exists){if(old.data().hash!==hash)fail(409,'Mã yêu cầu đã dùng.');return}
        if(!ts.exists||!booking.exists||booking.data().kind!=='bookings')fail(404,'Không tìm thấy đơn.');
        const b={id:booking.id,...booking.data().data},cash=unpack(rows).cash;
        const day=String(req.body.day||today());
        if(!/^\d{4}-\d{2}-\d{2}$/.test(day)||!Number.isFinite(Date.parse(day))||new Date(day).toISOString().slice(0,10)!==day||day>today())fail(400,'Ngày giao dịch không hợp lệ.');
        const entry=cashEntry(req.body,b,cash,user.uid,day),at=new Date().toISOString();
        const id='cash_'+String(Date.now()).padStart(13,'0')+'_'+key;
        tx.create(ref,{hash,id});tx.create(records.doc(id),{kind:'cash',data:{...entry,at}});
        const month=entry.day.slice(0,7),report=t.collection('monthlyReports').doc(month);
        tx.set(report,{localGross:FieldValue.increment(entry.type==='receipt'?entry.amount:0),localRefunds:FieldValue.increment(entry.type==='refund'?entry.amount:0)}, {merge:true});
        tx.create(t.collection('financialAudit').doc(),financialEvent('cash-'+entry.type,user.uid,{bookingId:b.id,amount:entry.amount,reference:entry.reference}));
        tx.update(t,{revision:FieldValue.increment(1)});
      });
      return res.json({ok:true});
    }
    if(path==='/api/owner/finance/adjustment'&&req.method==='POST'){
      if(role!=='admin')fail(403,'Chỉ chủ tiệm được điều chỉnh lương.');
      await requireUnlock(req,user,tenant,'payroll');
      const key=requestKey(req.body?.requestId),ref=records.doc('adjust_'+key);
      await db.runTransaction(async tx=>{
        const [ts,old,rs]=await Promise.all([tx.get(t),tx.get(ref),tx.get(records.where('kind','in',['staff','payroll']))]);
        const hash=fingerprint(req.body);
        if(old.exists){if(old.data().data.hash!==hash)fail(409,'Mã yêu cầu đã dùng.');return}
        const all=unpack(rs),staff=all.staff.find(s=>s.id===req.body.staffId);
        const closed=all.payroll.some(p=>p.staffId===staff?.id&&p.month===req.body.month);
        const entry=salaryAdjustment(req.body,staff,closed,user.uid,today());
        if(!ts.exists)fail(404,'Không tìm thấy tiệm.');
        tx.create(ref,{kind:'adjustments',data:{...entry,hash}});
        tx.create(t.collection('financialAudit').doc(),financialEvent('salary-adjustment',user.uid,entry));
        tx.update(t,{revision:FieldValue.increment(1)});
      });
      return res.json({ok:true});
    }
    if(path==='/api/owner/finance/report'&&req.method==='GET'){
      if(role!=='admin')fail(403,'Chỉ chủ tiệm được xem.');
      await requireUnlock(req,user,tenant,'revenue');
      const month=String(req.query.month||today().slice(0,7));
      if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(month))fail(400,'Tháng không hợp lệ.');
      const report=await t.collection('monthlyReports').doc(month).get();
      const values=report.data()||{},last=month+'-31',first=month+'-01';
      const [local,shop]=await Promise.all([records.where('data.date','>=',first).where('data.date','<=',last).get(),t.get()]);
      const bookings=unpack(local).bookings.filter(b=>b.status!=='Đã hủy');
      values.localOrderValue=bookings.reduce((n,b)=>n+(b.price||0),0);
      values.localCompletedValue=bookings.filter(b=>b.status==='Hoàn thành').reduce((n,b)=>n+(b.price||0),0);
      if(await familyAccess(tenant,shop.data())){
       const family=await t.collection('familyBoxOrders').where('day','>=',first).where('day','<=',last).get();
       values.familyOrderValue=family.docs.map(d=>d.data()).filter(b=>!b.detached&&!['cancelled','declined'].includes(b.status)).reduce((n,b)=>n+(b.orderValue||0),0);
      }else{values.familyGross=0;values.familyShare=0;values.familyOrderValue=0}
      return res.json({month,report:values});
    }
    if(path==='/api/owner/records-page'&&req.method==='GET'){
      if(role!=='admin')fail(403,'Chỉ chủ tiệm được xem.');
      const kind=String(req.query.kind||'');
      const section=kind==='cash'||kind==='bookings'&&req.query.view==='revenue'?'revenue':kind;
      if(!['customers','services','staff','bookings','cash'].includes(kind))fail(400,'Mục không hợp lệ.');
      await requireUnlock(req,user,tenant,section);
      let q=records.where('kind','==',kind).orderBy(FieldPath.documentId(),kind==='cash'?'desc':'asc').limit(51);
      if(req.query.cursor)q=q.startAfter(str(req.query.cursor,'con trỏ',200));
      const page=await q.get(),docs=page.docs.slice(0,50);
      const rows=docs.map(d=>({id:d.id,...d.data().data}));
      const cs=kind==='bookings'?await bookingCustomers(db,records,rows):[];
      return res.json({rows,customers:cs.map(d=>({id:d.id,name:d.data().data.name})),next:page.size>50?docs.at(-1).id:null});
    }
    if(path==='/api/owner/calendar'&&req.method==='GET'){
      if(role!=='admin')fail(403,'Chỉ chủ tiệm được xem.');
      await requireUnlock(req,user,tenant,'bookings');
      const from=str(req.query.from,'ngày'),to=str(req.query.to,'ngày');
      if(!/^\d{4}-\d{2}-\d{2}$/.test(from)||!/^\d{4}-\d{2}-\d{2}$/.test(to)||to<from||Date.parse(to)-Date.parse(from)>43*86400000)fail(400,'Khoảng ngày không hợp lệ.');
      const rows=await records.where('data.date','>=',from).where('data.date','<=',to).limit(1001).get();
      if(rows.size>1000)fail(409,'Quá nhiều lịch. Hãy chọn khoảng ngày ngắn hơn.');
      const bookings=unpack(rows).bookings,cs=await bookingCustomers(db,records,bookings);
      return res.json({bookings,customers:cs.map(d=>({id:d.id,name:d.data().data.name}))});
    }
    const auditWrite=(tx,action,details)=>tx.create(t.collection('financialAudit').doc(),financialEvent(action,user.uid,details));
    const deletion=path.match(/^\/api\/owner\/delete\/(preview|confirm)$/);
    if(deletion&&req.method==='POST'){
      if(role!=='admin')fail(403,'Chỉ chủ tiệm được xóa.');
      const {kind,id,fingerprint}=req.body||{};
      if(!Object.hasOwn(deletionSections,kind))fail(400,'Loại dữ liệu không hợp lệ.');
      await requireUnlock(req,user,tenant,deletionSections[kind]);
      if(deletion[1]==='preview'){
        const all=unpack(await records.get());
        const plan=deletionPlan(all,kind,id);
        protectFinancial(all,plan);
        return res.json({counts:plan.counts,fingerprint:plan.fingerprint});
      }
      await db.runTransaction(async tx=>{
        const [ts,ms,rs]=await Promise.all([tx.get(t),tx.get(member),tx.get(records)]);
        if(!ts.exists||!ms.exists||ms.data().tenant!==tenant||ms.data().role!=='admin')fail(403,'Không có quyền.');
        const all=unpack(rs),plan=deletionPlan(all,kind,id);
        protectFinancial(all,plan);
        if(plan.fingerprint!==fingerprint)fail(409,'Dữ liệu đã thay đổi. Vui lòng xem lại.');
        if(plan.items.length>400)fail(400,'Có quá nhiều dữ liệu liên quan. Hãy xóa từng phần trước.');
        for(const item of plan.items)tx.delete(records.doc(item.id));
        auditWrite(tx,'delete',{items:plan.items});
        tx.update(t,{revision:FieldValue.increment(1)});
      });
      return res.json({ok:true});
    }
    if(path==='/api/owner/network'&&req.method==='POST'){
      if(role!=='admin')fail(403,'Chỉ chủ tiệm được thay đổi.');
      await requireUnlock(req,user,tenant,'settings');
      const ip=directIp(req.get('x-forwarded-for'),process.env.SPAFLOW_DIRECT_IP_VERIFIED);
      if(!ip)fail(503,'Chưa xác minh được đường truyền IP.');
      await db.runTransaction(async tx=>{
        const ts=await tx.get(t);if(!ts.exists)fail(404,'Không tìm thấy tiệm.');
        tx.update(t,{network:addNetwork(ts.data().network,ip,req.body?.ipv6Subnet===true,req.body?.append===true),revision:FieldValue.increment(1)});
      });
      return res.json({ok:true});
    }
    if(['/api/workforce/device','/api/workforce/clock','/api/owner/devices'].includes(path)&&req.method==='POST'){
      const owner=path==='/api/owner/devices';
      if(owner){
        if(role!=='admin')fail(403,'Chỉ chủ tiệm được duyệt thiết bị.');
        await requireUnlock(req,user,tenant,'attendance');
      }
      const result=await db.runTransaction(async tx=>{
        const [ts,ms,rs]=await Promise.all([tx.get(t),tx.get(member),tx.get(records.where('kind','in',['staff','devices','attendance']))]);
        if(!ts.exists||!ms.exists||ms.data().tenant!==tenant||(owner&&ms.data().role!=='admin'))fail(403,'Không có quyền.');
        const ctx={uid:user.uid,email:user.email,today:today(),time:vnTime(),now:new Date().toISOString(),ip:directIp(req.get('x-forwarded-for'),process.env.SPAFLOW_DIRECT_IP_VERIFIED),network:ts.data().network};
        const all=unpack(rs),plan=owner?deviceDecision(all,req.body||{},ctx):path.endsWith('/device')?deviceRegistration(all,ctx,req.body||{}):deviceClock(all,req.body||{},ctx);
        for(const [kind,row] of plan.writes){const {id,...data}=row;tx.set(records.doc(id),{kind,data});}
        if(plan.writes.length)tx.update(t,{revision:FieldValue.increment(1)});
        return {result:plan.result,error:plan.error,httpCode:plan.httpCode};
      });
      if(result.error)fail(result.httpCode||403,result.error);
      return res.json(result.result);
    }
    const workforceRoute=path.match(/^\/api\/(owner\/workforce|workforce)\/(clock|payroll|payment|reconcile)$/);
    if(workforceRoute&&req.method==='POST'){
      const [,area,action]=workforceRoute;
      if(action==='clock'){
        fail(400,'Vui lòng đăng ký thiết bị trước khi chấm công.');
      }else{
        if(area!=='owner/workforce'||role!=='admin')fail(403,'Chỉ chủ tiệm được truy cập.');
        await requireUnlock(req,user,tenant,'payroll');
      }
      const result=await db.runTransaction(async tx=>{
        const [ts,ms,rs]=await Promise.all([tx.get(t),tx.get(member),tx.get(records.where('kind','in',['staff','earnings','payroll','bookings','adjustments']))]);
        if(!ts.exists||!ms.exists||ms.data().tenant!==tenant||(action!=='clock'&&ms.data().role!=='admin'))fail(403,'Không có quyền.');
        const plan=workforcePlan(action,req.body||{},unpack(rs),{email:user.email,uid:user.uid,today:today(),time:vnTime(),ip:directIp(req.get('x-forwarded-for'),process.env.SPAFLOW_DIRECT_IP_VERIFIED),network:ts.data().network});
        for(const [kind,row] of plan.writes){const {id,...data}=row;tx.set(records.doc(id),{kind,data});}
        if(plan.writes.length)tx.update(t,{revision:FieldValue.increment(1)});
        if(['payroll','payment','reconcile'].includes(action))auditWrite(tx,'workforce-'+action,{records:plan.writes.map(([kind,row])=>({kind,id:row.id,paidAt:row.paidAt||'',total:row.total??null,commission:row.commission??null}))});
        return plan.result;
      });
      return res.json(result);
    }
    if(['/api/owner/familybox/link','/api/owner/familybox/sync'].includes(path)&&req.method==='POST'){
      if(role!=='admin')fail(403,'Chỉ chủ tiệm được liên kết.');
      await requireUnlock(req,user,tenant,'settings');
      if(path.endsWith('/link')){
        await linkFamilySpa(db,tenant,user.email,req.body?.spaId);
        return res.json({ok:true});
      }
      return res.json(await familyPage(db,tenant,req.body?.cursor));
    }
    if(path==='/api/owner/online'&&req.method==='POST'){
      if(role!=='admin')fail(403,'Chỉ chủ tiệm được thay đổi.');
      await requireUnlock(req,user,tenant,'settings');
      if(typeof req.body?.enabled!=='boolean')fail(400,'Dữ liệu không hợp lệ.');
      await t.update({onlineEnabled:req.body.enabled,revision:FieldValue.increment(1)});
      return res.json({ok:true});
    }
    if(path==='/api/owner/members'&&req.method==='POST'){
      if(role!=='admin')fail(403,'Chỉ chủ tiệm được thay đổi.');
      await requireUnlock(req,user,tenant,'settings');
      const email=str(req.body?.email,'email',254);
      let staff;
      try{staff=await getAuth().getUserByEmail(email);}catch{fail(404,'Nhân viên cần tạo và xác minh tài khoản trước.');}
      if(!staff.emailVerified||staff.disabled)fail(400,'Tài khoản nhân viên chưa được xác minh hoặc đã khóa.');
      const ref=memberRef(staff.uid);
      await db.runTransaction(async tx=>{
        const existing=await tx.get(ref);
        if(existing.exists)fail(409,'Tài khoản đã thuộc một tiệm.');
        tx.create(ref,{tenant,role:'staff',uid:staff.uid,email:staff.email});
        tx.update(t,{revision:FieldValue.increment(1)});
      });
      return res.status(201).json({ok:true});
    }
    const removeMember=path.match(/^\/api\/owner\/members\/([A-Za-z0-9_-]+)$/);
    if(removeMember&&req.method==='DELETE'){
      if(role!=='admin')fail(403,'Chỉ chủ tiệm được thay đổi.');
      await requireUnlock(req,user,tenant,'settings');
      const ref=memberRef(removeMember[1]);
      await db.runTransaction(async tx=>{
        const s=await tx.get(ref);
        if(!s.exists||s.data().tenant!==tenant||s.data().role!=='staff')fail(404,'Không tìm thấy nhân viên.');
        tx.delete(ref);
        tx.update(t,{revision:FieldValue.increment(1)});
      });
      return res.json({ok:true});
    }
    if(path==='/api/activity/orders'&&req.method==='POST'){
      const result=await db.runTransaction(async tx=>{
        const [ts,ms,all,prior]=await Promise.all([tx.get(t),tx.get(member),orderData(tx,records,req.body,unpack),priorRequest(tx,t,req.body)]);
        if(!ts.exists||!ms.exists||ms.data().tenant!==tenant||!allow(ms.data(),'createOrders'))fail(403,'Không có quyền.');
        if(prior?.existing)return {id:prior.existing};
        const {newCustomer,booking}=prepareOrder(req.body,all,today(),{rooms:shopRooms(ts.data())});
        if(newCustomer)tx.create(records.doc(newCustomer.id),{kind:'customers',data:(({id,...d})=>({...d,...customerIndex(d)}))(newCustomer)});
        tx.create(records.doc(booking.id),{kind:'bookings',data:(({id,...d})=>d)(booking)});
        if(prior)tx.create(prior.ref,{hash:prior.hash,bookingId:booking.id,at:Date.now()});
        tx.update(t,{revision:FieldValue.increment(1)});
        return {id:booking.id};
      });
      return res.status(201).json(result);
    }
    const orderStatus=path.match(/^\/api\/activity\/orders\/([a-f0-9-]+)\/status$/);
    if(orderStatus&&req.method==='POST'){
      let authorized=false;
      if(role==='admin'&&req.get('x-spaflow-unlock')){await requireUnlock(req,user,tenant,'bookings');authorized=true;}
      await db.runTransaction(async tx=>{
        const [ts,ms,rs]=await Promise.all([tx.get(t),tx.get(member),statusSnapshot(tx,records,orderStatus[1])]);
        if(!ts.exists||!ms.exists||ms.data().tenant!==tenant)fail(403,'Không có quyền.');
        if(req.body?.status==='Hoàn thành'&&!allow(ms.data(),'completeOrders')||!allow(ms.data(),'changeStatus'))fail(403,'Chủ tiệm chưa cấp quyền đổi trạng thái này.');
        const all=unpack(rs),b=all.bookings.find(x=>x.id===orderStatus[1]);
        if(!b)fail(404,'Không tìm thấy đơn.');
        if(all.cash.some(x=>x.bookingId===b.id)&&b.status==='Hoàn thành')fail(409,'Đơn đã có giao dịch tiền. Giữ đơn và ghi hoàn tiền nếu cần.');
        const plan=statusCorrection(all,b,req.body?.status,today(),authorized,shopRooms(ts.data()));
        if(plan.remove.length&&!req.body?.confirmFinancialImpact)fail(409,'Cần xác nhận ảnh hưởng đến thu nhập.');
        for(const x of plan.remove)tx.delete(records.doc(x.id));
        if(plan.earning){const {id,...data}=plan.earning;tx.create(records.doc(id),{kind:'earnings',data});}
        auditWrite(tx,'booking-status',{bookingId:b.id,from:b.status,to:plan.next.status,earning:plan.earning,removed:plan.remove});
        const {id,...data}=plan.next;tx.set(records.doc(id),{kind:'bookings',data});
        tx.update(t,{revision:FieldValue.increment(1)});
      });
      return res.json({ok:true});
    }
    const contact=path.match(/^\/api\/activity\/customers\/([a-f0-9-]+)\/contact$/);
    if(contact&&req.method==='POST'){
      const phone=str(req.body?.phone,'số điện thoại',30,false),birthDate=req.body?.birthDate||'';
      if(!validBirthDate(birthDate,today())||(!phone&&!birthDate))fail(400,'Vui lòng nhập thông tin hợp lệ.');
      const ref=records.doc(contact[1]);
      await db.runTransaction(async tx=>{
        const [rs,ms]=await Promise.all([tx.get(ref),tx.get(member)]);
        if(!ms.exists||ms.data().tenant!==tenant||!allow(ms.data(),'fillContacts')||!rs.exists||rs.data().kind!=='customers')fail(404,'Không tìm thấy khách.');
        const current=rs.data().data,changes={};
        if(phone&&!current.phone)changes['data.phone']=phone;
        if(birthDate&&!current.birthDate){changes['data.birthDate']=birthDate;changes['data.birthKey']=birthDate.slice(5)}
        if(!Object.keys(changes).length)fail(409,'Thông tin đã có. Chủ tiệm có thể chỉnh sửa.');
        tx.update(ref,changes);
        tx.update(t,{revision:FieldValue.increment(1)});
      });
      return res.json({ok:true});
    }
    const match=path.match(/^\/api\/(customers|services|staff|bookings)(?:\/([a-f0-9-]+))?$/);
    if(!match||!['POST','PUT','DELETE'].includes(req.method))fail(404,'Không tìm thấy chức năng.');
    if(role!=='admin')fail(403,'Chỉ chủ tiệm được chỉnh sửa.');
    const [,kind,key]=match;
    await requireUnlock(req,user,tenant,kind);
    if((req.method==='POST'&&key)||(req.method!=='POST'&&!key))fail(400,'Đường dẫn không hợp lệ.');
    const record=records.doc(key||randomUUID());
    const result=await db.runTransaction(async tx=>{
      const [ts,ms,rs]=await Promise.all([tx.get(t),tx.get(member),tx.get(records)]);
      if(!ts.exists||!ms.exists||ms.data().tenant!==tenant||ms.data().role!=='admin')fail(403,'Không có quyền.');
      const all=unpack(rs),existing=key?all[kind].find(x=>x.id===key):null;
      if(key&&!existing)fail(404,'Không tìm thấy dữ liệu.');
      if(req.method==='DELETE'){
        const ref={customers:'customerId',services:'serviceId',staff:'staffId'}[kind];
        if(kind==='bookings'&&existing?.status==='Hoàn thành'||kind==='staff'&&(all.earnings.some(x=>x.staffId===key)||all.payroll.some(x=>x.staffId===key)||all.attendance.some(x=>x.staffId===key)))fail(409,'Dữ liệu đã có thu nhập hoặc chấm công.');
        if(ref&&all.bookings.some(x=>x[ref]===key))fail(409,'Dữ liệu đã có lịch hẹn liên quan.');
        tx.delete(record);
      }else{
        const data=validate(kind,req.body,all,key,shopRooms(ts.data()));
        if(kind==='staff'){guardStaff(existing,data,all);data.salaryHistory=salaryHistory(existing,data,today());}
        if(kind==='staff'&&data.accountEmail&&all.staff.some(x=>x.id!==key&&x.accountEmail===data.accountEmail))fail(409,'Email đã liên kết với KTV khác.');
        if(kind==='bookings'){
          if(existing&&all.cash.some(x=>x.bookingId===key))fail(409,'Đơn đã có giao dịch tiền. Hãy dùng quy trình hoàn tiền.');
          const next={id:record.id,...data};
          const earning=bookingEarning(existing,next,all,today());
          if(next.completedDate||existing?.completedDate)data.completedDate=next.completedDate||existing.completedDate;
          if(earning){const {id,...entry}=earning;tx.create(records.doc(id),{kind:'earnings',data:entry});auditWrite(tx,'booking-completed',{bookingId:next.id,earning});}
        }
        tx.set(record,{kind,data});
        tx.update(t,{revision:FieldValue.increment(1)});
        return {id:record.id,...data};
      }
      tx.update(t,{revision:FieldValue.increment(1)});
      return {ok:true};
    });
    return res.status(req.method==='POST'?201:200).json(result);
  }catch(e){
    if(!e.httpCode)console.error('SpaFlow request failed',e);
    return res.status(e.httpCode||500).json({error:e.httpCode?e.message:'Có lỗi xảy ra. Vui lòng thử lại.'});
  }
});

export const syncFamilyOrders=onSchedule({
 schedule:'every 1 minutes',region:'asia-southeast1',timeoutSeconds:120,maxInstances:1
},async()=>{
 const health=db.doc('spaflowIntegrationState/health');
 try{
  await pollFamilyOrders(db);
  await health.set({lastSuccess:new Date().toISOString(),status:'ok'},{merge:true});
 }catch(e){
  await health.set({lastFailure:new Date().toISOString(),status:'error'},{merge:true});
  console.error(JSON.stringify({severity:'ERROR',event:'family_sync_failed',code:String(e.code||'unknown')}));
  throw e;
 }
});
export const indexCustomers=onSchedule({schedule:'every 1 minutes',region:'asia-southeast1',timeoutSeconds:120,maxInstances:1},
 async()=>migrateDirectory(db,FieldPath));

// The invoker is restricted to the deployment identity on this service only.
// The additional signed request is required before any Firestore read.
export const spaflowBackup=onRequest({
  region:'asia-southeast1', maxInstances:1, concurrency:1, timeoutSeconds:540,
  memory:'1GiB', secrets:['SPAFLOW_BACKUP_KEY'],
  invoker:['github-firebase-deployer@tn-spa-bmt-667.iam.gserviceaccount.com']
},createBackupHandler({
  collect:()=>collectBackup(db), encrypt:seal,
  getKey:()=>backupKey(process.env.SPAFLOW_BACKUP_KEY),
  report:event=>console.error(JSON.stringify({event}))
}));
