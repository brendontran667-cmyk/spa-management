import http from 'node:http';
import { readFileSync, existsSync } from 'node:fs';
import { resolve, extname } from 'node:path';
import { randomBytes, createHash } from 'node:crypto';
import { openDatabase, seedDemo, verifyPassword, insertRecord, localDate } from './database.js';

const production = process.env.NODE_ENV === 'production';
const db = openDatabase();
if (!production) seedDemo(db);
const publicDir = resolve('public');
const kinds = ['customers','services','staff','bookings'];
const statuses = ['Chờ xác nhận','Đã xác nhận','Hoàn thành','Đã hủy'];
const digest = s => createHash('sha256').update(s).digest('hex');
const list = (tenant,kind) => db.prepare('SELECT id,data FROM records WHERE tenant_id=? AND kind=? ORDER BY created_at DESC').all(tenant,kind).map(r=>({id:r.id,...JSON.parse(r.data)}));
const fail = (code,message) => { throw Object.assign(new Error(message),{code}); };
const attempts = new Map();
function rate(req) {
  const key=req.socket.remoteAddress, now=Date.now();
  let a=attempts.get(key);
  if(!a || now-a.start>600000) { a={start:now,count:0}; attempts.set(key,a); }
  if(++a.count>40) fail(429,'Thử lại sau 10 phút.');
}
function session(req) {
  const token=(req.headers.cookie||'').split(';').map(x=>x.trim()).find(x=>x.startsWith('spa_session='))?.slice(12);
  if(!token) return null;
  return db.prepare('SELECT u.id,u.tenant_id,u.name,u.email,u.role,t.name AS tenant_name FROM sessions s JOIN users u ON u.id=s.user_id JOIN tenants t ON t.id=u.tenant_id WHERE s.token_hash=? AND s.expires>?').get(digest(token),Date.now());
}
function issue(res,user) {
  const token=randomBytes(32).toString('hex');
  db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(digest(token),user.id,Date.now()+86400000);
  res.setHeader('Set-Cookie','spa_session='+token+'; HttpOnly; SameSite=Strict; Path=/; Max-Age=86400'+(production?'; Secure':''));
}
function json(res,code,data) {
  res.writeHead(code,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});
  res.end(JSON.stringify(data));
}
async function body(req) {
  let s='';
  for await (const chunk of req) { s+=chunk; if(s.length>32768) fail(413,'Dữ liệu quá lớn.'); }
  try { return JSON.parse(s||'{}'); } catch { fail(400,'Dữ liệu không hợp lệ.'); }
}
function str(x,label,max=120,required=true) {
  if(typeof x!=='string') x='';
  x=x.trim();
  if((required && !x)||x.length>max) fail(400,'Vui lòng kiểm tra '+label+'.');
  return x;
}
function number(x,label,max) {
  const n=Number(x);
  if(!Number.isSafeInteger(n)||n<0||n>max) fail(400,'Giá trị '+label+' không hợp lệ.');
  return n;
}
function validate(tenant,kind,b,recordId) {
  if(!b || typeof b!=='object' || Array.isArray(b)) fail(400,'Dữ liệu không hợp lệ.');
  if(kind==='customers'){
    const birthDate=Object.hasOwn(b,'birthDate')?b.birthDate:(recordId?list(tenant,'customers').find(x=>x.id===recordId)?.birthDate:'');
    if(!validBirthDate(birthDate,localDate())) fail(400,'Ngày sinh không hợp lệ hoặc nằm trong tương lai.');
    return {name:str(b.name,'tên khách'),phone:str(b.phone,'số điện thoại',30,false),birthDate:birthDate||'',notes:str(b.notes,'ghi chú',1000,false)};
  }
  if(kind==='services') {
    const duration=number(b.duration,'thời lượng',480);
    if(duration<5) fail(400,'Thời lượng tối thiểu 5 phút.');
    return {name:str(b.name,'tên dịch vụ'),category:str(b.category,'nhóm dịch vụ'),duration,price:number(b.price,'giá',1000000000)};
  }
  if(kind==='staff') {
    const status=str(b.status,'trạng thái');
    if(!['Đang làm việc','Tạm nghỉ'].includes(status)) fail(400,'Trạng thái không hợp lệ.');
    return {name:str(b.name,'tên nhân viên'),phone:str(b.phone,'số điện thoại',30,false),specialty:str(b.specialty,'chuyên môn'),status};
  }
  const customerId=str(b.customerId,'khách hàng'),serviceId=str(b.serviceId,'dịch vụ'),staffId=str(b.staffId,'nhân viên');
  const service=list(tenant,'services').find(x=>x.id===serviceId);
  const staff=list(tenant,'staff').find(x=>x.id===staffId);
  if(!service || !staff || !list(tenant,'customers').some(x=>x.id===customerId)) fail(400,'Khách hàng, dịch vụ hoặc nhân viên không tồn tại.');
  const date=str(b.date,'ngày'),time=str(b.time,'giờ'),status=str(b.status,'trạng thái');
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date||!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)||!statuses.includes(status)) fail(400,'Ngày, giờ hoặc trạng thái không hợp lệ.');
  const minutes=t=>Number(t.slice(0,2))*60+Number(t.slice(3));
  if(minutes(time)+service.duration>1440) fail(400,'Lịch hẹn vượt quá ngày.');
  if(status!=='Đã hủy') {
    if(staff.status==='Tạm nghỉ') fail(400,'Nhân viên đang tạm nghỉ.');
    const services=list(tenant,'services');
    const conflict=list(tenant,'bookings').some(x=>x.id!==recordId && x.staffId===staffId && x.date===date && x.status!=='Đã hủy' && minutes(time)<minutes(x.time)+(services.find(s=>s.id===x.serviceId)?.duration||60) && minutes(x.time)<minutes(time)+service.duration);
    if(conflict) fail(409,'Nhân viên đã có lịch trong khoảng giờ này.');
  }
  const old=recordId?list(tenant,'bookings').find(x=>x.id===recordId):null;
  return {customerId,serviceId,staffId,date,time,status,price:old?.serviceId===serviceId?old.price:service.price,notes:str(b.notes,'ghi chú',1000,false)};
}
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.ico':'image/x-icon'};
export const server=http.createServer(async(req,res)=>{
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('X-Frame-Options','DENY');
  res.setHeader('Referrer-Policy','same-origin');
  res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'");
  try {
    const url=new URL(req.url,'http://localhost'), path=url.pathname;
    if(path.startsWith('/api/')) {
      if(!['GET','HEAD'].includes(req.method)) {
        const origin=req.headers.origin;
        const expected=process.env.PUBLIC_ORIGIN || 'http://'+req.headers.host;
        if(origin && origin!==expected) fail(403,'Nguồn yêu cầu không hợp lệ.');
        if(req.headers['sec-fetch-site']==='cross-site') fail(403,'Nguồn yêu cầu không hợp lệ.');
        if(!req.headers['content-type']?.startsWith('application/json')) fail(415,'Cần dữ liệu JSON.');
      }
      if(path==='/api/config' && req.method==='GET') return json(res,200,{demo:!production,today:localDate()});
      if(path==='/api/login' && req.method==='POST') {
        rate(req);
        const b=await body(req), email=str(b.email,'email',254).toLowerCase();
        const user=db.prepare('SELECT * FROM users WHERE email=?').get(email);
        if(typeof b.password!=='string'||b.password.length>256||!user||!verifyPassword(b.password,user.password_hash)) fail(401,'Email hoặc mật khẩu chưa đúng.');
        issue(res,user); return json(res,200,{ok:true});
      }
      if(path==='/api/demo' && req.method==='POST' && !production) {
        rate(req);
        const user=db.prepare('SELECT * FROM users WHERE id=?').get('demo-workspace-admin');
        issue(res,user); return json(res,200,{ok:true});
      }
      const user=session(req);
      if(!user) fail(401,'Vui lòng đăng nhập.');
      if(path==='/api/logout' && req.method==='POST') {
        const token=(req.headers.cookie||'').split(';').map(x=>x.trim()).find(x=>x.startsWith('spa_session='))?.slice(12);
        if(token) db.prepare('DELETE FROM sessions WHERE token_hash=?').run(digest(token));
        res.setHeader('Set-Cookie','spa_session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0'+(production?'; Secure':''));
        return json(res,200,{ok:true});
      }
      if(path==='/api/state' && req.method==='GET') {
        return json(res,200,{user,today:localDate(),...Object.fromEntries(kinds.map(k=>[k,list(user.tenant_id,k)]))});
      }
      const match=path.match(/^\/api\/(customers|services|staff|bookings)(?:\/([a-f0-9-]+))?$/);
      if(match && ['POST','PUT','DELETE'].includes(req.method)) {
        const [,kind,key]=match, tenant=user.tenant_id;
        if(user.role!=='admin') fail(403,'Chỉ quản trị viên được chỉnh sửa.');
        if((req.method==='POST' && key)||(req.method!=='POST'&&!key)) fail(400,'Đường dẫn không hợp lệ.');
        const existing=key?list(tenant,kind).find(x=>x.id===key):null;
        if(key&&!existing) fail(404,'Không tìm thấy dữ liệu.');
        if(req.method==='DELETE') {
          const ref={customers:'customerId',services:'serviceId',staff:'staffId'}[kind];
          if(ref && list(tenant,'bookings').some(x=>x[ref]===key)) fail(409,'Dữ liệu đã có lịch hẹn liên quan.');
          db.prepare('DELETE FROM records WHERE tenant_id=? AND kind=? AND id=?').run(tenant,kind,key);
          return json(res,200,{ok:true});
        }
        const data=validate(tenant,kind,await body(req),key);
        if(key) db.prepare('UPDATE records SET data=? WHERE tenant_id=? AND kind=? AND id=?').run(JSON.stringify(data),tenant,kind,key);
        return json(res,key?200:201,key?{id:key,...data}:insertRecord(db,tenant,kind,data));
      }
      fail(404,'Không tìm thấy chức năng.');
    }
    if(!['GET','HEAD'].includes(req.method)) fail(405,'Phương thức không hợp lệ.');
    const file=resolve(publicDir,'.'+decodeURIComponent(path==='/'?'/index.html':path));
    if(!file.startsWith(publicDir+'/') || !existsSync(file) || !types[extname(file)]) fail(404,'Không tìm thấy trang.');
    res.writeHead(200,{'Content-Type':types[extname(file)]});
    res.end(req.method==='HEAD'?'':readFileSync(file));
  } catch(e) {
    if(!e.code || typeof e.code!=='number') console.error(e);
    if(!res.headersSent) json(res,typeof e.code==='number'?e.code:500,{error:typeof e.code==='number'?e.message:'Có lỗi xảy ra. Vui lòng thử lại.'});
    else res.end();
  }
});
if(process.env.NODE_ENV!=='test') server.listen(Number(process.env.PORT||3000),'0.0.0.0',()=>console.log('Spa Management: http://localhost:'+ (process.env.PORT||3000)));
import { validBirthDate } from './functions/birth-date.js';
