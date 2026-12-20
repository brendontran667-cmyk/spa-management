import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { signBackupRequest, verifyBackupRequest } from '../functions/backup-auth.js';
import { createBackupHandler, MAX_BACKUP_BYTES } from '../functions/backup-endpoint.js';
import { seal, openBackup } from '../functions/backup.js';
import { backupUrl } from '../scripts/fetch-backup.mjs';

const key = randomBytes(32);
const clock = 1_800_000_000_000;
function response() {
  return {
    headers: {}, code: 200, body: undefined,
    set(k,v) { this.headers[k]=v; return this; },
    status(n) { this.code=n; return this; },
    end(body) { this.body=body; return this; }
  };
}
async function invoke(handler, headers, method='POST') {
  const res=response();
  await handler({method,get:k=>headers[k]},res);
  return res;
}

test('signed requests expire and reject changes or a different key',()=>{
  const headers=signBackupRequest(key,clock);
  const get=k=>headers[k];
  assert.equal(verifyBackupRequest(key,get,clock),true);
  assert.equal(verifyBackupRequest(key,get,clock+60_001),false);
  assert.equal(verifyBackupRequest(randomBytes(32),get,clock),false);
  headers['x-spaflow-nonce']='0'.repeat(32);
  assert.equal(verifyBackupRequest(key,get,clock),false);
  assert.equal(verifyBackupRequest(key,()=>undefined,clock),false);
});

test('export occurs only after authentication and returns encrypted bytes',async()=>{
  let calls=0;
  const archive={format:1,rows:[{path:'spaflowTenants/test',data:['value','private']}]};
  const handler=createBackupHandler({
    collect:async()=>{calls++;return archive;}, encrypt:seal, getKey:()=>key, now:()=>clock
  });
  assert.equal((await invoke(handler,{})).code,403);
  assert.equal((await invoke(handler,signBackupRequest(key,clock),'GET')).code,405);
  assert.equal(calls,0);
  const res=await invoke(handler,signBackupRequest(key,clock));
  assert.equal(res.code,200);
  assert.equal(res.headers['Cache-Control'],'no-store');
  assert.equal(res.headers['Content-Type'],'application/octet-stream');
  assert.deepEqual(openBackup(res.body,key),archive);
  assert.equal(res.body.includes(Buffer.from('private')),false);
  assert.equal(calls,1);
});

test('failures and oversized exports never return data',async()=>{
  let events=[];
  const base={getKey:()=>key,now:()=>clock,report:e=>events.push(e)};
  let res=await invoke(createBackupHandler({...base,collect:async()=>{throw Error('private');},encrypt:seal}),signBackupRequest(key,clock));
  assert.equal(res.code,503);
  assert.equal(res.body,undefined);
  assert.deepEqual(events,['spaflow_backup_failed']);
  res=await invoke(createBackupHandler({...base,collect:async()=>({}),encrypt:()=>Buffer.alloc(MAX_BACKUP_BYTES+1)}),signBackupRequest(key,clock));
  assert.equal(res.code,413);
  assert.equal(res.body,undefined);
  assert.equal(events.at(-1),'spaflow_backup_too_large');
  res=await invoke(createBackupHandler({...base,getKey:()=>{throw Error('missing');},collect:async()=>{throw Error('unreachable');},encrypt:seal}),{});
  assert.equal(res.code,503);
});

test('client accepts only the designated Cloud Run service URL',()=>{
  assert.equal(backupUrl('https://spaflowbackup-abc123-as.a.run.app').hostname,'spaflowbackup-abc123-as.a.run.app');
  for(const url of ['http://spaflowbackup-abc.a.run.app','https://spaflowbackup-abc.a.run.app.evil.test',
    'https://evil.test','https://spaflowapi-abc.a.run.app','https://spaflowbackup-abc.a.run.app/path',
    'https://spaflowbackup-abc.a.run.app/?query=1','https://user@spaflowbackup-abc.a.run.app'])
    assert.throws(()=>backupUrl(url));
});
