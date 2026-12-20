const assert=require('node:assert/strict');
const {chromium}=require('playwright-core');
const admin=require('node:module').createRequire(__dirname+'/../functions/package.json');
const {initializeApp}=admin('firebase-admin/app');
const {getAuth}=admin('firebase-admin/auth');
(async()=>{
 if(!process.env.FIRESTORE_EMULATOR_HOST||!process.env.FIREBASE_AUTH_EMULATOR_HOST)throw Error('Emulators required');
 initializeApp({projectId:'demo-spaflow-review'});
 const email='browser@example.test',password='TestPassword123!';
 await getAuth().createUser({email,password,emailVerified:true});
 const sign=await fetch('http://127.0.0.1:19099/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=fake',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email,password,returnSecureToken:true})});
 const credentials=await sign.json(),token=credentials.idToken;
 async function call(path,body,unlock){
  const r=await fetch('http://127.0.0.1:15001/api/'+path,{method:body?'POST':'GET',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json',...(unlock?{'X-SpaFlow-Unlock':unlock}:{})},...(body?{body:JSON.stringify(body)}:{})});
  const data=await r.json();if(!r.ok)throw Error(path+' '+r.status+' '+JSON.stringify(data));return data;
 }
 await call('workspace',{name:'Browser test'});await call('pin/set',{pin:'123456'});
 const unlock=async section=>(await call('pin/unlock',{pin:'123456',section})).unlock;
 await call('services',{name:'Massage',category:'Test',duration:60,price:200000},await unlock('services'));
 await call('staff',{name:'KTV',specialty:'Test',status:'Đang làm việc',employmentType:'fulltime',shiftStart:'08:00',shiftEnd:'17:00',baseSalary:10000000},await unlock('staff'));
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:1280,height:800}});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(session=>sessionStorage.setItem('spaflow-firebase-session',JSON.stringify(session)),{idToken:token,refreshToken:credentials.refreshToken,expires:Date.now()+3600000});
  await page.goto('http://127.0.0.1:15001/');
  await page.getByRole('heading',{name:/Xin chào/}).waitFor();
  await page.getByRole('button',{name:'Nhập đơn mới'}).click();
  await page.locator('#order-form input[name="name"]').fill('Khách trình duyệt');
  await page.locator('#order-form select[name="staffId"]').selectOption({label:'KTV'});
  await page.locator('#order-form input[name="time"]').fill('10:00');
  await page.locator('#order-form button[type="submit"]').click();
  await page.locator('#order-form').waitFor({state:'hidden'});
  await page.locator('.sidebar [data-nav="customers"]').click();
  await page.locator('#pin-form input[name="pin"]').fill('123456');
  await page.locator('#pin-form button[type="submit"]').click();
  await page.getByRole('heading',{name:'Khách hàng',exact:true}).waitFor();
  await page.locator('.sidebar [data-nav="revenue"]').click();
  await page.locator('#pin-form input[name="pin"]').fill('123456');
  await page.locator('#pin-form button[type="submit"]').click();
  await page.getByRole('heading',{name:'Báo cáo tháng'}).waitFor();
  await page.setViewportSize({width:390,height:844});
  await page.locator('[data-action="menu"].mobile-menu').click();
  assert.ok(await page.locator('.layout').evaluate(el=>el.classList.contains('menu-open')));
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1),'Mobile horizontal overflow');
  assert.deepEqual(errors,[]);
  console.log('BROWSER OK: desktop order, PIN, monthly report, mobile menu and width');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
