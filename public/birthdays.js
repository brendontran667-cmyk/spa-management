function daysInMonth(year,month){return new Date(Date.UTC(year,month,0)).getUTCDate()}
export function upcomingBirthdays(customers,today,windowDays=7){
  const start=new Date(today+'T00:00:00Z');
  if(!Number.isFinite(start.getTime())) return [];
  return customers.flatMap(customer=>{
    const birth=customer.birthDate;
    if(typeof birth!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(birth)) return [];
    const month=Number(birth.slice(5,7)),day=Number(birth.slice(8,10));
    if(month<1||month>12||day<1||day>daysInMonth(2000,month)) return [];
    const occurrence=year=>new Date(Date.UTC(year,month-1,Math.min(day,daysInMonth(year,month))));
    let date=occurrence(start.getUTCFullYear());
    if(date<start) date=occurrence(start.getUTCFullYear()+1);
    const daysUntil=Math.round((date-start)/86400000);
    return daysUntil<=windowDays?[{customer,date:date.toISOString().slice(0,10),daysUntil}]:[];
  }).sort((a,b)=>a.daysUntil-b.daysUntil||a.customer.name.localeCompare(b.customer.name,'vi'));
}
