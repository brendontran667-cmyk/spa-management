// Verify trusted proxy addresses using a temporary secret during deployment.
import { isIP } from 'node:net';
import { writeFileSync } from 'node:fs';
let proxies=new Set(),stage='key';
try{
 const secret=process.env.SPAFLOW_PROBE_KEY;
 if(!secret)throw Error();
 stage='external-ip';
 const ip=(await (await fetch('https://api.ipify.org',{signal:AbortSignal.timeout(15000)})).text()).trim().toLowerCase();
 if(!isIP(ip))throw Error();
 const urls=[
  ['hosting','https://spaflow-tn-spa-bmt-667.web.app/api/network-probe'],
  ['run','https://spaflowapi-es4m5ubgsq-as.a.run.app/api/network-probe'],
  ['functions','https://asia-southeast1-tn-spa-bmt-667.cloudfunctions.net/spaflowApi/api/network-probe']
 ];
 for(const [kind,url] of urls)for(const spoof of ['192.0.2.11','198.51.100.22, 203.0.113.33']){
  stage=kind;
  const r=await fetch(url,{redirect:'error',headers:{'X-SpaFlow-Probe':secret,'X-Forwarded-For':spoof},signal:AbortSignal.timeout(20000)});
  if(!r.ok)throw Error();
  const chain=String((await r.json()).forwardedFor).split(',').map(x=>x.trim().toLowerCase());
  if(chain.some(x=>!isIP(x))||chain.lastIndexOf(ip)!==chain.indexOf(ip))throw Error();
  const index=chain.indexOf(ip);
  if(kind==='hosting'){
   if(index!==chain.length-2)throw Error();
   const proxy=chain.at(-1);
   if(proxy===ip||spoof.split(',').map(s=>s.trim()).includes(proxy))throw Error();
   proxies.add(proxy);
  }else if(index!==chain.length-1)throw Error();
 }
 if(!proxies.size)throw Error();
 console.log('Trusted ingress proxy addresses verified across endpoints.');
}catch{
 proxies.clear();
 console.log('Ingress could not be verified at '+stage+'. Wi-Fi attendance remains disabled.');
}
writeFileSync(process.env.RUNNER_TEMP+'/spaflow-proxies',[...proxies].join(','),{mode:0o600});
