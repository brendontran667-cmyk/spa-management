import test from 'node:test';
import assert from 'node:assert/strict';
import { deletionPlan, statusCorrection, directIp } from '../functions/maintenance.js';
const all=()=>({customers:[{id:'c'}],services:[{id:'v',duration:60}],staff:[{id:'s',status:'Đang làm việc',employmentType:'fulltime'}],bookings:[{id:'b',customerId:'c',serviceId:'v',staffId:'s',date:'2026-12-19',time:'09:00',price:300000,status:'Hoàn thành'}],earnings:[{id:'earning_b',bookingId:'b',staffId:'s'}],payroll:[{id:'payroll_s_2026-12',staffId:'s',earningIds:['earning_b']}],attendance:[{id:'a',staffId:'s'}]});
test('deletion previews linked financial records and isolates unrelated attendance',()=>{
 const p=deletionPlan(all(),'customers','c');
 assert.equal(p.counts.bookings,1);assert.equal(p.counts.earnings,1);assert.equal(p.counts.payroll,1);assert.equal(p.counts.attendance,0);
 assert.equal(deletionPlan(all(),'staff','s').counts.attendance,1);
 assert.equal(deletionPlan(all(),'earnings','earning_b').counts.bookings,1);
 assert.throws(()=>deletionPlan(all(),'customers','other'));
});
test('completed status requires owner authorization and reverses linked financial records',()=>{
 const a=all();assert.throws(()=>statusCorrection(a,a.bookings[0],'Đã hủy','2026-12-19'));
 const p=statusCorrection(a,a.bookings[0],'Đã hủy','2026-12-19',true);
 assert.equal(p.next.status,'Đã hủy');assert.equal(p.remove.length,2);
});
test('direct network detection rejects unconfigured or proxy addresses',()=>{
 assert.equal(directIp('192.0.2.1, 203.0.113.1','203.0.113.1'),'');
 assert.equal(directIp('198.51.100.9, 192.0.2.1','203.0.113.1'),'192.0.2.1');
 assert.equal(directIp('192.0.2.1',''),'');
});
