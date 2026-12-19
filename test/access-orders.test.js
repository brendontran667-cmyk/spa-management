import test from 'node:test';
import assert from 'node:assert/strict';
import { randomInt } from 'node:crypto';
import { pinHash,checkPin,validUnlock,activityProjection } from '../functions/access.js';
import { prepareOrder,nextOrderStatus } from '../functions/orders.js';

test('PIN hashes and scoped, expiring unlocks',()=>{
  const pin=String(randomInt(100000,1000000)),hash=pinHash(pin);
  assert.notEqual(hash,pin);assert.equal(checkPin(pin,hash),true);
  assert.equal(checkPin(String((Number(pin)+1)%1000000).padStart(6,'0'),hash),false);
  const record={uid:'owner',tenant:'shop',section:'customers',version:2,expires:1000};
  assert.equal(validUnlock(record,'owner','shop','customers',2,999),true);
  for(const args of [['staff','shop','customers',2,999],['owner','other','customers',2,999],['owner','shop','staff',2,999],['owner','shop','customers',3,999],['owner','shop','customers',2,1000]])
    assert.equal(validUnlock(record,...args),false);
});
test('activity exposes operational details without private customer fields or revenue',()=>{
  const result=activityProjection({customers:[{id:'c',name:'Khách',phone:'0901234567',birthDate:'1990-12-20',notes:'private'}],services:[],staff:[],bookings:[{id:'b',customerId:'c',date:'2026-12-19',time:'10:00',price:123,notes:'private'}]},'2026-12-19');
  assert.equal(result.customers[0].phone,undefined);assert.equal(result.customers[0].birthDate,undefined);
  assert.equal(result.bookings[0].price,undefined);assert.equal(result.bookings[0].notes,undefined);
  assert.equal(result.birthdayReminders[0].daysUntil,1);
});
test('online orders are pending, reuse matching contacts and reject past times',()=>{
  const all={customers:[{id:'c',name:'An',phone:'0901234567'}],services:[{id:'s',duration:60,price:200000}],staff:[{id:'e',status:'Đang làm việc'}],bookings:[]};
  const body={name:'An',phone:'0901234567',serviceId:'s',date:'2026-12-19',time:'10:00'};
  assert.throws(()=>prepareOrder(body,all,'2026-12-19',{publicOrder:true,now:new Date('2026-12-19T04:00:00Z')}));
  const result=prepareOrder({...body,time:'12:00'},all,'2026-12-19',{publicOrder:true,now:new Date('2026-12-19T04:00:00Z')});
  assert.equal(result.newCustomer,null);assert.equal(result.booking.customerId,'c');
  assert.equal(result.booking.source,'website');assert.equal(result.booking.status,'Chờ xác nhận');
  assert.equal(nextOrderStatus('Chờ xác nhận','Hoàn thành'),false);
});
