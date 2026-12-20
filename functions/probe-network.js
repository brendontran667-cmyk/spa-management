// Run only during deployment with a short-lived secret. Never print IPs or headers.
import { isIP } from 'node:net';
try{
 const secret=process.env.SPAFLOW_PROBE_KEY;if(!secret)throw Error();
 const ip=(await (await fetch('https://api.ipify.org',{signal:AbortSignal.timeout(15000)})).text()).trim().toLowerCase();
 if(!isIP(ip))throw Error();
 const urls=[
  'https://spaflowapi-es4m5ubgsq-as.a.run.app/api/network-probe',
  'https://asia-southeast1-tn-spa-bmt-667.cloudfunctions.net/spaflowApi/api/network-probe'
 ];
 for(const url of urls)for(const spoof of ['192.0.2.11','198.51.100.22, 203.0.113.33']){
  const r=await fetch(url,{redirect:'error',headers:{'X-SpaFlow-Probe':secret,'X-Forwarded-For':spoof},signal:AbortSignal.timeout(20000)});
  if(!r.ok)throw Error();
  const data=await r.json();
  if(url.includes('a.run.app')&&data.host!=='spaflowapi-es4m5ubgsq-as.a.run.app')throw Error();
  const chain=String(data.forwardedFor).split(',').map(x=>x.trim().toLowerCase());
  if(chain.some(x=>!isIP(x))||chain.at(-1)!==ip||chain.filter(x=>x===ip).length!==1)throw Error();
 }
 console.log('Direct ingress verified with independent forwarded-header probes.');
}catch{console.log('Direct ingress could not be verified. Network attendance remains disabled.');process.exitCode=1}
