import { randomUUID } from 'node:crypto';
const fail=(httpCode,message)=>{throw Object.assign(new Error(message),{httpCode})};
const text=(v,label,max=120,required=true)=>{
  const s=typeof v==='string'?v.trim():'';
  if((required&&!s)||s.length>max)fail(400,'Vui lòng kiểm tra '+label+'.');
  return s;
};
const minutes=t=>Number(t.slice(0,2))*60+Number(t.slice(3));
export function prepareOrder(body,all,today,{publicOrder=false,now=new Date()}={}){
  if(!body||typeof body!=='object')fail(400,'Dữ liệu không hợp lệ.');
  const source=publicOrder?'website':body.source;
  if(!['direct','website'].includes(source))fail(400,'Nguồn đơn không hợp lệ.');
  const date=text(body.date,'ngày'),time=text(body.time,'giờ');
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date||date<today||!/^([01]\d|2[0-3]):[0-5]\d$/.test(time))fail(400,'Ngày hoặc giờ không hợp lệ.');
  if(publicOrder&&date===today){
    const parts=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Ho_Chi_Minh',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(now);
    if(minutes(time)<=minutes(parts))fail(400,'Vui lòng chọn giờ trong tương lai.');
  }
  const service=all.services.find(s=>s.id===body.serviceId);
  if(!service)fail(400,'Dịch vụ không tồn tại.');
  if(minutes(time)+service.duration>1440)fail(400,'Lịch hẹn vượt quá ngày.');
  const available=s=>s.status==='Đang làm việc'&&!all.bookings.some(b=>b.staffId===s.id&&b.date===date&&b.status!=='Đã hủy'&&minutes(time)<minutes(b.time)+(all.services.find(x=>x.id===b.serviceId)?.duration||60)&&minutes(b.time)<minutes(time)+service.duration);
  const staff=body.staffId&&!publicOrder?all.staff.find(s=>s.id===body.staffId&&available(s)):all.staff.find(available);
  if(!staff)fail(409,'Không còn nhân viên phù hợp trong khung giờ này.');
  const phone=text(body.phone,'số điện thoại',30,false);
  let customer=!publicOrder&&body.customerId?all.customers.find(c=>c.id===body.customerId):null;
  if(!publicOrder&&body.customerId&&!customer)fail(400,'Khách hàng không tồn tại.');
  let newCustomer=null;
  if(!customer){
    const name=text(body.name,'tên khách hàng');
    // Match only when both phone and name agree. Public responses never reveal matches.
    if(phone) customer=all.customers.find(c=>c.phone===phone&&c.name.toLocaleLowerCase('vi')===name.toLocaleLowerCase('vi'));
    if(!customer){newCustomer={id:randomUUID(),name,phone,birthDate:'',notes:''};customer=newCustomer;}
  }
  const booking={id:randomUUID(),customerId:customer.id,serviceId:service.id,staffId:staff.id,date,time,status:source==='website'?'Chờ xác nhận':'Đã xác nhận',price:service.price,notes:text(body.notes,'ghi chú',1000,false),source};
  return {newCustomer,booking};
}
export function nextOrderStatus(current,next){
  return ({'Chờ xác nhận':['Đã xác nhận','Đã hủy'],'Đã xác nhận':['Hoàn thành','Đã hủy']}[current]||[]).includes(next);
}
