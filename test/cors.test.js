import test from 'node:test';
import assert from 'node:assert/strict';
import { isAllowedSpaFlowOrigin } from '../functions/cors.js';

test('chỉ cho phép các origin SpaFlow đã khai báo',()=>{
  assert.equal(isAllowedSpaFlowOrigin('https://spaflow-tn-spa-bmt-667.web.app'),true);
  assert.equal(isAllowedSpaFlowOrigin('https://spaflow.familybox.vn'),true);
  for(const origin of [
    'http://spaflow.familybox.vn',
    'https://familybox.vn',
    'https://spaflow.familybox.vn.example.com',
    'null',
    '',
  ]) assert.equal(isAllowedSpaFlowOrigin(origin),false);
});
