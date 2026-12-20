import test from 'node:test';
import assert from 'node:assert/strict';
import { deletionPlan, statusCorrection, directIp } from '../functions/maintenance.js';
const all=()=>({customers:[{id:'c'}],services:[{id:'v',duration:60}],staff:[{id:'s',status:'Đang làm việc',employmentType:'fulltime'}],bookings:[{id:'b',customerId:'c',serviceId:'v',staffId:'s',date:'2026-12-19',time:'09:00',price:300000,status:'Hoàn thành'}],earnings:[{id:'earning_b',bookingId:'b',staffId:'s'}],payroll:[{id:'payroll_s_2026-12',staffId:'s',earningIds:['earning_b']}],attendance:[{id:'a',staffId:'s'}]});
test('deletion protects payroll and paid earnings',()=>{
 const a=all();assert.throws(()=>deletionPlan(a,'customers','c'),{httpCode:409});
 assert.throws(()=>deletionPlan(a,'staff','s'),{httpCode:409});
 a.payroll=[];a.earnings[0].paidAt='2026-12-19';
 assert.throws(()=>deletionPlan(a,'earnings','earning_b'),{httpCode:409});
 a.earnings=[];assert.equal(deletionPlan(a,'customers','c').counts.bookings,1);
});
test('completed status protects closed payroll',()=>{
 const a=all();assert.throws(()=>statusCorrection(a,a.bookings[0],'Đã hủy','2026-12-19'),{httpCode:423});
 assert.throws(()=>statusCorrection(a,a.bookings[0],'Đã hủy','2026-12-19',true),{httpCode:409});
 a.payroll=[];const p=statusCorrection(a,a.bookings[0],'Đã hủy','2026-12-19',true);
 assert.equal(p.next.status,'Đã hủy');assert.equal(p.remove.length,1);
});
test('direct network detection requires verified ingress and rejects malformed chains',()=>{
 assert.equal(directIp('192.0.2.1, 203.0.113.1',false),'');
 assert.equal(directIp('198.51.100.9, 192.0.2.1',true),'192.0.2.1');
 assert.equal(directIp('bad, 192.0.2.1',true),'');
 assert.equal(directIp('192.0.2.1',''),'');
});
