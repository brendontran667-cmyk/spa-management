import { randomBytes, scryptSync, timingSafeEqual, createHash } from 'node:crypto';
export const hashToken=value=>createHash('sha256').update(value).digest('hex');
export const sections=['customers','services','staff','bookings','revenue','settings','attendance','payroll'];
export function pinHash(pin){
  if(typeof pin!=='string'||!/^\d{6}$/.test(pin)) throw Object.assign(new Error('PIN phải gồm đúng 6 chữ số.'),{httpCode:400});
  const salt=randomBytes(16).toString('hex');
  return salt+':'+scryptSync(pin,salt,32).toString('hex');
}
export function checkPin(pin,stored){
  if(typeof pin!=='string'||!/^\d{6}$/.test(pin)||typeof stored!=='string') return false;
  try{
    const [salt,hash]=stored.split(':');
    const expected=Buffer.from(hash,'hex');
    return expected.length===32&&timingSafeEqual(expected,scryptSync(pin,salt,32));
  }catch{return false}
}
export const newUnlock=()=>randomBytes(32).toString('base64url');
export const unlockLifetime=10*60*1000;
export function validUnlock(record,uid,tenant,section,version,now=Date.now()){
  return !!record&&record.uid===uid&&record.tenant===tenant&&record.section===section&&record.version===version&&record.expires>now;
}
export function activityProjection(all,today){
  const end=new Date(today+'T00:00:00Z');end.setUTCDate(end.getUTCDate()+7);
  const last=end.toISOString().slice(0,10);
  const reminders=all.customers.flatMap(c=>{
    if(!/^\d{4}-\d{2}-\d{2}$/.test(c.birthDate||'')) return [];
    const month=Number(c.birthDate.slice(5,7)), day=Number(c.birthDate.slice(8,10));
    if(month<1||month>12||day<1||day>31) return [];
    const year=Number(today.slice(0,4));
    const occurrence=y=>String(y)+'-'+String(month).padStart(2,'0')+'-'+String(Math.min(day,new Date(Date.UTC(y,month,0)).getUTCDate())).padStart(2,'0');
    let date=occurrence(year);if(date<today)date=occurrence(year+1);
    if(date>last)return [];
    return [{customer:{id:c.id,name:c.name},date,daysUntil:Math.round((Date.parse(date)-Date.parse(today))/86400000)}];
  }).sort((a,b)=>a.daysUntil-b.daysUntil);
  return {
    customers:all.customers.map(({id,name,phone,birthDate})=>({id,name,needsPhone:!phone,needsBirthDate:!birthDate})),
    services:all.services.map(({id,name,duration,price})=>({id,name,duration,price})),
    staff:all.staff.map(({id,name,status})=>({id,name,status})),
    bookings:all.bookings.filter(b=>b.date>=today&&b.date<=last).map(({id,customerId,serviceId,staffId,date,time,status,source})=>({id,customerId,serviceId,staffId,date,time,status,source:source||'direct'})),
    birthdayReminders:reminders
  };
}
