import { createHash } from 'node:crypto';
import { trustedClientIp, earningFor } from './workforce.js';
const fail=(httpCode,message)=>{throw Object.assign(new Error(message),{httpCode})};
export const deletionSections={customers:'customers',services:'services',staff:'staff',bookings:'bookings',earnings:'payroll',payroll:'payroll',attendance:'attendance'};
const kinds=Object.keys(deletionSections);
export function deletionPlan(all,kind,id){
 if(!kinds.includes(kind)||typeof id!=='string'||!/^[a-zA-Z0-9_-]{1,200}$/.test(id)||!all[kind].some(x=>x.id===id))fail(404,'Không tìm thấy dữ liệu.');
 const sets=Object.fromEntries(kinds.map(k=>[k,new Set()]));sets[kind].add(id);
 let changed=true;
 const add=(k,id)=>{if(id&&!sets[k].has(id)){sets[k].add(id);changed=true}};
 while(changed){
  changed=false;
  for(const b of all.bookings)if(sets.customers.has(b.customerId)||sets.services.has(b.serviceId)||sets.staff.has(b.staffId))add('bookings',b.id);
  for(const e of all.earnings){
   if(sets.bookings.has(e.bookingId)||sets.staff.has(e.staffId))add('earnings',e.id);
   if(sets.earnings.has(e.id))add('bookings',e.bookingId);
  }
  for(const p of all.payroll)if(sets.staff.has(p.staffId)||(p.earningIds||[]).some(id=>sets.earnings.has(id)))add('payroll',p.id);
  for(const a of all.attendance)if(sets.staff.has(a.staffId))add('attendance',a.id);
 }
 const items=kinds.flatMap(k=>[...sets[k]].sort().map(id=>({kind:k,id})));
 if(items.some(x=>x.kind==='payroll'||x.kind==='earnings'&&all.earnings.find(e=>e.id===x.id)?.paidAt))fail(409,'Dữ liệu liên quan đến bảng lương hoặc khoản đã chi. Hãy giữ hồ sơ tài chính để đối soát.');
 const fingerprint=createHash('sha256').update(JSON.stringify(items.map(({kind,id})=>[kind,all[kind].find(x=>x.id===id)||{id}]))).digest('hex');
 return {items,fingerprint,counts:Object.fromEntries(kinds.map(k=>[k,sets[k].size]))};
}
export function statusCorrection(all,booking,status,today,authorized=false){
 const allowed=['Chờ xác nhận','Đã xác nhận','Hoàn thành','Đã hủy'];
 if(!allowed.includes(status)||status===booking.status)fail(400,'Trạng thái không hợp lệ.');
 const sensitive=booking.status==='Hoàn thành'||all.earnings.some(e=>e.bookingId===booking.id);
 if(sensitive&&!authorized)fail(423,'Cần PIN chủ tiệm để sửa đơn đã hoàn thành.');
 const transitions={'Chờ xác nhận':['Đã xác nhận','Đã hủy'],'Đã xác nhận':['Chờ xác nhận','Hoàn thành','Đã hủy'],'Đã hủy':['Chờ xác nhận','Đã xác nhận'],'Hoàn thành':['Đã xác nhận','Đã hủy']};
 if(!(transitions[booking.status]||[]).includes(status))fail(400,'Không thể chuyển trạng thái này.');
 if(status!=='Đã hủy'){
  const staff=all.staff.find(s=>s.id===booking.staffId),service=all.services.find(s=>s.id===booking.serviceId);
  if(!staff||!service||staff.status!=='Đang làm việc')fail(409,'Nhân viên hoặc dịch vụ không còn khả dụng.');
  const min=t=>Number(t?.slice(0,2))*60+Number(t?.slice(3));
  if(all.bookings.some(b=>b.id!==booking.id&&b.staffId===booking.staffId&&b.date===booking.date&&b.status!=='Đã hủy'&&min(booking.time)<min(b.time)+(all.services.find(s=>s.id===b.serviceId)?.duration||60)&&min(b.time)<min(booking.time)+service.duration))fail(409,'Nhân viên đã có lịch trong khoảng giờ này.');
 }
 const earnings=all.earnings.filter(e=>e.bookingId===booking.id);
 const removedEarnings=status==='Hoàn thành'?[]:earnings;
 const ids=new Set(removedEarnings.map(e=>e.id));
 const removedPayroll=all.payroll.filter(p=>(p.earningIds||[]).some(id=>ids.has(id)));
 if(removedPayroll.length||removedEarnings.some(e=>e.paidAt))fail(409,'Đơn đã liên kết với bảng lương hoặc khoản đã chi. Cần đối soát tài chính trước khi sửa.');
 const next={...booking,status};
 let earning=null;
 if(status==='Hoàn thành'&&booking.status!=='Hoàn thành'){
  if(booking.date>today)fail(400,'Không thể hoàn thành đơn của ngày tương lai.');
  next.completedDate=today;
  earning=earningFor(next,all,today);
 }
 if(status!=='Hoàn thành')delete next.completedDate;
 return {next,earning,remove:[...removedEarnings.map(e=>({kind:'earnings',id:e.id})),...removedPayroll.map(p=>({kind:'payroll',id:p.id}))]};
}
export function directIp(headers,configured){
 if(!String(configured||'').split(',').some(Boolean))return '';
 const chain=String(headers||'').split(',').map(x=>x.trim());
 const last=chain.at(-1);
 // The direct endpoint's last hop is verified during deployment.
 if(!last||!trustedClientIp(last,configured)||String(configured).split(',').map(x=>x.trim()).includes(last))return '';
 return last;
}
export function manualAttendance(all,body,today,uid){
 const staff=all.staff.find(s=>s.id===body?.staffId);
 const date=String(body?.date||''),clockIn=String(body?.clockIn||''),clockOut=String(body?.clockOut||''),reason=String(body?.reason||'').trim();
 const time=/^([01]\d|2[0-3]):[0-5]\d$/;
 if(staff?.employmentType!=='fulltime'||!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date||date>today||
    !time.test(clockIn)||(clockOut&&(!time.test(clockOut)||clockOut<clockIn))||!reason||reason.length>500)fail(400,'Kiểm tra KTV, ngày, giờ và lý do.');
 return {id:'attendance_'+staff.id+'_'+date,staffId:staff.id,date,clockIn,clockOut,late:clockIn>staff.shiftStart,early:!!clockOut&&clockOut<staff.shiftEnd,manualReason:reason,updatedBy:uid};
}
