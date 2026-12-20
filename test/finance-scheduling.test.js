import test from 'node:test';
import assert from 'node:assert/strict';
import { cashEntry,cashTotals,fingerprint,salaryAdjustment,requestKey } from '../functions/finance.js';
import { reserve,roomList } from '../functions/scheduling.js';
import { customerIndex,birthdayKeys,nameKey } from '../functions/directory.js';
import { makePayroll } from '../functions/workforce.js';
const booking={id:'b',status:'Hoàn thành',price:300000};
const cash={type:'receipt',amount:200000,method:'cash',reference:'R01'};
test('partial receipts, refunds and duplicate references are bounded',()=>{
 const r=cashEntry(cash,booking,[],'owner','2026-12-20');
 assert.deepEqual(cashTotals([r]),{received:200000,refunded:0});
 const refund=cashEntry({...cash,type:'refund',amount:50000,reference:'F01'},booking,[r],'owner','2026-12-20');
 assert.deepEqual(cashTotals([r,refund]),{received:200000,refunded:50000});
 for(const x of [{...cash,amount:100001},{...cash,type:'refund',amount:200001},{...cash,reference:'R01'}])
  assert.throws(()=>cashEntry(x,booking,[r],'owner','2026-12-20'),{httpCode:409});
 assert.throws(()=>cashEntry(cash,{...booking,status:'Đã hủy'},[],'owner','2026-12-20'),{httpCode:409});
});
test('idempotency hashes are canonical and request IDs are validated',()=>{
 assert.equal(fingerprint({a:1,b:2}),fingerprint({b:2,a:1}));
 assert.throws(()=>requestKey('../bad'),{httpCode:400});
});
test('salary adjustments apply to the selected open month',()=>{
 const staff={id:'s',employmentType:'fulltime',baseSalary:5000000,salaryHistory:[{month:'2026-01',amount:5000000}]};
 const adj=salaryAdjustment({month:'2026-11',amount:-100000,reason:'Điều chỉnh'},staff,false,'u','2026-12-20');
 const p=makePayroll(staff,'2026-11',{payroll:[],earnings:[],adjustments:[{id:'a',...adj}]},'2026-12-20');
 assert.equal(p.total,4900000);assert.deepEqual(p.adjustmentIds,['a']);
 assert.throws(()=>salaryAdjustment({month:'2026-11',amount:1,reason:'test'},staff,true,'u','2026-12-20'),{httpCode:409});
});
test('room, shift and frozen duration prevent overlapping appointments',()=>{
 const service={id:'v',duration:60},staff={id:'s',status:'Đang làm việc',shiftStart:'08:00',shiftEnd:'17:00'};
 const rooms=roomList([{id:'r',name:'Phòng 1'}]);
 const base={booking:{date:'2026-12-20',time:'10:00'},service,staff,services:[service],rooms,bookings:[]};
 assert.deepEqual(reserve(base),{duration:60,roomId:'r'});
 assert.throws(()=>reserve({...base,booking:{...base.booking,time:'16:30'}}),{httpCode:409});
 assert.throws(()=>reserve({...base,bookings:[{id:'b',date:'2026-12-20',time:'10:30',duration:30,staffId:'other',roomId:'r',status:'Đã xác nhận'}]}),{httpCode:409});
 assert.throws(()=>roomList([{id:'r',name:'A'},{id:'r',name:'B'}]),{httpCode:400});
});
test('directory supports Vietnamese names and leap day reminders',()=>{
 assert.equal(nameKey(' Đặng Thị Ánh '),'dang thi anh');
 assert.deepEqual(customerIndex({name:'Ánh',birthDate:'2000-02-29'}),{nameKey:'anh',birthKey:'02-29'});
 assert.ok(birthdayKeys('2027-02-28').includes('02-29'));
});
