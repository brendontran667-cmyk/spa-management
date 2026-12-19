import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomBytes, randomInt } from 'node:crypto';

const dir=mkdtempSync(join(tmpdir(),'spaflow-test-'));
process.env.NODE_ENV='test';
process.env.DATABASE_PATH=join(dir,'test.sqlite');
const {server}=await import('../server.js');
const {openDatabase,createTenant,localDate,hashPassword,id}=await import('../database.js');

test('owner PIN, activity orders, online booking and tenant isolation',async()=>{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const base='http://127.0.0.1:'+server.address().port;
  const db=openDatabase(),passwordA=randomBytes(24).toString('hex'),passwordB=randomBytes(24).toString('hex');
  const pin=String(randomInt(100000,1000000));
  const tenant=createTenant(db,{name:'Tiệm A',email:'a@example.invalid',password:passwordA,adminName:'Admin A'});
  createTenant(db,{name:'Tiệm B',email:'b@example.invalid',password:passwordB,adminName:'Admin B'});
  db.prepare('INSERT INTO users VALUES(?,?,?,?,?,?)').run(id(),tenant,'staff@example.invalid',hashPassword(passwordA),'Nhân viên','staff');
  async function request(path,method='GET',body,cookie,unlock){
    const res=await fetch(base+'/api/'+path,{method,headers:{...(method==='GET'?{}:{'Content-Type':'application/json'}),...(cookie?{Cookie:cookie}:{}),...(unlock?{'X-SpaFlow-Unlock':unlock}:{})},...(method==='GET'?{}:{body:JSON.stringify(body||{})})});
    return {status:res.status,data:await res.json(),cookie:res.headers.get('set-cookie')?.split(';')[0]};
  }
  try{
    assert.equal((await request('state')).status,401);
    const a=(await request('login','POST',{email:'a@example.invalid',password:passwordA})).cookie;
    const b=(await request('login','POST',{email:'b@example.invalid',password:passwordB})).cookie;
    const staff=(await request('login','POST',{email:'staff@example.invalid',password:passwordA})).cookie;
    assert.ok(a&&b&&staff);
    assert.equal((await request('pin/set','POST',{pin,password:passwordA},staff)).status,403);
    assert.equal((await request('pin/set','POST',{pin,password:'incorrect'},a)).status,401);
    assert.equal((await request('pin/set','POST',{pin,password:passwordA},a)).status,200);
    assert.equal((await request('pin/unlock','POST',{pin,section:'customers'},staff)).status,403);
    assert.equal((await request('customers','POST',{name:'Blocked'},a)).status,423);
    const unlock=async section=>(await request('pin/unlock','POST',{pin,section},a)).data.unlock;
    const customersKey=await unlock('customers'),servicesKey=await unlock('services'),staffKey=await unlock('staff'),settingsKey=await unlock('settings');
    assert.ok(customersKey&&servicesKey&&staffKey&&settingsKey);
    assert.equal((await request('services','POST',{name:'Blocked'},a,customersKey)).status,423);
    assert.equal((await request('owner/state?section=customers','GET',null,staff,customersKey)).status,403);
    assert.equal((await request('owner/state?section=customers','GET',null,b,customersKey)).status,423);
    const service=(await request('services','POST',{name:'Massage',category:'Massage',duration:60,price:300000},a,servicesKey)).data;
    const employee=(await request('staff','POST',{name:'Mai',specialty:'Massage',status:'Đang làm việc',employmentType:'casual',accountEmail:'staff@example.invalid'},a,staffKey)).data;
    assert.ok(service.id&&employee.id);
    const order={source:'direct',name:'Khách mới',serviceId:service.id,staffId:employee.id,date:localDate(),time:'10:00'};
    const created=await request('activity/orders','POST',order,staff);
    assert.equal(created.status,201);
    assert.equal((await request('activity/orders','POST',{...order,time:'10:30'},staff)).status,409);
    assert.equal((await request('activity/orders','POST',order,b)).status,400);
    const activity=(await request('state','GET',null,staff)).data;
    assert.equal(activity.customers[0].name,'Khách mới');
    assert.equal(activity.customers[0].needsPhone,true);
    assert.equal(activity.customers[0].phone,undefined);
    assert.equal(activity.bookings[0].price,undefined);
    assert.equal((await request('activity/customers/'+activity.customers[0].id+'/contact','POST',{phone:'0901234567'},staff)).status,200);
    assert.equal((await request('activity/orders/'+created.data.id+'/status','POST',{status:'Hoàn thành'},staff)).status,200);
    const payrollKey=await unlock('payroll');
    const payrollData=(await request('owner/state?section=payroll','GET',null,a,payrollKey)).data;
    assert.equal(payrollData.earnings.length,1);
    assert.equal(payrollData.earnings[0].commission,150000);
    assert.equal((await request('owner/workforce/payment','POST',{kind:'earnings',id:payrollData.earnings[0].id},staff,payrollKey)).status,403);
    assert.equal((await request('owner/workforce/payment','POST',{kind:'earnings',id:payrollData.earnings[0].id},a,payrollKey)).status,200);
    assert.equal((await request('owner/workforce/payment','POST',{kind:'earnings',id:payrollData.earnings[0].id},a,payrollKey)).status,409);
    assert.equal((await request('owner/state?section=staff','GET',null,a,staffKey)).data.staff[0].earnings.total,150000);
    const fullStaff=(await request('staff','POST',{name:'An',specialty:'Massage',status:'Đang làm việc',employmentType:'fulltime',baseSalary:5000000,shiftStart:'08:00',shiftEnd:'17:00',accountEmail:'a@example.invalid'},a,staffKey)).data;
    assert.ok(fullStaff.id);
    assert.equal((await request('owner/network','POST',{ip:'127.0.0.1'},a,settingsKey)).status,200);
    assert.equal((await request('workforce/clock','POST',{action:'in'},a)).status,200);
    assert.equal((await request('workforce/clock','POST',{action:'out'},a)).status,200);
    assert.equal((await request('workforce/clock','POST',{action:'in'},staff)).status,403);
    assert.equal((await request('public/shops/'+tenant)).status,404);
    assert.equal((await request('owner/online','POST',{enabled:true},a,settingsKey)).status,200);
    assert.equal((await request('public/shops/'+tenant)).data.services[0].name,'Massage');
    assert.equal((await request('public/book','POST',{tenant,name:'Khách online',serviceId:service.id,date:localDate(1),time:'12:00'})).status,201);
    const full=(await request('owner/state?section=customers','GET',null,a,customersKey)).data.customers;
    assert.equal(full.length,2);assert.equal(full.find(c=>c.name==='Khách mới').phone,'0901234567');
    assert.equal((await request('state','GET',null,b)).data.customers.length,0);
    assert.equal((await request('pin/set','POST',{pin:String(randomInt(100000,1000000)),password:passwordA},a)).status,200);
    assert.equal((await request('owner/state?section=customers','GET',null,a,customersKey)).status,423);
    const wrong='bad';
    for(let i=0;i<5;i++)assert.equal((await request('pin/unlock','POST',{pin:wrong,section:'customers'},a)).status,403);
    assert.equal((await request('pin/unlock','POST',{pin:wrong,section:'customers'},a)).status,429);
    assert.equal((await request('logout','POST',{},a)).status,200);
    assert.equal((await request('state','GET',null,a)).status,401);
  }finally{
    db.close();await new Promise(resolve=>server.close(resolve));rmSync(dir,{recursive:true,force:true});
  }
});
