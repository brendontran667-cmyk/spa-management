// Synthetic traffic only. Never points at production.
const assert=require('node:assert/strict');
const requireAdmin=require('node:module').createRequire(__dirname+'/../functions/package.json');
const {initializeApp}=requireAdmin('firebase-admin/app');
const {getAuth}=requireAdmin('firebase-admin/auth');
const {getFirestore}=requireAdmin('firebase-admin/firestore');
(async()=>{
 if(!/^127\.0\.0\.1:\d+$/.test(process.env.FIRESTORE_EMULATOR_HOST||'')||!process.env.FIREBASE_AUTH_EMULATOR_HOST)throw Error('Local emulators required');
 initializeApp({projectId:'demo-spaflow-review'});
 const auth=getAuth(),db=getFirestore(),shops=[],latencies=[];
 for(let i=0;i<8;i++){
  const email='load'+i+'@example.test',password='LoadPassword123!';
  const user=await auth.createUser({email,password,emailVerified:true});
  const sign=await fetch('http://127.0.0.1:19099/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=fake',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email,password,returnSecureToken:true})});
  const token=(await sign.json()).idToken;
  const call=async(path,body)=>{
   const start=performance.now();
   const r=await fetch('http://127.0.0.1:15001/api/'+path,{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(body)});
   const data=await r.json();if(!r.ok)throw Error(path+' '+r.status+' '+data.error);
   return {data,ms:performance.now()-start};
  };
  await call('workspace',{name:'Load '+i});
  const member=await db.doc('spaflowMembers/'+require('node:crypto').createHash('sha256').update(user.uid).digest('hex')).get();
  const tenant=member.data().tenant,records=db.collection('spaflowTenants/'+tenant+'/records');
  const service=require('node:crypto').randomUUID(),staff=require('node:crypto').randomUUID();
  await records.doc(service).set({kind:'services',data:{name:'Test',category:'Test',duration:30,price:100000}});
  await records.doc(staff).set({kind:'staff',data:{name:'KTV',status:'Đang làm việc',employmentType:'fulltime',shiftStart:'08:00',shiftEnd:'17:00',accountEmail:email}});
  shops.push({call,service,staff});
 }
 await Promise.all(shops.map(async ({call,service,staff},shop)=>{
  for(let i=0;i<8;i++){
   const time=String(9+Math.floor(i/2)).padStart(2,'0')+(i%2?':30':':00');
   const r=await call('activity/orders',{requestId:require('node:crypto').randomUUID(),source:'direct',name:'Load '+shop+'-'+i,serviceId:service,staffId:staff,date:'2099-12-20',time});
   latencies.push(r.ms);
  }
 }));
 assert.equal(latencies.length,64);
 latencies.sort((a,b)=>a-b);
 const percentile=p=>Math.round(latencies[Math.ceil(p*latencies.length)-1]);
 console.log('LOAD EMULATOR',JSON.stringify({tenants:8,orders:64,errors:0,p50ms:percentile(.5),p95ms:percentile(.95),maxMs:percentile(1)}));
})().catch(e=>{console.error(e);process.exitCode=1});
