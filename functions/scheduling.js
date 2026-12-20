const fail=(code,message)=>{throw Object.assign(new Error(message),{httpCode:code})};
export const minutes=t=>Number(t?.slice(0,2))*60+Number(t?.slice(3,5));
const clock=/^([01]\d|2[0-3]):[0-5]\d$/;
export function roomList(input){
 if(!Array.isArray(input)||input.length>50)fail(400,'Tối đa 50 phòng.');
 const ids=new Set(),names=new Set();
 return input.map(r=>{
  const id=String(r.id||''),name=String(r.name||'').trim();
  if(!/^[a-zA-Z0-9_-]{1,80}$/.test(id)||!name||name.length>80||ids.has(id)||names.has(name.toLowerCase()))fail(400,'Tên hoặc mã phòng không hợp lệ.');
  ids.add(id);names.add(name.toLowerCase());return {id,name};
 });
}
// Unassigned legacy bookings conservatively occupy one room.
export function reserve({booking,service,staff,bookings,services,rooms=[],excludeId}){
 const duration=booking.duration||service.duration,start=minutes(booking.time),end=start+duration;
 if(!Number.isSafeInteger(duration)||duration<5||end>1440)fail(400,'Thời lượng lịch không hợp lệ.');
 if(staff.status!=='Đang làm việc')fail(409,'KTV đang tạm nghỉ.');
 const shiftStart=staff.shiftStart||staff.workStart||'08:00',shiftEnd=staff.shiftEnd||staff.workEnd||'22:00';
 if(!clock.test(shiftStart)||!clock.test(shiftEnd)||start<minutes(shiftStart)||end>minutes(shiftEnd))fail(409,'Lịch nằm ngoài ca làm việc của KTV.');
 const overlap=bookings.filter(b=>b.id!==excludeId&&b.date===booking.date&&b.status!=='Đã hủy'&&start<minutes(b.time)+(b.duration||services.find(s=>s.id===b.serviceId)?.duration||60)&&minutes(b.time)<end);
 if(overlap.some(b=>b.staffId===staff.id))fail(409,'KTV đã có lịch trong khung giờ này.');
 if(!rooms.length)return {duration,roomId:''};
 const taken=new Set(overlap.map(b=>b.roomId).filter(Boolean));
 const unassigned=overlap.filter(b=>!b.roomId).length;
 const free=rooms.filter(r=>!taken.has(r.id)).slice(unassigned);
 const room=booking.roomId?free.find(r=>r.id===booking.roomId):free[0];
 if(!room)fail(409,'Không còn phòng phù hợp trong khung giờ này.');
 return {duration,roomId:room.id};
}
