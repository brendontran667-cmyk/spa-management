import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';

const dir=mkdtempSync(join(tmpdir(),'spaflow-test-'));
process.env.NODE_ENV='test';
process.env.DATABASE_PATH=join(dir,'test.sqlite');
const {server}=await import('../server.js');
const {openDatabase,createTenant,localDate}=await import('../database.js');

test('tenant isolation, booking validation and CRUD',async()=>{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const base='http://127.0.0.1:'+server.address().port;
  const db=openDatabase();
  const passwordA=randomBytes(24).toString('hex'), passwordB=randomBytes(24).toString('hex');
  createTenant(db,{name:'Tiệm A',email:'a@example.invalid',password:passwordA,adminName:'Admin A'});
  createTenant(db,{name:'Tiệm B',email:'b@example.invalid',password:passwordB,adminName:'Admin B'});
  async function request(path,method='GET',body,cookie){
    const res=await fetch(base+'/api/'+path,{method,headers:{...(method==='GET'?{}:{'Content-Type':'application/json'}),...(cookie?{Cookie:cookie}:{})},...(method==='GET'?{}:{body:JSON.stringify(body||{})})});
    return {status:res.status,data:await res.json(),cookie:res.headers.get('set-cookie')?.split(';')[0]};
  }
  try{
    assert.equal((await request('state')).status,401);
    const a=(await request('login','POST',{email:'a@example.invalid',password:passwordA})).cookie;
    const b=(await request('login','POST',{email:'b@example.invalid',password:passwordB})).cookie;
    assert.ok(a&&b);
    const customer=(await request('customers','POST',{name:'Khách A',phone:'0901234567',birthDate:'1995-06-12'},a)).data;
    assert.equal(customer.birthDate,'1995-06-12');
    assert.equal((await request('customers','POST',{name:'Ngày sai',birthDate:'2001-02-29'},a)).status,400);
    assert.equal((await request('customers','POST',{name:'Ngày tương lai',birthDate:'9999-01-01'},a)).status,400);
    const service=(await request('services','POST',{name:'Massage',category:'Massage',duration:60,price:300000},a)).data;
    const staff=(await request('staff','POST',{name:'Mai',specialty:'Massage',status:'Đang làm việc'},a)).data;
    const booking={customerId:customer.id,serviceId:service.id,staffId:staff.id,date:localDate(),time:'10:00',status:'Đã xác nhận'};
    assert.equal((await request('bookings','POST',booking,a)).status,201);
    assert.equal((await request('bookings','POST',{...booking,time:'10:30'},a)).status,409);
    assert.equal((await request('bookings','POST',booking,b)).status,400);
    assert.equal((await request('customers/'+customer.id,'PUT',{name:'Changed'},b)).status,404);
    assert.equal((await request('customers/'+customer.id,'DELETE',{},a)).status,409);
    assert.equal((await request('state','GET',null,b)).data.customers.length,0);
    assert.equal((await request('customers/'+customer.id,'PUT',{name:'Khách mới'},a)).status,200);
    assert.equal((await request('state','GET',null,a)).data.customers[0].birthDate,'1995-06-12');
    assert.equal((await request('customers/'+customer.id,'PUT',{name:'Khách mới',birthDate:''},a)).data.birthDate,'');
    assert.equal((await request('logout','POST',{},a)).status,200);
    assert.equal((await request('state','GET',null,a)).status,401);
  }finally{
    db.close();
    await new Promise(resolve=>server.close(resolve));
    rmSync(dir,{recursive:true,force:true});
  }
});
