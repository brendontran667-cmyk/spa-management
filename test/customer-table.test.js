import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

test('customer table displays full birth date and missing dates',()=>{
 const source=readFileSync(new URL('../public/app.js',import.meta.url),'utf8').replace(/\ninit\(\);\s*$/,'\n');
 const context=vm.createContext({document:{addEventListener(){}},window:{addEventListener(){}},setInterval(){},Intl,Date});
 vm.runInContext(source,context);
 const html=vm.runInContext("recordTable('customers',[{id:'1',name:'An',birthDate:'1990-01-02'},{id:'2',name:'Bình'}])",context);
 assert.match(html,/Ngày tháng năm sinh/);
 assert.ok(html.includes('02/01/1990'));
 assert.match(html,/Chưa cập nhật/);
});
