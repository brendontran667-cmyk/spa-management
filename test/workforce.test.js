import test from 'node:test';
import assert from 'node:assert/strict';
import { staffFields, earningFor, bookingEarning, makePayroll, totals, attendanceAction, networkHash, clientIp, workforcePlan, audit } from '../functions/workforce.js';
const empty=()=>({customers:[],services:[],staff:[],bookings:[],earnings:[],attendance:[],payroll:[]});
test('completion snapshots the split once and locks financial fields',()=>{
 const a=empty();a.staff.push({id:'s',employmentType:'casual'});
 const b={id:'b',staffId:'s',price:300001,status:'Đã xác nhận',date:'2026-12-10'};
 const next={...b,status:'Hoàn thành'};
 const e=bookingEarning(b,next,a,'2026-12-19');
 assert.equal(e.commission,150000);assert.equal(e.month,'2026-12');assert.equal(next.completedDate,'2026-12-19');
 a.earnings.push(e);
 assert.equal(earningFor(next,a,'2026-12-19'),null);
 assert.throws(()=>bookingEarning(next,{...next,price:1},a,'2026-12-19'));
 assert.equal(totals(a).s.unpaid,150000);
 const paid=workforcePlan('payment',{kind:'earnings',id:e.id},a,{today:'2026-12-19',uid:'owner'}).writes[0][1];
 assert.equal(paid.paidAt,'2026-12-19');
});
test('full-time payroll closes past months only and includes base plus commission',()=>{
 const a=empty(),s={id:'s',employmentType:'fulltime',baseSalary:5000000};a.staff.push(s);
 a.earnings.push({id:'earning_b',staffId:'s',month:'2026-11',employmentType:'fulltime',commission:150000});
 assert.throws(()=>makePayroll(s,'2026-12',a,'2026-12-19'));
 const p=makePayroll(s,'2026-11',a,'2026-12-19');assert.equal(p.total,5150000);
 a.payroll.push(p);assert.throws(()=>makePayroll(s,'2026-11',a,'2026-12-19'));
 assert.equal(totals(a).s.total,5150000);
});
test('attendance requires configured network and linked full-time employee',()=>{
 const staff={id:'s',employmentType:'fulltime',shiftStart:'08:00',shiftEnd:'17:00'};
 const ctx={staff,records:[],date:'2026-12-19',time:'08:05',ip:'192.0.2.1',network:{ipHash:networkHash('192.0.2.1')},action:'in'};
 assert.throws(()=>attendanceAction({...ctx,ip:'192.0.2.2'}));
 assert.throws(()=>attendanceAction({...ctx,staff:{...staff,employmentType:'casual'}}));
 const row=attendanceAction(ctx);assert.equal(row.late,true);
 assert.equal(attendanceAction({...ctx,records:[row],time:'17:00',action:'out'}).clockOut,'17:00');
 assert.throws(()=>attendanceAction({...ctx,records:[row]}));
 assert.equal(clientIp('192.0.2.1, 198.51.100.1',1),'192.0.2.1');
 assert.equal(clientIp('192.0.2.1',0),'');
 assert.throws(()=>staffFields({employmentType:'fulltime',shiftStart:'17:00',shiftEnd:'08:00'}));
 assert.deepEqual(audit(empty()),{orphanBookings:0,completedWithoutEarnings:0,unclassifiedStaff:0});
});
