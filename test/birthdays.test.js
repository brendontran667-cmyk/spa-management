import test from 'node:test';
import assert from 'node:assert/strict';
import {validBirthDate} from '../functions/birth-date.js';
import {upcomingBirthdays} from '../public/birthdays.js';

test('optional birth dates reject invalid and future dates',()=>{
  const today='2026-12-19';
  for(const value of ['',null,undefined,'2000-02-29',today]) assert.equal(validBirthDate(value,today),true);
  for(const value of ['2001-02-29','2026-12-20','2026-13-01','12/01/2000',123]) assert.equal(validBirthDate(value,today),false);
});
test('reminders include today and next seven days across year boundaries',()=>{
  const customers=[
    {id:'a',name:'A',birthDate:'1990-12-28'},
    {id:'b',name:'B',birthDate:'1995-12-29'},
    {id:'c',name:'C',birthDate:'2000-01-04'},
    {id:'d',name:'D',birthDate:''}
  ];
  const rows=upcomingBirthdays(customers,'2026-12-28');
  assert.deepEqual(rows.map(x=>[x.customer.id,x.date,x.daysUntil]),[
    ['a','2026-12-28',0],['b','2026-12-29',1],['c','2027-01-04',7]
  ]);
  assert.equal(upcomingBirthdays(customers,'2026-12-27').length,2);
});
test('February 29 is observed on February 28 in non-leap years',()=>{
  const customers=[{name:'Leap',birthDate:'2000-02-29'}];
  assert.equal(upcomingBirthdays(customers,'2027-02-28')[0].date,'2027-02-28');
  assert.equal(upcomingBirthdays(customers,'2028-02-28')[0].date,'2028-02-29');
  assert.equal(upcomingBirthdays(customers,'2027-03-01').length,0);
});
