// Run only in the deployment workflow with an ephemeral probe secret.
import { isIP } from 'node:net';
import { writeFileSync } from 'node:fs';
const out=process.env.RUNNER_TEMP+'/spaflow-hops';
let hops=0,stage="key";
try{
 const secret=process.env.SPAFLOW_PROBE_KEY;
 if(!secret)throw Error('missing probe key');
 stage='external-ip';
 const ip=(await (await fetch('https://api.ipify.org',{signal:AbortSignal.timeout(15000)})).text()).trim();
 if(!isIP(ip))throw Error('invalid external IP');
 const urls=['https://spaflow-tn-spa-bmt-667.web.app/api/network-probe','https://spaflowapi-es4m5ubgsq-as.a.run.app/api/network-probe'];
 const candidates=[];
 for(const url of urls)for(const spoof of ['192.0.2.11','198.51.100.22, 203.0.113.33']){
  stage=url.includes('web.app')?'hosting-response':'direct-response';
  const r=await fetch(url,{headers:{'X-SpaFlow-Probe':secret,'X-Forwarded-For':spoof},signal:AbortSignal.timeout(20000)});
  if(!r.ok)throw Error('probe unavailable');
  stage=url.includes('web.app')?'hosting-chain':'direct-chain';
  const chain=String((await r.json()).forwardedFor).split(',').map(x=>x.trim());
  const idx=chain.lastIndexOf(ip);
  if(idx<0){stage+='-external-ip-missing-length-'+chain.length;throw Error('unverified chain');}
  if(chain.indexOf(ip)!==idx){stage+='-duplicate';throw Error('unverified chain');}
  if(chain.slice(idx+1).some(x=>spoof.split(',').map(s=>s.trim()).includes(x))){stage+='-spoof-after-client';throw Error('unverified chain');}
  const n=chain.length-1-idx;
  if(n<1||n>10)throw Error('invalid proxy count');
  candidates.push(n);
 }
 stage='consistent-hops';
 if(!candidates.every(n=>n===candidates[0]))throw Error('inconsistent ingress');
 hops=candidates[0];
}catch{
 console.log('Ingress could not be verified at stage '+stage+'. Wi-Fi attendance remains disabled.');
}
writeFileSync(out,String(hops),{mode:0o600});
if(hops)console.log('Ingress proxy count verified across hosting and direct endpoint.');
