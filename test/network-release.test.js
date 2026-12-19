import test from 'node:test';
import assert from 'node:assert/strict';
import { makeNetwork, addNetwork, networkMatches, normalizeIp, networkHash, networkStatus } from '../functions/workforce.js';
test('network matching handles IPv4 mapped addresses and optional IPv6 subnet',()=>{
 assert.equal(normalizeIp('::ffff:192.0.2.1'),'192.0.2.1');
 assert.ok(networkMatches('::ffff:192.0.2.1',makeNetwork('192.0.2.1')));
 const a='2001:db8:1234:5678::1',b='2001:db8:1234:5678::abcd';
 assert.equal(networkMatches(b,makeNetwork(a)),false);
 assert.equal(networkMatches(b,makeNetwork(a,true)),true);
 assert.equal(networkMatches('2001:db8:1234:5679::1',makeNetwork(a,true)),false);
 assert.equal(networkMatches('192.0.2.1',{ipHash:networkHash('192.0.2.1')}),true);
 assert.equal(networkStatus('',makeNetwork(a)).ready,false);
 assert.equal(networkStatus(b,null).configured,false);
});

test('owner can retain IPv4 while adding an IPv6 network',()=>{
 const network=addNetwork(makeNetwork('192.0.2.1'),'2001:db8:1:2::1',true,true);
 assert.ok(networkMatches('192.0.2.1',network));
 assert.ok(networkMatches('2001:db8:1:2::abcd',network));
 assert.equal(networkMatches('2001:db8:1:3::1',network),false);
});
