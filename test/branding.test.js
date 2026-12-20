import test from 'node:test';
import assert from 'node:assert/strict';
import {validateBranding,maxLogoBytes} from '../functions/branding.js';

const png='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aF2kAAAAASUVORK5CYII=';
test('branding validates names and preserves or removes the logo explicitly',()=>{
 assert.deepEqual(validateBranding({name:'  Sen Spa  '}),{name:'Sen Spa'});
 assert.deepEqual(validateBranding({name:'Sen Spa',logo:null}),{name:'Sen Spa',logo:null});
 assert.deepEqual(validateBranding({name:'Sen Spa',logo:png}),{name:'Sen Spa',logo:png});
 for(const input of [{name:''},{name:'x'.repeat(121)},{name:'Spa',logo:'https://example.com/logo.png'},
  {name:'Spa',logo:'data:image/svg+xml;base64,PHN2Zz4='},{name:'Spa',logo:png.replace('image/png','image/jpeg')},
  {name:'Spa',logo:'data:image/png;base64,'+Buffer.alloc(maxLogoBytes+1).toString('base64')}])
  assert.throws(()=>validateBranding(input),e=>e.httpCode===400);
});
