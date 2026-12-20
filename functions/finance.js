import { createHash } from 'node:crypto';
const fail=(code,message)=>{throw Object.assign(new Error(message),{httpCode:code})};
export const vnDay=(date=new Date())=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Ho_Chi_Minh',year:'numeric',month:'2-digit',day:'2-digit'}).format(date);
export function requestKey(value){
 if(typeof value!=='string'||!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(value))fail(400,'Mã yêu cầu không hợp lệ.');
 return value;
}
export function fingerprint(value){
 const canonical=x=>Array.isArray(x)?x.map(canonical):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x;
 return createHash('sha256').update(JSON.stringify(canonical(value))).digest('hex');
}
export function cashTotals(rows){
 return rows.reduce((a,r)=>{if(r.type==='receipt')a.received+=r.amount;else if(r.type==='refund')a.refunded+=r.amount;return a},{received:0,refunded:0});
}
export function cashEntry(body,booking,rows,uid,day){
 if(!booking||booking.status!=='Hoàn thành')fail(409,'Chỉ ghi thu hoặc hoàn cho đơn đã hoàn thành.');
 const {type}=body,amount=Number(body.amount),method=String(body.method||''),reference=String(body.reference||'').trim();
 if(!['receipt','refund'].includes(type)||!Number.isSafeInteger(amount)||amount<=0||!['cash','bank','other'].includes(method)||reference.length<2||reference.length>120)fail(400,'Kiểm tra số tiền, phương thức và mã chứng từ.');
 const {received,refunded}=cashTotals(rows),net=received-refunded;
 if(type==='receipt'&&amount>booking.price-net||type==='refund'&&amount>net)fail(409,'Số tiền vượt số dư có thể ghi nhận.');
 if(rows.some(r=>r.reference===reference))fail(409,'Mã chứng từ đã được ghi nhận cho đơn này.');
 return {bookingId:booking.id,type,amount,method,reference,day,actor:uid};
}
export function salaryAdjustment(body,staff,closed,uid,day){
 const month=String(body.month||''),amount=Number(body.amount),reason=String(body.reason||'').trim();
 if(!staff||!['fulltime','casual'].includes(staff.employmentType)||!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)||!Number.isSafeInteger(amount)||amount===0||Math.abs(amount)>1000000000||reason.length<3||reason.length>500)fail(400,'Kiểm tra KTV, tháng, số tiền và lý do.');
 if(closed)fail(409,'Tháng đã chốt. Hãy ghi điều chỉnh vào tháng khác.');
 return {staffId:staff.id,employmentType:staff.employmentType,month,amount,reason,day,actor:uid,paidAt:''};
}
export function reportDelta(type,amount,share=amount){
 return {gross:type==='receipt'?amount:0,refunds:type==='refund'?amount:0,shopEntitlement:type==='receipt'?share:0};
}
