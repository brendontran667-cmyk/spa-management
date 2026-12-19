import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
test('calendar renders day, week and month with appointment cards',()=>{
 const source=readFileSync(new URL('../public/app.js',import.meta.url),'utf8').replace(/\ninit\(\);\s*$/,'\n');
 const context=vm.createContext({document:{addEventListener(){}},window:{addEventListener(){},matchMedia(){return {matches:false}}},setInterval(){},Intl,Date});
 vm.runInContext(source,context);
 vm.runInContext("state={today:'2026-12-19',customers:[{id:'c',name:'An'}],services:[{id:'s',name:'Massage',duration:60}],staff:[],bookings:[{id:'b',customerId:'c',serviceId:'s',date:'2026-12-19',time:'09:00',status:'Đã xác nhận'}]};calendarDate=state.today",context);
 for(const view of ['day','week','month']){
  const html=vm.runInContext("calendarView='"+view+"';calendarPage()",context);
  assert.ok(html.includes('Massage'));assert.ok(html.includes('An'));assert.ok(html.includes('data-edit="bookings"'));
 }
 assert.equal(vm.runInContext("calendarView='month';moveCalendar(1);calendarDate",context),'2027-01-01');
});
