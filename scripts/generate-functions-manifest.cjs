const fs=require('node:fs');
const path=require('node:path');
const file=path.join(__dirname,'../functions/functions.yaml');
const manifest=JSON.parse(fs.readFileSync(file,'utf8'));
if(manifest.specVersion!=='v1alpha1'||Object.keys(manifest.extensions||{}).length)
  throw Error('SpaFlow manifest must not contain Firebase Extensions');
const expected=['indexCustomers','spaflowApi','spaflowBackup','syncFamilyOrders'];
if(JSON.stringify(Object.keys(manifest.endpoints||{}).sort())!==JSON.stringify(expected))
  throw Error('Unexpected SpaFlow endpoints');
delete manifest.extensions;
fs.writeFileSync(file,JSON.stringify(manifest,null,2)+'\n');
console.log('SpaFlow functions manifest: '+expected.join(', '));
