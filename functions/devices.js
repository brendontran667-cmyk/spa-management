import { createHash, randomUUID } from 'node:crypto';
import { isIP } from 'node:net';
import { linkedStaff, networkStatus, attendanceAction } from './workforce.js';
const fail=(httpCode,message)=>{throw Object.assign(new Error(message),{httpCode})};
export const deviceKinds=['devices','deviceEvents'];
export function deviceId(uid,token){
 if(typeof token!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(token))fail(400,'Mã thiết bị không hợp lệ.');
 return createHash('sha256').update(uid+'|'+token).digest('hex');
}
export function deviceRegistration(all,ctx,body){
 const staff=linkedStaff(all,ctx.email);
 if(staff?.employmentType!=='fulltime')fail(403,'Chỉ KTV toàn thời gian đăng ký thiết bị chấm công.');
 const id=deviceId(ctx.uid,body.token);
 const existing=all.devices.find(d=>d.id===id);
 if(existing)return {writes:[],result:{id,status:existing.status}};
 const label=String(body.label||'Trình duyệt').trim().slice(0,80)||'Trình duyệt';
 const device={id,uid:ctx.uid,staffId:staff.id,label,status:'pending',createdAt:ctx.now};
 const event={id:randomUUID(),deviceId:id,staffId:staff.id,uid:ctx.uid,type:'new',ip:ctx.ip||'',at:ctx.now};
 return {writes:[['devices',device],['deviceEvents',event]],result:{id,status:'pending'}};
}
export function deviceDecision(all,body,ctx){
 const d=all.devices.find(x=>x.id===body.id);
 if(!d||!['approved','revoked'].includes(body.status))fail(400,'Thiết bị hoặc trạng thái không hợp lệ.');
 return {writes:[['devices',{...d,status:body.status,reviewedAt:ctx.now,reviewedBy:ctx.uid}],
 ['deviceEvents',{id:randomUUID(),deviceId:d.id,staffId:d.staffId,uid:ctx.uid,type:body.status,ip:ctx.ip||'',at:ctx.now}]],result:{ok:true}};
}
export function deviceClockCheck(all,body,ctx){
 const staff=linkedStaff(all,ctx.email),id=deviceId(ctx.uid,body.token);
 const d=all.devices.find(x=>x.id===id&&x.uid===ctx.uid&&x.staffId===staff?.id);
 let error='',reason='';
 if(!d||d.status!=='approved'){error='Thiết bị chưa được chủ tiệm duyệt.';reason=error;}
 else {
  const net=networkStatus(ctx.ip,ctx.network);
  if(!net.ready)error='Máy chủ chưa xác minh được IP mạng. Vui lòng báo chủ tiệm.';
  else if(!net.configured)error='Chủ tiệm chưa cấu hình mạng chấm công.';
  else if(!net.match)error='IP hiện tại chưa khớp mạng tiệm. Hãy nhờ chủ tiệm kiểm tra cấu hình Wi-Fi.';
  reason=error;
 }
 return {error,event:{id:randomUUID(),deviceId:id,staffId:staff?.id||'',uid:ctx.uid,type:error?'denied':'clock-'+(body.action==='out'?'out':'in'),ip:ctx.ip||'',at:ctx.now,...(reason?{reason}:{})}};
}
export function deviceSelf(all,ctx){
 const staff=linkedStaff(all,ctx.email);
 return {devices:all.devices.filter(d=>d.uid===ctx.uid&&d.staffId===staff?.id).map(({id,label,status})=>({id,label,status}))};
}

export function deviceClock(all,body,ctx){
 if(!['in','out'].includes(body.action))fail(400,'Thao tác không hợp lệ.');
 const {error,event}=deviceClockCheck(all,body,ctx);
 if(error)return {writes:[['deviceEvents',event]],error};
 try{
  const staff=linkedStaff(all,ctx.email);
  const row=attendanceAction({staff,records:all.attendance,date:ctx.today,time:ctx.time,ip:ctx.ip,network:ctx.network,action:body.action});
  if(body.action==='in'){row.deviceId=event.deviceId;row.ipIn=ctx.ip;}
  else {row.deviceIdOut=event.deviceId;row.ipOut=ctx.ip;}
  return {writes:[['attendance',row],['deviceEvents',event]],result:{ok:true}};
 }catch(e){
  if(!e.httpCode)throw e;
  return {writes:[['deviceEvents',{...event,type:'denied',reason:e.message}]],error:e.message,httpCode:e.httpCode};
 }
}
export function deviceAlerts(all,now=Date.now()){
 return {
  pending:all.devices.filter(d=>d.status==='pending').length,
  denied:all.deviceEvents.filter(e=>e.type==='denied'&&Date.parse(e.at)>now-86400000).length
 };
}
