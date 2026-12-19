import test from 'node:test';
import assert from 'node:assert/strict';
import { routedSpa, projectOrder } from '../functions/familybox.js';
import { salaryHistory, makePayroll } from '../functions/workforce.js';
const booking={id:'12345678-1234-1234-1234-123456789abc',mode:'spa',detail:{spaId:4,label:'Massage'},day:'2026-12-20',hour:'10:00',name:'An',status:'confirmed',price:300000};
test('Family Box routes only explicit spa assignments and never infers home routing from tech',()=>{
 assert.equal(routedSpa(booking),4);
 assert.equal(routedSpa({...booking,mode:'home',detail:{techId:4}}),null);
 assert.equal(routedSpa({...booking,mode:'home',spaflowPartnerSpaId:0}),0);
 assert.equal(routedSpa(booking,{spa_id:7}),7);
 assert.equal(projectOrder(booking,null,5),null);
});
test('only receipts recognize revenue, preserve spa share and exclude private fields',()=>{
 const pending=projectOrder({...booking,phone:'123',address:'private'},null,4);
 assert.equal(pending.gross,null);assert.equal(pending.phone,undefined);assert.equal(pending.address,undefined);
 const paid=projectOrder(booking,{spa_id:4,paid_at:123,amount:300000,spa_amount:120000},4);
 assert.equal(paid.status,'paid');assert.equal(paid.gross,300000);assert.equal(paid.spaAmount,120000);
});
test('salary changes retain earlier rates and legacy periods require confirmation',()=>{
 const old={id:'s',employmentType:'fulltime',baseSalary:5000000,salaryHistory:[{month:'2026-01',amount:5000000}]};
 const next={...old,baseSalary:6000000};next.salaryHistory=salaryHistory(old,next,'2026-12-20');
 const all={payroll:[],earnings:[]};
 assert.equal(makePayroll(next,'2026-11',all,'2026-12-20').baseSalary,5000000);
 assert.throws(()=>makePayroll({...old,salaryHistory:[]},'2026-11',all,'2026-12-20'),{httpCode:409});
 assert.equal(makePayroll({...old,salaryHistory:[]},'2026-11',all,'2026-12-20',4500000).baseSalary,4500000);
});
