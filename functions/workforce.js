import { isIP } from 'node:net';
import { createHash } from 'node:crypto';

const fail=(httpCode,message)=>{throw Object.assign(new Error(message),{httpCode})};
export const businessKinds=['earnings','attendance','payroll'];
export const monthOf=date=>date.slice(0,7);
export const vnTime=(now=new Date())=>new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Ho_Chi_Minh',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(now);
export function staffFields(b){
 const type=b.employmentType||'';
 if(!['','fulltime','casual'].includes(type))fail(400,'Loại KTV không hợp lệ.');
 const salary=Number(b.baseSalary||0);
 if(!Number.isSafeInteger(salary)||salary<0||salary>1000000000)fail(400,'Lương cố định không hợp lệ.');
 const start=b.shiftStart||'',end=b.shiftEnd||'';
 const time=/^([01]\d|2[0-3]):[0-5]\d$/;
 if(type==='fulltime'&&(!time.test(start)||!time.test(end)||start>=end))fail(400,'Cần giờ bắt đầu và kết thúc cùng ngày cho KTV toàn thời gian.');
 const email=String(b.accountEmail||'').trim().toLowerCase();
 if(email&&(email.length>254||! /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)))fail(400,'Email liên kết không hợp lệ.');
 const workStart=b.workStart||'08:00',workEnd=b.workEnd||'22:00';
 if(type==='casual'&&(!time.test(workStart)||!time.test(workEnd)||workStart>=workEnd))fail(400,'Ca thời vụ phải bắt đầu và kết thúc cùng ngày.');
 return {employmentType:type,baseSalary:type==='fulltime'?salary:0,shiftStart:type==='fulltime'?start:'',shiftEnd:type==='fulltime'?end:'',workStart:type==='casual'?workStart:'',workEnd:type==='casual'?workEnd:'',accountEmail:email};
}
export function earningFor(booking,all,date){
 const id='earning_'+booking.id;
 if(all.earnings.some(x=>x.id===id))return null;
 const staff=all.staff.find(x=>x.id===booking.staffId);
 if(!staff||!['fulltime','casual'].includes(staff.employmentType))fail(409,'Chủ tiệm cần phân loại KTV trước khi hoàn thành đơn.');
 if(!Number.isSafeInteger(booking.price)||booking.price<0)fail(400,'Giá đơn không hợp lệ.');
 const month=monthOf(date);
 if(all.payroll.some(x=>x.staffId===staff.id&&x.month===month))fail(409,'Bảng lương tháng đã chốt.');
 return {id,bookingId:booking.id,staffId:staff.id,date,month,price:booking.price,commission:Math.floor(booking.price/2),employmentType:staff.employmentType,paidAt:'',paidBy:''};
}
export function guardBooking(old,next,all){
 if(!old)return;
 if(all.earnings.some(x=>x.bookingId===old.id)||old.status==='Hoàn thành'){
  for(const k of ['customerId','serviceId','staffId','date','time','price','status'])if(old[k]!==next[k])fail(409,'Đơn đã hoàn thành được khóa để bảo toàn thu nhập.');
 }
}
export function reconcileEarning(booking,all){
 if(booking.status!=='Hoàn thành')fail(400,'Đơn chưa hoàn thành.');
 return earningFor(booking,all,booking.completedDate||booking.date);
}
export function salaryHistory(old,next,today){
 const history=[...(old?.salaryHistory||[])];
 if(next.employmentType!=='fulltime')return [];
 if(!history.length||old?.baseSalary!==next.baseSalary){
  const month=monthOf(today);
  const filtered=history.filter(x=>x.month!==month);
  return [...filtered,{month,amount:next.baseSalary}].sort((a,b)=>a.month.localeCompare(b.month));
 }
 return history;
}
export function makePayroll(staff,month,all,today,confirmedBase){
 if(staff.employmentType!=='fulltime'||!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)||month>=monthOf(today))fail(400,'Chỉ chốt lương toàn thời gian của tháng đã kết thúc.');
 if(all.payroll.some(x=>x.staffId===staff.id&&x.month===month))fail(409,'Tháng này đã chốt lương.');
 const rate=[...(staff.salaryHistory||[])].filter(x=>x.month<=month).sort((a,b)=>b.month.localeCompare(a.month))[0];
 const base=rate?.amount??confirmedBase;
 if(!Number.isSafeInteger(base)||base<0||base>1000000000)fail(409,'Chưa có mức lương lịch sử cho tháng này. Chủ tiệm cần xác nhận mức lương khi chốt.');
 const entries=all.earnings.filter(x=>x.staffId===staff.id&&x.month===month&&x.employmentType==='fulltime');
 const commission=entries.reduce((n,x)=>n+x.commission,0);
 const adjustments=(all.adjustments||[]).filter(x=>x.staffId===staff.id&&x.month===month&&x.employmentType==='fulltime');
 const adjustment=adjustments.reduce((n,x)=>n+x.amount,0);
 if(base+commission+adjustment<0)fail(409,'Tổng lương âm. Hãy kiểm tra điều chỉnh.');
 return {id:'payroll_'+staff.id+'_'+month,staffId:staff.id,month,baseSalary:base,commission,adjustment,adjustmentIds:adjustments.map(x=>x.id),total:base+commission+adjustment,earningIds:entries.map(x=>x.id),paidAt:'',paidBy:''};
}
export function totals(all){
 return Object.fromEntries(all.staff.map(s=>{
  const es=all.earnings.filter(x=>x.staffId===s.id),ps=all.payroll.filter(x=>x.staffId===s.id);
  const commission=es.reduce((n,x)=>n+x.commission,0);
  const base=ps.reduce((n,x)=>n+x.baseSalary,0);
  const adjustment=(all.adjustments||[]).filter(x=>x.staffId===s.id).reduce((n,x)=>n+x.amount,0);
  return [s.id,{commission,base,adjustment,total:commission+base+adjustment,unpaid:es.filter(x=>x.employmentType==='casual'&&!x.paidAt).reduce((n,x)=>n+x.commission,0)}];
 }));
}
export function clientIp(headers,hops){
 if(!Number.isSafeInteger(hops)||hops<1||hops>10)return '';
 const chain=String(headers||'').split(',').map(x=>x.trim());
 if(chain.length<=hops)return '';
 const ip=chain[chain.length-1-hops];
 return isIP(ip)?ip:'';
}
export function trustedClientIp(headers,proxies,requireProxy=false){
 const trusted=new Set(String(proxies||'').split(',').map(x=>x.trim().toLowerCase()).filter(x=>isIP(x)));
 if(!trusted.size)return '';
 const chain=String(headers||'').split(',').map(x=>x.trim().toLowerCase());
 if(!chain.length||chain.some(x=>!isIP(x)))return '';
 let i=chain.length-1,passed=false;
 while(i>=0&&trusted.has(chain[i])){passed=true;i--}
 if(i<0||(requireProxy&&!passed))return '';
 return chain[i];
}
export function networkHash(ip){
 if(!isIP(ip))fail(400,'IP công khai không hợp lệ.');
 return createHash('sha256').update(ip.toLowerCase()).digest('hex');
}
export function normalizeIp(ip){
 if(typeof ip!=='string'||!isIP(ip))return '';
 if(isIP(ip)===4)return ip;
 const hex=new URL('http://['+ip+']/').hostname.slice(1,-1).toLowerCase();
 const mapped=/^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/.exec(hex);
 if(mapped){const a=parseInt(mapped[1],16),b=parseInt(mapped[2],16);return [a>>8,a&255,b>>8,b&255].join('.')}
 return hex;
}
function subnet64(ip){
 const normalized=normalizeIp(ip);
 if(isIP(normalized)!==6)return '';
 const [left,right]=normalized.split('::'),a=left?left.split(':'):[],b=right?right.split(':'):[];
 const groups=right===undefined?a:[...a,...Array(8-a.length-b.length).fill('0'),...b];
 return groups.slice(0,4).map(x=>x.padStart(4,'0')).join(':')+'::/64';
}
const digestNetwork=value=>createHash('sha256').update(value).digest('hex');
export function makeNetwork(ip,ipv6Subnet=false){
 const normalized=normalizeIp(ip);
 if(!normalized)fail(400,'IP công khai không hợp lệ.');
 const prefix=ipv6Subnet?subnet64(normalized):'';
 return {ipHash:networkHash(normalized),...(prefix?{subnetHash:digestNetwork('v6:'+prefix)}:{})};
}
export function addNetwork(existing,ip,ipv6Subnet=false,append=false){
 const next=makeNetwork(ip,ipv6Subnet);
 if(!append||!existing?.ipHash)return next;
 const exact=[...new Set([existing.ipHash,...(existing.extraIpHashes||[]),next.ipHash])];
 const subnets=[...new Set([existing.subnetHash,...(existing.extraSubnetHashes||[]),next.subnetHash].filter(Boolean))];
 if(exact.length>8||subnets.length>8)fail(400,'Chỉ lưu tối đa 8 mạng chấm công.');
 return {ipHash:exact[0],extraIpHashes:exact.slice(1),...(subnets.length?{subnetHash:subnets[0],extraSubnetHashes:subnets.slice(1)}:{})};
}
export function networkMatches(ip,network){
 const normalized=normalizeIp(ip);
 if(!normalized||!network?.ipHash)return false;
 const exact=[network.ipHash,...(network.extraIpHashes||[])];
 if(exact.includes(networkHash(normalized))||exact.includes(networkHash(ip)))return true;
 const prefix=subnet64(normalized);
 return !!(prefix&&[network.subnetHash,...(network.extraSubnetHashes||[])].includes(digestNetwork('v6:'+prefix)));
}
export function networkStatus(ip,network){
 if(!normalizeIp(ip))return {ready:false,configured:!!network?.ipHash,match:false};
 return {ready:true,configured:!!network?.ipHash,match:networkMatches(ip,network),ip:normalizeIp(ip)};
}
export function attendanceAction({staff,records,date,time,ip,network,action}){
 if(staff?.employmentType!=='fulltime')fail(403,'Chỉ KTV toàn thời gian chấm công qua mạng tiệm.');
 if(!ip)fail(503,'Máy chủ chưa xác minh được IP mạng. Vui lòng báo chủ tiệm.');
 if(!network?.ipHash)fail(403,'Chủ tiệm chưa cấu hình mạng chấm công.');
 if(!networkMatches(ip,network))fail(403,'IP hiện tại chưa khớp mạng tiệm. Vui lòng nhờ chủ tiệm kiểm tra Cài đặt → Wi-Fi chấm công.');
 const id='attendance_'+staff.id+'_'+date;
 const old=records.find(x=>x.id===id);
 if(action==='in'){
  if(old)fail(409,'Đã chấm công vào ngày này.');
  return {id,staffId:staff.id,date,clockIn:time,clockOut:'',late:time>staff.shiftStart,early:false};
 }
 if(action==='out'){
  if(!old||old.clockOut||time<old.clockIn)fail(409,'Chưa chấm vào hoặc đã chấm ra.');
  return {...old,clockOut:time,early:time<staff.shiftEnd};
 }
 fail(400,'Thao tác chấm công không hợp lệ.');
}
export function linkedStaff(all,email){
 return all.staff.find(s=>s.accountEmail&&s.accountEmail===String(email||'').toLowerCase()&&s.status==='Đang làm việc');
}
export function workforcePlan(path,body,all,ctx){
 const {email,today,time,ip,network,uid}=ctx;
 const staff=linkedStaff(all,email);
 if(path==='clock'){
  const row=attendanceAction({staff,records:all.attendance,date:today,time,ip,network,action:body.action});
  return {writes:[['attendance',row]],result:{ok:true}};
 }
 if(path==='payroll'){
  const s=all.staff.find(x=>x.id===body.staffId);
  if(!s)fail(404,'Không tìm thấy KTV.');
  const month=String(body.month||'');
  if(all.bookings.some(b=>b.staffId===s.id&&b.status==='Hoàn thành'&&monthOf(b.completedDate||b.date)===month&&!all.earnings.some(e=>e.bookingId===b.id)))fail(409,'Hãy đồng bộ đơn hoàn thành trước khi chốt lương.');
  const row=makePayroll(s,month,all,today,body.confirmedBase===undefined?undefined:Number(body.confirmedBase));
  return {writes:[['payroll',row]],result:{ok:true}};
 }
 if(path==='payment'){
  const kind=body.kind;
  if(!['earnings','payroll','adjustments'].includes(kind))fail(400,'Loại thanh toán không hợp lệ.');
  const row=all[kind].find(x=>x.id===body.id);
  if(!row||row.paidAt||(['earnings','adjustments'].includes(kind)&&row.employmentType!=='casual'))fail(409,'Khoản này không thể xác nhận chi.');
  return {writes:[[kind,{...row,paidAt:today,paidBy:uid}]],result:{ok:true}};
 }
 if(path==='reconcile'){
  const writes=[];let skipped=0;
  for(const b of all.bookings.filter(x=>x.status==='Hoàn thành'&&!all.earnings.some(e=>e.bookingId===x.id))){
   if(writes.length>=150){skipped++;continue}
   try{const row=reconcileEarning(b,all);if(row)writes.push(['earnings',row]);}catch{skipped++}
  }
  return {writes,result:{created:writes.length,skipped}};
 }
 fail(404,'Không tìm thấy chức năng.');
}
export function selfProjection(all,email,today){
 const s=linkedStaff(all,email);
 if(!s)return {staff:null,attendance:[]};
 return {staff:{id:s.id,name:s.name,employmentType:s.employmentType||''},attendance:all.attendance.filter(a=>a.staffId===s.id&&a.date===today).map(({clockIn,clockOut,late,early})=>({clockIn,clockOut,late,early}))};
}
export function audit(all){
 const missing=all.bookings.filter(b=>!all.customers.some(c=>c.id===b.customerId)||!all.services.some(s=>s.id===b.serviceId)||!all.staff.some(s=>s.id===b.staffId));
 const completed=all.bookings.filter(b=>b.status==='Hoàn thành');
 return {orphanBookings:missing.length,completedWithoutEarnings:completed.filter(b=>!all.earnings.some(e=>e.bookingId===b.id)).length,unclassifiedStaff:all.staff.filter(s=>!['fulltime','casual'].includes(s.employmentType)).length};
}
export function bookingEarning(old,next,all,today){
 if(!old&&next.status==='Hoàn thành')fail(400,'Hãy xác nhận đơn trước khi hoàn thành.');
 if(old&&old.status!==next.status&&!({'Chờ xác nhận':['Đã xác nhận','Đã hủy'],'Đã xác nhận':['Hoàn thành','Đã hủy']}[old.status]||[]).includes(next.status))fail(400,'Không thể chuyển trạng thái này.');
 guardBooking(old,next,all);
 if(next.status==='Hoàn thành'&&old?.status!=='Hoàn thành'){
  if(next.date>today)fail(400,'Không thể hoàn thành đơn của ngày tương lai.');
  next.completedDate=today;
  return earningFor(next,all,today);
 }
 return null;
}

export function guardStaff(old,next,all){
 if(!old)return;
 if(old.employmentType&&old.employmentType!==next.employmentType&&[...all.earnings,...all.payroll,...all.attendance].some(x=>x.staffId===old.id))fail(409,'KTV đã có thu nhập hoặc chấm công. Không thể đổi loại KTV trong hồ sơ này.');
}
