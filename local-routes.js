import { financialEvent } from './functions/financial-audit.js';
import { deviceKinds, deviceRegistration, deviceDecision, deviceClock, deviceSelf, deviceAlerts } from './functions/devices.js';
import { deletionSections, deletionPlan, statusCorrection, manualAttendance } from './functions/maintenance.js';
import { randomUUID } from 'node:crypto';
import { hashToken, sections, pinHash, checkPin, newUnlock, unlockLifetime, validUnlock, activityProjection } from './functions/access.js';
import { prepareOrder, nextOrderStatus } from './functions/orders.js';
import { businessKinds, salaryHistory, guardStaff, bookingEarning, totals, audit, workforcePlan, selfProjection, vnTime, networkHash, makeNetwork, addNetwork, networkStatus } from './functions/workforce.js';
import { validBirthDate } from './functions/birth-date.js';
import { validateBranding } from './functions/branding.js';

export async function spaRoutes({req,res,path,url,db,user,body,json,fail,str,list,validate,localDate,verifyPassword,rate,production}){
  const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
  const allFor=tenant=>Object.fromEntries(['customers','services','staff','bookings',...businessKinds,...deviceKinds].map(k=>[k,list(tenant,k)]));
  const enabled=tenant=>!!db.prepare('SELECT online_enabled FROM tenant_options WHERE tenant_id=?').get(tenant)?.online_enabled;
  const branding=tenant=>db.prepare('SELECT logo,version FROM tenant_branding WHERE tenant_id=?').get(tenant);
  const insert=(tenant,kind,record)=>{
    const {id,...data}=record;
    db.prepare('INSERT INTO records VALUES(?,?,?,?,?)').run(id,tenant,kind,JSON.stringify(data),new Date().toISOString());
  };
  const update=(tenant,kind,id,data)=>db.prepare('UPDATE records SET data=? WHERE tenant_id=? AND kind=? AND id=?').run(JSON.stringify(data),tenant,kind,id);
  const auditWrite=(action,details)=>insert(tenant,'financialAudit',{id:randomUUID(),...financialEvent(action,user.id,details)});
  const transact=fn=>{db.exec('BEGIN IMMEDIATE');try{const result=fn();db.exec('COMMIT');return result}catch(e){db.exec('ROLLBACK');throw e}};
  const publicLogo=path.match(/^\/api\/public\/shops\/([a-f0-9-]+)\/logo$/);
  if(publicLogo&&req.method==='GET'){
    const tenant=publicLogo[1];
    if(!uuid.test(tenant)||!enabled(tenant))fail(404,'Tiệm chưa mở đặt lịch online.');
    const brand=branding(tenant);
    json(res,200,{logo:brand?.logo||null,version:brand?.version||null});return true;
  }
  const shop=path.match(/^\/api\/public\/shops\/([a-f0-9-]+)$/);
  if(shop&&req.method==='GET'){
    const tenant=shop[1],t=uuid.test(tenant)&&db.prepare('SELECT name FROM tenants WHERE id=?').get(tenant);
    if(!t||!enabled(tenant))fail(404,'Tiệm chưa mở đặt lịch online.');
    json(res,200,{name:t.name,brandVersion:branding(tenant)?.version||null,today:localDate(),services:list(tenant,'services').map(({id,name,duration,price})=>({id,name,duration,price}))});return true;
  }
  if(path==='/api/public/book'&&req.method==='POST'){
    rate(req);const b=await body(req),tenant=b.tenant;
    if(typeof tenant!=='string'||!uuid.test(tenant)||!enabled(tenant))fail(404,'Tiệm chưa mở đặt lịch online.');
    transact(()=>{const {newCustomer,booking}=prepareOrder(b,allFor(tenant),localDate(),{publicOrder:true});if(newCustomer)insert(tenant,'customers',newCustomer);insert(tenant,'bookings',booking)});
    json(res,201,{ok:true});return true;
  }
  if(!user)return false;
  const tenant=user.tenant_id;
  const network=()=>{const n=db.prepare('SELECT ip_hash FROM tenant_network WHERE tenant_id=?').get(tenant);if(!n)return null;try{return JSON.parse(n.ip_hash)}catch{return {ipHash:n.ip_hash}}};
  const security=()=>db.prepare('SELECT * FROM tenant_security WHERE tenant_id=?').get(tenant);
  const requireOwner=()=>{if(user.role!=='admin')fail(403,'Chỉ chủ tiệm được truy cập.')};
  const unlock=section=>{
    requireOwner();
    const token=req.headers['x-spaflow-unlock'];
    if(!sections.includes(section)||typeof token!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(token))fail(423,'Cần nhập PIN của chủ tiệm.');
    const u=db.prepare('SELECT user_id AS uid,tenant_id AS tenant,section,version,expires FROM unlocks WHERE token_hash=?').get(hashToken(token));
    if(!validUnlock(u,user.id,tenant,section,security()?.version))fail(423,'Phiên mở khóa đã hết hạn.');
  };
  const revision=()=>db.prepare('SELECT revision FROM tenant_revisions WHERE tenant_id=?').get(tenant)?.revision||0;
  if(path==='/api/brand/logo'&&req.method==='GET'){
    const brand=branding(tenant);
    json(res,200,{logo:brand?.logo||null,version:brand?.version||null});return true;
  }
  if(path==='/api/owner/branding'&&req.method==='POST'){
    unlock('settings');
    const change=validateBranding(await body(req,400000));
    transact(()=>{
      db.prepare('UPDATE tenants SET name=? WHERE id=?').run(change.name,tenant);
      if(Object.hasOwn(change,'logo')){
        if(change.logo)db.prepare('INSERT INTO tenant_branding VALUES(?,?,?) ON CONFLICT(tenant_id) DO UPDATE SET logo=excluded.logo,version=excluded.version').run(tenant,change.logo,randomUUID());
        else db.prepare('DELETE FROM tenant_branding WHERE tenant_id=?').run(tenant);
      }
      db.prepare('INSERT INTO tenant_revisions VALUES(?,1) ON CONFLICT(tenant_id) DO UPDATE SET revision=revision+1').run(tenant);
    });
    json(res,200,{ok:true});return true;
  }
  if(path==='/api/sync'&&req.method==='GET'){
    const since=Number(url.searchParams.get('since'));
    if(url.searchParams.get('wait')==='1'&&Number.isSafeInteger(since)&&since>=0){
      const deadline=Date.now()+20000;
      while(!res.destroyed&&revision()===since&&Date.now()<deadline)await new Promise(r=>setTimeout(r,500));
    }
    if(!res.destroyed)json(res,200,{revision:revision()});return true;
  }
  if(path==='/api/state'&&req.method==='GET'){
    json(res,200,{user,brandVersion:branding(tenant)?.version||null,syncRevision:revision(),today:localDate(),pinConfigured:!!security(),onlineEnabled:enabled(tenant),...activityProjection(allFor(tenant),localDate()),deviceAlerts:user.role==='admin'?deviceAlerts(allFor(tenant)):null,workforce:{...selfProjection(allFor(tenant),user.email,localDate()),...deviceSelf(allFor(tenant),{uid:user.id,email:user.email})}});return true;
  }
  if(path==='/api/pin/set'&&req.method==='POST'){
    requireOwner();const b=await body(req);
    const account=db.prepare('SELECT password_hash FROM users WHERE id=?').get(user.id);
    if(!(user.id==='demo-workspace-admin'&&!production)&&!(typeof b.password==='string'&&b.password.length<=256&&verifyPassword(b.password,account.password_hash)))fail(401,'Mật khẩu chưa đúng.');
    const hash=pinHash(b.pin);
    db.prepare('INSERT INTO tenant_security VALUES(?,?,1,0,0) ON CONFLICT(tenant_id) DO UPDATE SET hash=excluded.hash,version=tenant_security.version+1,attempts=0,locked_until=0').run(tenant,hash);
    json(res,200,{ok:true});return true;
  }
  if(path==='/api/pin/unlock'&&req.method==='POST'){
    requireOwner();const b=await body(req);
    if(!sections.includes(b.section))fail(400,'Mục không hợp lệ.');
    const raw=newUnlock();
    const result=transact(()=>{
      const s=security(),now=Date.now();
      if(!s)return 'setup';
      if(s.locked_until>now)return 'locked';
      if(!checkPin(b.pin,s.hash)){
        const attempts=(s.locked_until&&s.locked_until<=now?0:s.attempts)+1;
        db.prepare('UPDATE tenant_security SET attempts=?,locked_until=? WHERE tenant_id=?').run(attempts,attempts>=5?now+900000:0,tenant);return 'wrong';
      }
      db.prepare('UPDATE tenant_security SET attempts=0,locked_until=0 WHERE tenant_id=?').run(tenant);
      db.prepare('DELETE FROM unlocks WHERE expires<=?').run(now);
      db.prepare('INSERT INTO unlocks VALUES(?,?,?,?,?,?)').run(hashToken(raw),user.id,tenant,b.section,s.version,now+unlockLifetime);
      return 'ok';
    });
    if(result==='setup')fail(409,'Chủ tiệm cần thiết lập PIN.');
    if(result==='locked')fail(429,'PIN bị khóa 15 phút do nhập sai nhiều lần.');
    if(result==='wrong')fail(403,'PIN chưa đúng.');
    json(res,200,{unlock:raw});return true;
  }
  if(path==='/api/owner/state'&&req.method==='GET'){
    const section=url.searchParams.get('section');unlock(section);
    const all=allFor(tenant);
    if(section==='attendance'){json(res,200,{attendance:all.attendance,devices:all.devices.map(({uid,...d})=>d),deviceEvents:[...all.deviceEvents].sort((a,b)=>b.at.localeCompare(a.at)).slice(0,200),staff:all.staff.map(({id,name,employmentType,shiftStart,shiftEnd})=>({id,name,employmentType,shiftStart,shiftEnd}))});return true;}
    if(section==='payroll'){json(res,200,{financialAudit:list(tenant,'financialAudit').sort((a,b)=>b.at.localeCompare(a.at)).slice(0,100),earnings:all.earnings,payroll:all.payroll,staff:all.staff.map(({id,name,employmentType,baseSalary})=>({id,name,employmentType,baseSalary})),audit:audit(all)});return true;}
    if(section==='staff'){const sum=totals(all);json(res,200,{staff:all.staff.map(s=>({...s,earnings:sum[s.id]}))});return true;}
    if(section==='settings'){
      const members=db.prepare('SELECT id AS uid,role,email FROM users WHERE tenant_id=?').all(tenant);
      json(res,200,{onlineEnabled:enabled(tenant),networkConfigured:!!network(),networkSubnet:!!network()?.subnetHash,networkProxyReady:true,networkObserved:(req.socket.remoteAddress||'').replace(/^::ffff:/,''),members});return true;
    }
    json(res,200,{[section==='revenue'?'bookings':section]:list(tenant,section==='revenue'?'bookings':section)});return true;
  }
  if(path==='/api/owner/attendance/manual'&&req.method==='POST'){
    unlock('attendance');const b=await body(req);
    transact(()=>{
      const row=manualAttendance(allFor(tenant),b,localDate(),user.id);
      const {id,...data}=row;
      if(list(tenant,'attendance').some(x=>x.id===id))update(tenant,'attendance',id,data);else insert(tenant,'attendance',row);
    });
    json(res,200,{ok:true});return true;
  }
  const deletion=path.match(/^\/api\/owner\/delete\/(preview|confirm)$/);
  if(deletion&&req.method==='POST'){
    const b=await body(req);
    if(!Object.hasOwn(deletionSections,b.kind))fail(400,'Loại dữ liệu không hợp lệ.');
    unlock(deletionSections[b.kind]);
    if(deletion[1]==='preview'){
      const plan=deletionPlan(allFor(tenant),b.kind,b.id);
      json(res,200,{counts:plan.counts,fingerprint:plan.fingerprint});return true;
    }
    transact(()=>{
      const plan=deletionPlan(allFor(tenant),b.kind,b.id);
      if(plan.fingerprint!==b.fingerprint)fail(409,'Dữ liệu đã thay đổi. Vui lòng xem lại.');
      for(const x of plan.items)db.prepare('DELETE FROM records WHERE tenant_id=? AND kind=? AND id=?').run(tenant,x.kind,x.id);
      auditWrite('delete',{items:plan.items});
    });
    json(res,200,{ok:true});return true;
  }
  if(path==='/api/workforce/network-check'&&req.method==='GET'){
    json(res,200,networkStatus((req.socket.remoteAddress||'').replace(/^::ffff:/,''),network()));return true;
  }
  if(path==='/api/owner/network'&&req.method==='POST'){
    unlock('settings');const b=await body(req);
    db.prepare('INSERT INTO tenant_network VALUES(?,?) ON CONFLICT(tenant_id) DO UPDATE SET ip_hash=excluded.ip_hash').run(tenant,JSON.stringify(addNetwork(network(),str(b.ip,'IP công khai',45),b.ipv6Subnet===true,b.append===true)));
    json(res,200,{ok:true});return true;
  }
  if(['/api/workforce/device','/api/workforce/clock','/api/owner/devices'].includes(path)&&req.method==='POST'){
    const owner=path==='/api/owner/devices';
    if(owner)unlock('attendance');
    const b=await body(req);
    const outcome=transact(()=>{
      const ctx={uid:user.id,email:user.email,today:localDate(),time:vnTime(),now:new Date().toISOString(),ip:(req.socket.remoteAddress||'').replace(/^::ffff:/,''),network:network()};
      const all=allFor(tenant),plan=owner?deviceDecision(all,b,ctx):path.endsWith('/device')?deviceRegistration(all,ctx,b):deviceClock(all,b,ctx);
      for(const [kind,row] of plan.writes){
        const {id,...data}=row;
        if(list(tenant,kind).some(x=>x.id===id))update(tenant,kind,id,data);else insert(tenant,kind,row);
      }
      return plan;
    });
    if(outcome.error)fail(outcome.httpCode||403,outcome.error);
    json(res,200,outcome.result);return true;
  }
  const work=path.match(/^\/api\/(owner\/workforce|workforce)\/(clock|payroll|payment|reconcile)$/);
  if(work&&req.method==='POST'){
    const [,area,action]=work;
    if(action==='clock'){fail(400,'Vui lòng đăng ký thiết bị trước khi chấm công.');}
    else {if(area!=='owner/workforce')fail(403,'Không có quyền.');unlock('payroll');}
    const b=await body(req);
    const result=transact(()=>{
      const ip=(req.socket.remoteAddress||'').replace(/^::ffff:/,'');
      const plan=workforcePlan(action,b,allFor(tenant),{email:user.email,uid:user.id,today:localDate(),time:vnTime(),ip,network:network()});
      for(const [kind,row] of plan.writes){
        const {id,...data}=row;
        const existing=list(tenant,kind).some(x=>x.id===id);
        if(existing)update(tenant,kind,id,data);else insert(tenant,kind,row);
      }
      if(['payroll','payment','reconcile'].includes(action))auditWrite('workforce-'+action,{records:plan.writes.map(([kind,row])=>({kind,id:row.id,paidAt:row.paidAt||'',total:row.total??null,commission:row.commission??null}))});
      return plan.result;
    });
    json(res,200,result);return true;
  }
  if(path==='/api/owner/online'&&req.method==='POST'){
    unlock('settings');const b=await body(req);
    if(typeof b.enabled!=='boolean')fail(400,'Dữ liệu không hợp lệ.');
    db.prepare('INSERT INTO tenant_options VALUES(?,?) ON CONFLICT(tenant_id) DO UPDATE SET online_enabled=excluded.online_enabled').run(tenant,Number(b.enabled));
    json(res,200,{ok:true});return true;
  }
  if(path==='/api/activity/orders'&&req.method==='POST'){
    const b=await body(req);
    const result=transact(()=>{const {newCustomer,booking}=prepareOrder(b,allFor(tenant),localDate());if(newCustomer)insert(tenant,'customers',newCustomer);insert(tenant,'bookings',booking);return {id:booking.id}});
    json(res,201,result);return true;
  }
  const status=path.match(/^\/api\/activity\/orders\/([a-f0-9-]+)\/status$/);
  if(status&&req.method==='POST'){
    const b=await body(req);
    let authorized=false;
    if(user.role==='admin'&&req.headers['x-spaflow-unlock']){unlock('bookings');authorized=true;}
    transact(()=>{
      const all=allFor(tenant),row=all.bookings.find(x=>x.id===status[1]);if(!row)fail(404,'Không tìm thấy đơn.');
      const plan=statusCorrection(all,row,b.status,localDate(),authorized);
      if(plan.remove.length&&!b.confirmFinancialImpact)fail(409,'Cần xác nhận ảnh hưởng đến thu nhập.');
      for(const x of plan.remove)db.prepare('DELETE FROM records WHERE tenant_id=? AND kind=? AND id=?').run(tenant,x.kind,x.id);
      if(plan.earning)insert(tenant,'earnings',plan.earning);
      if(plan.earning||plan.remove.length)auditWrite('booking-status',{bookingId:row.id,from:row.status,to:plan.next.status,earning:plan.earning,removed:plan.remove});
      const {id,...data}=plan.next;update(tenant,'bookings',id,data);
    });
    json(res,200,{ok:true});return true;
  }
  const contact=path.match(/^\/api\/activity\/customers\/([a-f0-9-]+)\/contact$/);
  if(contact&&req.method==='POST'){
    const b=await body(req),phone=str(b.phone,'số điện thoại',30,false),birthDate=b.birthDate||'';
    if(!validBirthDate(birthDate,localDate())||(!phone&&!birthDate))fail(400,'Vui lòng nhập thông tin hợp lệ.');
    transact(()=>{const row=list(tenant,'customers').find(x=>x.id===contact[1]);if(!row)fail(404,'Không tìm thấy khách.');const {id,...data}=row,changes={};if(phone&&!row.phone)changes.phone=phone;if(birthDate&&!row.birthDate)changes.birthDate=birthDate;if(!Object.keys(changes).length)fail(409,'Thông tin đã có. Chủ tiệm có thể chỉnh sửa.');update(tenant,'customers',id,{...data,...changes})});
    json(res,200,{ok:true});return true;
  }
  const match=path.match(/^\/api\/(customers|services|staff|bookings)(?:\/([a-f0-9-]+))?$/);
  if(match&&['POST','PUT','DELETE'].includes(req.method)){
    const [,kind,key]=match;unlock(kind);
    if((req.method==='POST'&&key)||(req.method!=='POST'&&!key))fail(400,'Đường dẫn không hợp lệ.');
    const b=req.method==='DELETE'?null:await body(req);
    const result=transact(()=>{
      const all=allFor(tenant),existing=key&&all[kind].find(x=>x.id===key);
      if(key&&!existing)fail(404,'Không tìm thấy dữ liệu.');
      if(req.method==='DELETE'){
        const ref={customers:'customerId',services:'serviceId',staff:'staffId'}[kind];
        if(kind==='bookings'&&existing?.status==='Hoàn thành'||kind==='staff'&&(all.earnings.some(x=>x.staffId===key)||all.payroll.some(x=>x.staffId===key)||all.attendance.some(x=>x.staffId===key)))fail(409,'Dữ liệu đã có thu nhập hoặc chấm công.');
        if(ref&&all.bookings.some(x=>x[ref]===key))fail(409,'Dữ liệu đã có lịch hẹn liên quan.');
        db.prepare('DELETE FROM records WHERE tenant_id=? AND kind=? AND id=?').run(tenant,kind,key);return {ok:true};
      }
      const data=validate(tenant,kind,b,key),id=key||randomUUID();
      if(kind==='staff'){guardStaff(existing,data,all);data.salaryHistory=salaryHistory(existing,data,localDate());}
      if(kind==='staff'&&data.accountEmail&&all.staff.some(x=>x.id!==key&&x.accountEmail===data.accountEmail))fail(409,'Email đã liên kết với KTV khác.');
      if(kind==='bookings'){
        const next={id,...data},earning=bookingEarning(existing,next,all,localDate());
        if(next.completedDate||existing?.completedDate)data.completedDate=next.completedDate||existing.completedDate;
        if(earning){insert(tenant,'earnings',earning);auditWrite('booking-completed',{bookingId:id,earning});}
      }
      if(key)update(tenant,kind,key,data);else insert(tenant,kind,{id,...data});
      return {id,...data};
    });
    json(res,req.method==='POST'?201:200,result);return true;
  }
  return false;
}
