const icons={
  grid:'<rect x="3" y="3" width="8" height="8" rx="2"/><rect x="15" y="3" width="6" height="8" rx="2"/><rect x="3" y="15" width="8" height="6" rx="2"/><rect x="15" y="15" width="6" height="6" rx="2"/>',
  calendar:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18m-13 4h3m3 0h3m-9 3h3"/>',
  users:'<path d="M16 21v-2a5 5 0 0 0-5-5H8a5 5 0 0 0-5 5v2m18 0v-2a5 5 0 0 0-4-4.9M15 3.2a4 4 0 0 1 0 7.6"/><circle cx="9.5" cy="7" r="4"/>',
  spark:'<path d="m12 2 2.2 7.8L22 12l-7.8 2.2L12 22l-2.2-7.8L2 12l7.8-2.2L12 2Zm7 1v4m-2-2h4"/>',
  staff:'<circle cx="12" cy="7" r="4"/><path d="M4 21v-2a7 7 0 0 1 7-7h2a7 7 0 0 1 7 7v2M8 18h8"/>',
  chart:'<path d="M4 3v17h17M8 15l4-5 4 2 5-7"/>',
  wallet:'<rect x="3" y="5" width="18" height="15" rx="3"/><path d="M3 8V6a3 3 0 0 1 3-3h12m3 9h-5a2 2 0 0 0 0 4h5"/><path d="M16.5 14h.1"/>',
  settings:'<path d="m9 3-.7 2.5-2.2 1.3-2.5-.6-2 3.5 1.8 1.9v2.5l-1.8 1.8 2 3.5 2.5-.6 2.2 1.3L9 22h4l.7-2.4 2.2-1.3 2.5.6 2-3.5-1.8-1.8v-2.5l1.8-1.9-2-3.5-2.5.6-2.2-1.3L13 3Z" transform="translate(1 -1) scale(.95)"/><circle cx="12" cy="11.5" r="3"/>',
  search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',
  bell:'<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9m-9 12a3 3 0 0 0 6 0"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',
  chevron:'<path d="m9 18 6-6-6-6"/>',
  down:'<path d="m6 9 6 6 6-6"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  edit:'<path d="m14 5 5 5M4 20l5-1L21 7l-4-4L5 15l-1 5Z"/>',
  trash:'<path d="M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7"/>',
  close:'<path d="m6 6 12 12M18 6 6 18"/>',
  menu:'<path d="M3 6h18M3 12h18M3 18h18"/>',
  store:'<path d="M3 9 5 3h14l2 6M4 12v9h16v-9M9 21v-7h6v7M3 9a3 3 0 0 0 6 1 3 3 0 0 0 6 0 3 3 0 0 0 6-1"/>',
  logout:'<path d="M10 4H4v16h6m5-12 4 4-4 4m-7-4h11"/>',
  help:'<circle cx="12" cy="12" r="9"/><path d="M9 9a3 3 0 0 1 6 0c0 2-3 2-3 5m0 3h.01"/>',
  arrow:'<path d="M4 12h16m-6-6 6 6-6 6"/>',
  leaf:'<path d="M12 21C5 20 2 15 2 9c6 0 10 4 10 10m0 2c7-1 10-6 10-12-6 0-10 4-10 10m0-4C7 10 8 5 12 2c4 4 5 9 0 13Z"/>'
};
function icon(name,size=20){return `<svg class="icon" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]||''}</svg>`}
const $=s=>document.querySelector(s);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=n=>new Intl.NumberFormat('vi-VN').format(n||0)+' ₫';
const nav=[['overview','grid','Hoạt động của tiệm'],['bookings','calendar','Lịch hẹn'],['customers','users','Khách hàng'],['services','spark','Dịch vụ'],['staff','staff','Nhân sự'],['revenue','chart','Doanh thu'],['attendance','clock','Chấm công'],['payroll','wallet','Bảng lương']];
const ownerSections=['bookings','customers','services','staff','revenue','settings','attendance','payroll'];
const names=Object.fromEntries(nav.map(([k,,v])=>[k,v]));
const singular={bookings:'lịch hẹn',customers:'khách hàng',services:'dịch vụ',staff:'nhân viên'};
const statusList=['Chờ xác nhận','Đã xác nhận','Hoàn thành','Đã hủy'];
let state=null,config=null,page='overview',filter='',dateFilter='',modal=null,menuOpen=false,unlockToken='',unlockedSection='',pendingNavigation=null;
let toastTimer,calendarView='',calendarDate='',pageCursor=null,pageRows=[],reportMonth='';
let brandCache={tenant:null,version:null,logo:null};
function toast(message){const el=$('#toast');el.textContent=message;el.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('show'),3200)}
let cloudConfig=null;
function cloudSession(){try{return JSON.parse(sessionStorage.getItem('spaflow-firebase-session')||'null')}catch{return null}}
function saveCloudSession(value){sessionStorage.setItem('spaflow-firebase-session',JSON.stringify(value))}
async function firebaseAuth(action,payload){
 const r=await fetch('https://identitytoolkit.googleapis.com/v1/accounts:'+action+'?key='+encodeURIComponent(cloudConfig.apiKey),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
 const d=await r.json();
 if(!r.ok)throw new Error(({EMAIL_NOT_FOUND:'Email hoặc mật khẩu chưa đúng.',INVALID_LOGIN_CREDENTIALS:'Email hoặc mật khẩu chưa đúng.',INVALID_PASSWORD:'Email hoặc mật khẩu chưa đúng.',EMAIL_EXISTS:'Email đã tồn tại.',WEAK_PASSWORD:'Mật khẩu cần ít nhất 6 ký tự.'})[d.error?.message]||'Không thể xác thực tài khoản. Vui lòng thử lại.');
 return d;
}
async function cloudToken(){
 let s=cloudSession();
 if(!s)throw Object.assign(new Error('Vui lòng đăng nhập.'),{status:401});
 if(Date.now()>s.expires-60000){
  const r=await fetch('https://securetoken.googleapis.com/v1/token?key='+encodeURIComponent(cloudConfig.apiKey),{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({grant_type:'refresh_token',refresh_token:s.refreshToken})});
  const d=await r.json();
  if(!r.ok){sessionStorage.removeItem('spaflow-firebase-session');throw Object.assign(new Error('Phiên đăng nhập hết hạn.'),{status:401})}
  s={idToken:d.id_token,refreshToken:d.refresh_token,expires:Date.now()+Number(d.expires_in)*1000};saveCloudSession(s);
 }
 return s.idToken;
}
async function api(path,method='GET',data,tokenOverride){
 if(cloudConfig&&path==='login'){
  const d=await firebaseAuth('signInWithPassword',{email:data.email,password:data.password,returnSecureToken:true});
  saveCloudSession({idToken:d.idToken,refreshToken:d.refreshToken,expires:Date.now()+Number(d.expiresIn)*1000});return {ok:true};
 }
 if(cloudConfig&&path==='logout'){sessionStorage.removeItem('spaflow-firebase-session');return {ok:true}}
 const headers=method==='GET'?{}:{'Content-Type':'application/json'};
 if(tokenOverride||unlockToken)headers['X-SpaFlow-Unlock']=tokenOverride||unlockToken;
 if(cloudConfig&&path!=='config')headers.Authorization='Bearer '+await cloudToken();
 const r=await fetch('/api/'+path,{method,headers,cache:'no-store',...(method==='GET'?{}:{body:JSON.stringify(data||{})})});
 const result=await r.json();
 if(!r.ok)throw Object.assign(new Error(result.error||'Có lỗi xảy ra.'),{status:r.status});
 return result;
}
const directOrigin='https://spaflowapi-es4m5ubgsq-as.a.run.app';
async function directApi(path,method='GET',data){
 if(!cloudConfig)return api(path,method,data);
 const headers={Authorization:'Bearer '+await cloudToken()};
 if(unlockToken)headers['X-SpaFlow-Unlock']=unlockToken;
 if(method!=='GET')headers['Content-Type']='application/json';
 const r=await fetch(directOrigin+'/api/'+path,{method,headers,cache:'no-store',...(method==='GET'?{}:{body:JSON.stringify(data||{})})});
 const d=await r.json();if(!r.ok)throw Object.assign(new Error(d.error||'Không thể kết nối chấm công.'),{status:r.status});return d;
}
function mergeCustomers(base,more){
 const map=new Map((base||[]).map(c=>[c.id,c]));
 for(const c of more||[])if(!map.has(c.id))map.set(c.id,c);
 return [...map.values()];
}
async function refresh(){
 const base=await api('state');
 const tenant=base.user.tenant_id,version=base.brandVersion||null;
 if(brandCache.tenant!==tenant||brandCache.version!==version){
  brandCache={tenant,version:null,logo:null};
  if(version){
   try{const brand=await api('brand/logo');if(brand.version===version)brandCache={tenant,version,logo:brand.logo};}
   catch{/* Retry when the page next refreshes. */}
  }
 }
 if(unlockToken&&unlockedSection){
  try{
   Object.assign(base,await api('owner/state?section='+encodeURIComponent(unlockedSection)));
   if(unlockedSection==='bookings'){
    const d=calendarDate||base.today,view=calendarView||'week';
    const from=view==='month'?weekStart(d.slice(0,7)+'-01'):view==='day'?d:weekStart(d);
    const to=dateOffset(from,view==='month'?41:view==='day'?0:6);
    const cal=await api('owner/calendar?from='+from+'&to='+to);
    base.bookings=cal.bookings;base.customers=mergeCustomers(base.customers,cal.customers);
   }
   if(unlockedSection==='customers'||unlockedSection==='services'){
    const r=await api('owner/records-page?kind='+unlockedSection);
    base[unlockedSection]=r.rows;pageCursor=r.next;pageRows=r.rows;
   }
   if(unlockedSection==='revenue'){
    reportMonth=reportMonth||base.today.slice(0,7);
    const [report,cash,bookings]=await Promise.all([
     api('owner/finance/report?month='+reportMonth),
     api('owner/records-page?kind=cash'),api('owner/records-page?kind=bookings&view=revenue')
    ]);
    base.report=report.report;base.cash=cash.rows;base.cashNext=cash.next;
    base.bookings=bookings.rows;base.bookingNext=bookings.next;base.customers=mergeCustomers(base.customers,bookings.customers);
   }
  }
  catch(e){if(e.status!==423)throw e;unlockToken='';unlockedSection='';page='overview';history.replaceState(null,'','#overview');toast('Phiên mở khóa đã hết hạn.')}
 }
 state=base;render();
}
function dateOffset(date,offset){const d=new Date(date+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+offset);return d.toISOString().slice(0,10)}
function formatDate(date,opts={day:'2-digit',month:'2-digit',year:'numeric'}){return new Intl.DateTimeFormat('vi-VN',{timeZone:'UTC',...opts}).format(new Date(date+'T12:00:00Z'))}
function lookup(kind,id){return state[kind].find(x=>x.id===id)||{name:'—'}}
function initials(name){return name.trim().split(/\s+/).slice(-2).map(x=>x[0]).join('').toUpperCase()}
function avatar(name,seed=0,large=false){let h=seed;for(const c of name)h=(h*31+c.charCodeAt(0))>>>0;return `<span class="avatar tone-${h%6} ${large?'large':''}">${esc(initials(name))}</span>`}
function badge(s){return `<span class="badge ${({'Chờ xác nhận':'pending','Đã xác nhận':'confirmed','Hoàn thành':'done','Đã hủy':'cancelled','Đang làm việc':'done','Tạm nghỉ':'pending'})[s]||''}"><i></i>${esc(s)}</span>`}
function sortedBookings(){return [...state.bookings].sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time))}
async function navTo(p){
 if(!state)return;
 if(ownerSections.includes(p)&&!(unlockedSection===p&&unlockToken)){
  if(state.user.role!=='admin'){toast('Chỉ chủ tiệm được truy cập mục này.');return}
  unlockToken='';unlockedSection='';page='overview';menuOpen=false;closeModal();
  history.replaceState(null,'','#overview');await refresh();pinDialog(p);return;
 }
 if(p==='overview'){unlockToken='';unlockedSection='';}
 page=p;filter='';dateFilter='';menuOpen=false;if(p==='bookings'&&!calendarDate)calendarDate=state.today;closeModal();
 if(location.hash!=='#'+p)history.pushState(null,'','#'+p);
 await refresh();window.scrollTo(0,0);
}
function logo(){return `<span class="brand-mark">${icon('leaf',27)}</span><span class="brand-text">SpaFlow<small>SPA MANAGEMENT</small></span>`}
function shopLogo(){
 return brandCache.tenant===state?.user.tenant_id&&brandCache.version===state?.brandVersion&&brandCache.logo
  ?`<img class="shop-logo" src="${esc(brandCache.logo)}" alt="">`:icon('store',21);
}
function shell(content){
 const title=names[page]||'Cài đặt';
 return `<div class="layout ${menuOpen?'menu-open':''}">
 <div class="scrim" data-action="menu"></div>
 <aside class="sidebar">
 <button class="brand" data-nav="overview" aria-label="SpaFlow - Tổng quan">${logo()}</button>
 <button class="workspace" data-nav="settings"><span class="store-icon">${shopLogo()}</span><span class="workspace-name"><strong>${esc(state.user.tenant_name)}</strong><small>Không gian tiệm</small></span>${icon('down',16)}</button>
 <div class="nav-label">QUẢN LÝ TIỆM</div>
 <nav>${nav.filter(([key])=>state.user.role==='admin'||key==='overview').map(([key,ico,label])=>`<button class="nav-item ${page===key?'active':''}" data-nav="${key}">${icon(ico)}<span>${label}</span>${key==='bookings'&&pendingCount()?'<b class="nav-count">'+pendingCount()+'</b>':''}</button>`).join('')}</nav>
 <div class="sidebar-bottom">
 ${state.user.role==='admin'?`<button class="nav-item ${page==='settings'?'active':''}" data-nav="settings">${icon('settings')}<span>Cài đặt</span></button>`:''}
 <button class="nav-item" data-action="help">${icon('help')}<span>Trợ giúp</span></button>
 <button class="profile" data-action="account">${avatar(state.user.name,1,true)}<span><strong>${esc(state.user.name)}</strong><small>${state.user.role==='admin'?'Quản trị viên':'Nhân viên'}</small></span>${icon('down',16)}</button>
 </div></aside>
 <div class="main-area">
 <header class="topbar"><div class="crumb"><button class="icon-btn mobile-menu" data-action="menu" aria-label="Mở menu">${icon('menu')}</button><span class="crumb-root">Không gian làm việc</span>${icon('chevron',15)}<strong>${title}</strong></div>
 <div class="top-actions">${unlockedSection&&unlockedSection!=='settings'?`<button class="search-trigger" data-action="search">${icon('search',18)}<span>Tìm kiếm...</span><kbd>⌘ K</kbd></button>`:''}<button class="icon-btn notification" data-action="notifications" aria-label="Thông báo">${icon('bell',21)}${(pendingCount()||birthdayReminders().length||state.deviceAlerts?.pending||state.deviceAlerts?.denied)?'<i></i>':''}</button></div></header>
 <main class="main-content">${content}</main>
 <nav class="mobile-bottom" aria-label="Điều hướng nhanh"><button data-nav="overview">${icon('grid')}<span>Hoạt động</span></button>
 ${state.user.role==='admin'?'<button data-nav="bookings">'+icon('calendar')+'<span>Lịch</span></button>':''}
 <button data-action="my-clock">${icon('clock')}<span>Chấm công</span></button><button data-action="menu">${icon('menu')}<span>Menu</span></button></nav>
 </div></div>`;
}
function pendingCount(){return state.bookings.filter(b=>b.status==='Chờ xác nhận'&&b.date>=state.today).length}
function birthdayReminders(){return state.birthdayReminders||[]}
function birthdayLabel(days){return days===0?'Hôm nay':days===1?'Ngày mai':'Còn '+days+' ngày'}
function birthdayItem(item){
 const c=item.customer;
 return `<div class="result-item birthday-item"><span class="person-cell">${avatar(c.name)}<span><strong>${esc(c.name)}</strong><small>${formatDate(item.date,{day:'2-digit',month:'2-digit'})}</small></span></span><span class="birthday-tag">${birthdayLabel(item.daysUntil)}</span></div>`;
}
function birthdayPanel(){
 const rows=birthdayReminders();
 return `<section class="panel birthday-panel"><div class="panel-header"><div><h2>Nhắc sinh nhật khách hàng</h2><p>Hôm nay và 7 ngày tới</p></div><span class="chart-icon">${icon('spark',19)}</span></div>${rows.length?rows.map(birthdayItem).join(''):'<p class="birthday-empty">Chưa có sinh nhật sắp đến. Thêm ngày sinh trong hồ sơ khách hàng để nhận nhắc nhở.</p>'}</section>`;
}
function metric(ico,label,value,caption,tone){return `<div class="metric"><div class="metric-icon ${tone}">${icon(ico,23)}</div><div class="metric-body"><span>${label}</span><strong>${value}</strong><small>${caption}</small></div></div>`}
function dashboard(){
 const today=sortedBookings().filter(x=>x.date===state.today);
 const orders=sortedBookings().filter(x=>x.status!=='Đã hủy');
 return `<section class="hero"><div class="hero-copy"><div class="eyebrow">${icon('spark',15)} TIẾP NHẬN ĐƠN</div><h1>Xin chào, ${esc(state.user.name.split(' ').slice(-2).join(' '))}</h1><p>Tiếp nhận khách tại tiệm hoặc theo dõi lịch đặt online.</p><button class="primary" data-action="new-order">${icon('plus',18)} Nhập đơn mới</button> <button class="secondary" data-action="my-clock">${icon('clock',18)} Chấm công của tôi</button></div><div class="hero-art" aria-hidden="true"></div></section>
 <div class="section-heading"><div><div class="overline">HÔM NAY</div><h2>Hoạt động của tiệm</h2></div><div class="date-pill">${icon('calendar',16)} ${formatDate(state.today,{weekday:'short',day:'numeric',month:'long'})}</div></div>
 <section class="metrics">
 ${metric('calendar','Đơn hôm nay',today.filter(x=>x.status!=='Đã hủy').length,'Lịch trong ngày','mint')}
 ${metric('clock','Chờ xác nhận',pendingCount(),'Đơn sắp tới','sand')}
 ${metric('users','Khách cần bổ sung SĐT',state.customers.filter(c=>c.needsPhone).length,'Có thể xin sau','lavender')}
 ${metric('staff','Nhân sự hoạt động',state.staff.filter(x=>x.status==='Đang làm việc').length,'Đang làm việc','peach')}
 </section>
 <section class="panel activity-panel"><div class="panel-header"><div><h2>Đơn tại tiệm và online</h2><p>Hôm nay và 7 ngày tới</p></div><button class="secondary" data-action="new-order">${icon('plus',16)} Nhập đơn</button></div>
 ${orders.length?`<div class="table-wrap"><table><thead><tr><th>Khách hàng</th><th>Dịch vụ</th><th>Ngày / giờ</th><th>Nguồn</th><th>Trạng thái</th><th></th></tr></thead><tbody>${orders.map(b=>{
 const c=lookup('customers',b.customerId),s=lookup('services',b.serviceId);
 return `<tr><td><div class="person-cell">${avatar(c.name)}<span><strong>${esc(c.name)}</strong>${c.needsPhone?'<small>Cần bổ sung SĐT</small>':''}</span></div></td><td>${esc(s.name)}</td><td class="time-cell">${formatDate(b.date)} · ${esc(b.time)}</td><td>${b.source==='website'?'Website':'Tại tiệm'}</td><td>${orderStatusSelect(b)}</td><td><button class="icon-btn" data-action="order-detail" data-id="${b.id}" aria-label="Xem đơn">${icon('chevron',17)}</button></td></tr>`;
 }).join('')}</tbody></table></div>`:'<div class="empty">Chưa có đơn sắp tới.</div>'}</section>
 ${(state.familyBoxActivity||[]).length?`<section class="panel settings-panel"><h2>Đơn từ Family Box</h2><p>Trạng thái được cập nhật từ Family Box.</p>${state.familyBoxActivity.map(b=>`<div class="setting-row"><span><strong>${esc(b.customerName)}</strong><small> · ${esc(b.service)}</small></span><span>${formatDate(b.day)} · ${esc(b.hour)}</span><span>${esc(({pending:'Chờ duyệt',confirmed:'Đã xác nhận',cancelled:'Đã hủy',declined:'Đã từ chối',paid:'Đã thu tiền'})[b.status]||b.status)}</span></div>`).join('')}</section>`:''}
 ${workforcePanel()} ${birthdayPanel()}`;
}
function bookingTable(rows,compact=false){
 return `<div class="table-wrap"><table><thead><tr><th>Khách hàng</th><th>Dịch vụ</th><th>${compact?'Giờ':'Ngày / giờ'}</th><th>Trạng thái</th>${compact?'':'<th></th>'}</tr></thead><tbody>
 ${rows.map(b=>{const c=lookup('customers',b.customerId),s=lookup('services',b.serviceId);return `<tr><td><div class="person-cell">${avatar(c.name)}<span><strong>${esc(c.name)}</strong>${compact?'':`<small>${esc(lookup('staff',b.staffId).name)}</small>`}</span></div></td><td>${esc(s.name)}</td><td class="time-cell">${compact?'':formatDate(b.date)+' · '}${esc(b.time)}</td><td>${badge(b.status)}</td>${compact?'':`<td><button class="icon-btn" data-edit="bookings" data-id="${b.id}" aria-label="Sửa lịch hẹn">${icon('edit',17)}</button>${b.status==='Hoàn thành'?`<button class="text-btn" data-invoice="${b.id}">Hóa đơn</button>`:''}</td>`}</tr>`}).join('')}</tbody></table></div>`;
}
function revenueChart(){
 const days=Array.from({length:7},(_,i)=>dateOffset(state.today,i-6));
 const vals=days.map(d=>state.bookings.filter(b=>b.date===d&&b.status==='Hoàn thành').reduce((s,b)=>s+b.price,0)+(state.familyBoxOrders||[]).filter(b=>b.day===d&&!b.detached).reduce((s,b)=>s+(b.gross||0),0));
 const max=Math.max(...vals,1),total=vals.reduce((a,b)=>a+b,0);
 return `<div class="chart-total">${money(total)}</div><div class="bar-chart" role="img" aria-label="Doanh thu 7 ngày ${money(total)}">
 <div class="chart-grid"></div>${days.map((d,i)=>`<div class="bar-column"><div class="bar-space"><div class="bar ${i===6?'current':''}" style="height:${Math.max(3,vals[i]/max*100)}%" title="${formatDate(d)} · ${money(vals[i])}"></div></div><span>${formatDate(d,{day:'2-digit',month:'2-digit'})}</span></div>`).join('')}</div><div class="chart-legend"><i></i> Doanh thu hoàn thành</div>`;
}
function empty(message,kind){return `<div class="empty">${icon(kind==='bookings'?'calendar':'spark',30)}<p>${message}</p>${kind?`<button class="secondary" data-create="${kind}">${icon('plus',16)} Thêm mới</button>`:''}</div>`}
function listPage(){
 const kind=page, rows=state[kind], q=filter.toLocaleLowerCase('vi');
 let filtered=rows.filter(r=>{
   const hay=kind==='bookings'?[lookup('customers',r.customerId).name,lookup('services',r.serviceId).name,lookup('staff',r.staffId).name,r.status].join(' '):Object.values(r).join(' ');
   return hay.toLocaleLowerCase('vi').includes(q)&&(!dateFilter||kind!=='bookings'||r.date===dateFilter);
 });
 if(kind==='bookings') filtered.sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time));
 return `<div class="page-heading"><div><div class="overline">QUẢN LÝ TIỆM</div><h1>${names[kind]}</h1><p>Quản lý ${singular[kind]} của tiệm tại một nơi.</p></div><button class="primary" data-create="${kind}">${icon('plus',18)} ${kind==='bookings'?'Đặt lịch hẹn':'Thêm '+singular[kind]}</button></div>
 <section class="panel list-panel"><div class="list-toolbar"><label class="inline-search">${icon('search',18)}<input id="list-search" placeholder="Tìm ${singular[kind]}..." value="${esc(filter)}"></label>${kind==='bookings'?`<input type="date" id="date-filter" value="${esc(dateFilter)}" aria-label="Lọc theo ngày">`:''}<span class="result-count">${filtered.length} kết quả</span></div>
 ${filtered.length?(kind==='bookings'?bookingTable(filtered):recordTable(kind,filtered)):empty('Chưa có dữ liệu phù hợp.',kind)}${pageCursor&&['customers','services'].includes(kind)?'<button class="secondary" data-action="more-list">Tải thêm</button>':''}</section>`;
}
function weekStart(date){
 const d=new Date(date+'T12:00:00Z');return dateOffset(date,-((d.getUTCDay()+6)%7));
}
function moveCalendar(n){
 const date=calendarDate||state.today,view=calendarView||'week';
 if(view==='month'||view==='list'){
  const d=new Date(date.slice(0,7)+'-01T12:00:00Z');d.setUTCMonth(d.getUTCMonth()+n);calendarDate=d.toISOString().slice(0,10);
 }else calendarDate=dateOffset(date,n*(view==='week'?7:1));
}
function calendarEvents(date){
 return sortedBookings().filter(b=>b.date===date&&b.status!=='Đã hủy');
}
function calendarCard(b,style=''){
 const c=lookup('customers',b.customerId),s=lookup('services',b.serviceId);
 return `<button class="calendar-event ${b.status==='Hoàn thành'?'event-done':b.status==='Chờ xác nhận'?'event-pending':''}" data-edit="bookings" data-id="${esc(b.id)}" ${style?'style="'+style+'"':''} title="${esc(b.time+' · '+c.name+' · '+s.name)}"><strong>${esc(b.time)} · ${esc(c.name)}</strong><span>${esc(s.name)}</span></button>`;
}
function calendarPage(){
 if(!calendarDate)calendarDate=state.today;
 if(!calendarView)calendarView=window.matchMedia?.('(max-width: 720px)').matches?'day':'week';
 const view=calendarView,date=calendarDate;
 const header=`<div class="page-heading"><div><div class="overline">QUẢN LÝ TIỆM</div><h1>Lịch hẹn</h1><p>Xem lịch theo ngày, tuần hoặc tháng.</p></div><button class="primary" data-create="bookings">${icon('plus',18)} Đặt lịch hẹn</button></div>
 <section class="panel calendar-panel"><div class="calendar-toolbar"><div class="calendar-controls">
 <button class="secondary" data-calendar-move="-1" aria-label="Kỳ trước">‹</button><button class="secondary" data-calendar-move="0" data-calendar-today="1">Hôm nay</button><button class="secondary" data-calendar-move="1" aria-label="Kỳ sau">›</button></div>
 <strong>${view==='month'?formatDate(date,{month:'long',year:'numeric'}):view==='week'?formatDate(weekStart(date))+' – '+formatDate(dateOffset(weekStart(date),6)):formatDate(date,{weekday:'long',day:'numeric',month:'long',year:'numeric'})}</strong>
 <div class="calendar-controls">${[['day','Ngày'],['week','Tuần'],['month','Tháng'],['list','Danh sách']].map(([k,label])=>`<button class="secondary ${view===k?'selected':''}" data-calendar-view="${k}">${label}</button>`).join('')}</div></div>`;
 let body='';
 if(view==='list'){const list=listPage();return header+'</section>'+list.slice(list.indexOf('<section'));}
 if(view==='month'){
  const first=date.slice(0,7)+'-01',start=weekStart(first);
  body=`<div class="month-grid">${['T2','T3','T4','T5','T6','T7','CN'].map(d=>`<div class="month-label">${d}</div>`).join('')}
  ${Array.from({length:42},(_,i)=>{
   const d=dateOffset(start,i),events=calendarEvents(d);
   return `<div class="month-cell ${d.slice(0,7)!==date.slice(0,7)?'outside':''}"><button class="month-day ${d===state.today?'is-today':''}" data-calendar-day="${d}" aria-label="${formatDate(d)}">${Number(d.slice(8))}</button>
    <div class="month-events">${events.slice(0,3).map(b=>calendarCard(b)).join('')}${events.length>3?`<button class="text-btn" data-calendar-day="${d}">+${events.length-3} lịch</button>`:''}</div>
    ${events.length?`<button class="mobile-day-count" data-calendar-day="${d}">${events.length} lịch</button>`:''}</div>`;
  }).join('')}</div>`;
 }else{
  const dates=view==='week'?Array.from({length:7},(_,i)=>dateOffset(weekStart(date),i)):[date];
  const events=dates.flatMap(calendarEvents);
  const minutes=t=>Number(t.slice(0,2))*60+Number(t.slice(3));
  const duration=b=>lookup('services',b.serviceId).duration||60;
  const start=Math.min(7,...events.map(b=>Math.floor(minutes(b.time)/60)));
  const end=Math.min(24,Math.max(22,...events.map(b=>Math.ceil((minutes(b.time)+duration(b))/60))));
  const height=(end-start)*56;
  const column=d=>{
   const rows=calendarEvents(d).sort((a,b)=>a.time.localeCompare(b.time));
   const groups=[];let group=[],until=-1;
   for(const b of rows){const m=minutes(b.time);if(group.length&&m>=until){groups.push(group);group=[];until=-1}group.push(b);until=Math.max(until,m+duration(b))}
   if(group.length)groups.push(group);
   return groups.map(g=>{
    const lanes=[];
    return g.map(b=>{
     const m=minutes(b.time);let lane=lanes.findIndex(v=>v<=m);if(lane<0)lane=lanes.length;lanes[lane]=m+duration(b);
     return {b,lane};
    }).map(({b,lane})=>{
     const top=(minutes(b.time)-start*60)/60*56, h=Math.max(32,duration(b)/60*56);
     return calendarCard(b,`top:${top}px;height:${h}px;left:${lane/lanes.length*100}%;width:${100/lanes.length}%`);
    }).join('');
   }).join('');
  };
  body=`<div class="time-calendar ${view==='week'?'week-view':''}" style="--days:${dates.length};--cal-height:${height}px"><div class="time-head"><span></span>${dates.map(d=>`<button data-calendar-day="${d}" class="${d===state.today?'is-today':''}">${formatDate(d,{weekday:'short',day:'numeric',month:'numeric'})}</button>`).join('')}</div>
  <div class="time-body"><div class="time-labels">${Array.from({length:end-start},(_,i)=>`<span>${String(i+start).padStart(2,'0')}:00</span>`).join('')}</div>
  ${dates.map(d=>`<div class="time-column">${column(d)}</div>`).join('')}</div></div>`;
 }
 return header+body+'</section>';
}
function recordTable(kind,rows){
 const headers={customers:['Số điện thoại','Ngày tháng năm sinh','Ghi chú'],services:['Nhóm','Thời lượng','Giá'],staff:['Loại KTV','Tổng thu nhập','Trạng thái']}[kind];
 return `<div class="table-wrap"><table><thead><tr><th>${kind==='customers'?'Khách hàng':kind==='staff'?'Nhân viên':'Dịch vụ'}</th>${headers.map(x=>`<th>${x}</th>`).join('')}<th></th></tr></thead><tbody>${rows.map(r=>{
 const cells=kind==='customers'?[esc(r.phone||'—'),r.birthDate?formatDate(r.birthDate):'Chưa cập nhật',esc(r.notes||'—')]:kind==='services'?[esc(r.category),r.duration+' phút',money(r.price)]:[employmentLabel(r.employmentType),money(r.earnings?.total||0),badge(r.status)];
 return `<tr><td><div class="person-cell">${kind==='services'?'<span class="service-avatar">'+icon('spark',19)+'</span>':avatar(r.name)}<strong>${esc(r.name)}</strong></div></td>${cells.map(c=>`<td>${c}</td>`).join('')}<td><button class="icon-btn" data-edit="${kind}" data-id="${r.id}" aria-label="Chỉnh sửa">${icon('edit',17)}</button></td></tr>`;
 }).join('')}</tbody></table></div>`;
}
function employmentLabel(type){return ({fulltime:'KTV toàn thời gian',casual:'KTV thời vụ'})[type]||'Chưa phân loại'}
function orderStatusSelect(b){
 if(state.user.role==='staff'&&!state.user.permissions?.changeStatus)return badge(b.status);
 const next=({'Chờ xác nhận':['Đã xác nhận','Đã hủy'],'Đã xác nhận':['Hoàn thành','Đã hủy'],'Hoàn thành':['Đã xác nhận','Đã hủy'],'Đã hủy':['Chờ xác nhận','Đã xác nhận']})[b.status]||[];
 if(!next.length)return badge(b.status);
 return `<select class="status-select" aria-label="Đổi trạng thái đơn" data-order-change="${esc(b.id)}" data-current="${esc(b.status)}">${[b.status,...next.filter(s=>s!=='Hoàn thành'||state.user.role==='admin'||state.user.permissions?.completeOrders)].map(s=>`<option value="${esc(s)}">${esc(s)}</option>`).join('')}</select>`;
}
function deviceStorageKey(){return 'spaflow-device-'+state.user.tenant_id+'-'+state.user.id}
function currentDevice(){try{return JSON.parse(localStorage.getItem(deviceStorageKey())||'null')}catch{return null}}
function newDeviceToken(){
 const bytes=crypto.getRandomValues(new Uint8Array(32));
 return btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
}
const deviceStatus={pending:'Chờ duyệt',approved:'Đã duyệt',revoked:'Đã thu hồi'};
function registerDeviceDialog(){
 const saved=currentDevice();
 dialog('Đăng ký thiết bị',`<form id="device-form" class="dialog-body"><p>Chủ tiệm sẽ duyệt thiết bị này trước khi bạn chấm công. Mã được lưu trong trình duyệt hiện tại.</p>
 ${field('Tên thiết bị','label',saved?.label||'','text','required maxlength="80" placeholder="Ví dụ: Điện thoại của Mai"')}
 <p class="form-error" role="alert"></p><button class="primary" type="submit">Gửi đăng ký</button></form>`);
 const f=$('#device-form');
 f.onsubmit=async e=>{e.preventDefault();const btn=f.querySelector('button');btn.disabled=true;
  try{
   const label=f.elements.label.value.trim(),token=saved?.token||newDeviceToken();
   const r=await directApi('workforce/device','POST',{token,label});
   localStorage.setItem(deviceStorageKey(),JSON.stringify({token,id:r.id,label}));
   closeModal();await refresh();toast('Đã gửi đăng ký thiết bị.');
  }catch(err){f.querySelector('.form-error').textContent=err.message;btn.disabled=false}
 };
}
function workforcePanel(){
 const w=state.workforce;if(!w?.staff)return `<section id="my-clock" class="panel settings-panel"><h2>Chấm công của tôi</h2><p>Chủ tiệm cần liên kết email đăng nhập với hồ sơ KTV trong Nhân sự.</p></section>`;
 const s=w.staff,a=w.attendance[0],saved=currentDevice(),device=w.devices?.find(d=>d.id===saved?.id);
 return `<section id="my-clock" class="panel settings-panel"><h2>Chấm công của tôi</h2><p>${esc(s.name)} · ${employmentLabel(s.employmentType)}</p>
 ${s.employmentType==='fulltime'?`<p>Thiết bị hiện tại · ${device?deviceStatus[device.status]:'Chưa đăng ký'}</p>
 ${!device?'<button class="primary" data-action="register-device">Đăng ký thiết bị</button>':device.status==='pending'?'<p>Vui lòng chờ chủ tiệm duyệt trong mục Chấm công.</p>':device.status==='revoked'?'<p>Thiết bị đã bị thu hồi. Vui lòng liên hệ chủ tiệm.</p>':`
 <p>${a?'Vào: '+esc(a.clockIn)+(a.clockOut?' · Ra: '+esc(a.clockOut):''):'Chưa chấm công hôm nay.'}</p>
 ${`<button class="secondary" data-action="check-network">Kiểm tra mạng</button><p id="network-check-result" role="status"></p>`}
 ${a?.clockOut?'':`<button class="primary" data-work-action="clock" data-id="${a?'out':'in'}">${a?'Chấm ra':'Chấm vào'} qua Wi-Fi</button>`}`}`:'<p>Thu nhập được tính theo từng đơn hoàn thành.</p>'}</section>`;
}
function attendancePage(){
 const rows=[...(state.attendance||[])].sort((a,b)=>(b.date+b.clockIn).localeCompare(a.date+a.clockIn));
 return `<div class="page-heading"><div><div class="overline">CHỦ TIỆM</div><h1>Chấm công</h1><p>KTV toàn thời gian chấm vào và ra bằng mạng tiệm.</p></div></div>
 <section class="panel settings-panel"><h2>Thiết bị chấm công</h2><p>Duyệt thiết bị của từng KTV. Thiết bị mới và lần chấm công bị từ chối được ghi bên dưới.</p>
 ${(state.devices||[]).map(d=>`<div class="setting-row"><span>${esc(lookup('staff',d.staffId).name)} · ${esc(d.label)} · ${deviceStatus[d.status]}</span>
 ${d.status!=='approved'?`<button class="secondary" data-device-decision="approved" data-id="${esc(d.id)}">Duyệt</button>`:''}
 ${d.status!=='revoked'?`<button class="danger-text" data-device-decision="revoked" data-id="${esc(d.id)}">Thu hồi</button>`:''}</div>`).join('')||'<p>Chưa có thiết bị đăng ký.</p>'}
 </section>
 <section class="panel settings-panel"><h2>Cảnh báo và nhật ký thiết bị</h2>
 <p>Hiển thị tối đa 200 sự kiện gần nhất. IP được máy chủ ghi nhận khi có thể xác minh mạng.</p>
 ${(state.deviceEvents||[]).map(e=>`<div class="setting-row"><span>${esc(lookup('staff',e.staffId).name)} · ${esc(({new:'⚠ Thiết bị mới',denied:'⚠ Chấm công bị từ chối',approved:'Đã duyệt',revoked:'Đã thu hồi','clock-in':'Chấm vào','clock-out':'Chấm ra'})[e.type]||e.type)}</span>
 <small>${esc(new Intl.DateTimeFormat('vi-VN',{timeZone:'Asia/Ho_Chi_Minh',dateStyle:'short',timeStyle:'medium'}).format(new Date(e.at)))} · IP ${esc(e.ip||'Chưa xác minh')}${e.reason?` · ${esc(e.reason)}`:''}</small></div>`).join('')||'<p>Chưa có sự kiện.</p>'}
 </section>
 <section class="panel settings-panel"><h2>Ghi chấm công thủ công</h2><p>Dùng khi kết nối mạng gặp lỗi. Ghi rõ lý do để đối soát.</p>
 <form id="manual-attendance"><div class="fields">
 ${selectField('KTV toàn thời gian','staffId',(state.staff||[]).filter(s=>s.employmentType==='fulltime').map(s=>[s.id,s.name]),'')}
 ${field('Ngày','date',state.today,'date',`required max="${state.today}"`)}
 <div class="field-row">${field('Giờ vào','clockIn','08:00','time','required')}${field('Giờ ra (nếu có)','clockOut','','time')}</div>
 ${field('Lý do','reason','','text','required maxlength="500"')}</div><p class="form-error" role="alert"></p><button class="primary" type="submit">Lưu chấm công</button></form></section>
 <section class="panel"><div class="table-wrap"><table><thead><tr><th>KTV</th><th>Ngày</th><th>Giờ vào</th><th>Giờ ra</th><th>Ghi nhận</th></tr></thead><tbody>
 ${rows.map(a=>`<tr><td>${esc(lookup('staff',a.staffId).name)}</td><td>${formatDate(a.date)}</td><td>${esc(a.clockIn)}</td><td>${esc(a.clockOut||'—')}</td><td>${[a.late?'Đi muộn':'',a.early?'Về sớm':''].filter(Boolean).join(' · ')||'—'}</td><td><button class="danger-text" data-remove-kind="attendance" data-id="${esc(a.id)}">Xóa</button></td></tr>`).join('')}
 </tbody></table></div>${rows.length?'':'<p class="birthday-empty">Chưa có lượt chấm công.</p>'}</section>
 <p class="muted">Cài giờ làm việc trong hồ sơ KTV. KTV thời vụ được ghi nhận qua đơn hoàn thành.</p>`;
}
function payrollPage(){
 const staff=state.staff||[],earnings=state.earnings||[],payroll=state.payroll||[];
 const due=earnings.filter(e=>e.employmentType==='casual'&&!e.paidAt);
 const name=id=>esc(staff.find(s=>s.id===id)?.name||'—');
 const month=dateOffset(state.today.slice(0,7)+'-01',-1).slice(0,7);
 return `<div class="page-heading"><div><div class="overline">CHỦ TIỆM</div><h1>Bảng lương</h1><p>Chia 50% giá đơn cho KTV. Lương cố định chỉ cộng cho KTV toàn thời gian.</p></div></div>
 <section class="panel settings-panel"><h2>Đối soát dữ liệu</h2><p>Đơn cũ chưa có thu nhập ${state.audit?.completedWithoutEarnings||0} · KTV chưa phân loại ${state.audit?.unclassifiedStaff||0} · Đơn thiếu liên kết ${state.audit?.orphanBookings||0}</p>
 <button class="secondary" data-work-action="reconcile">Đồng bộ đơn đã hoàn thành</button><p class="muted">Đối soát đơn cũ dùng loại KTV hiện tại và giá đã lưu trên đơn. Kiểm tra các khoản đã trả ngoài hệ thống để tránh chi trùng.</p></section>
 <section class="panel settings-panel"><h2>Chi trả ngay cho KTV thời vụ</h2>
 ${due.length?due.map(e=>`<div class="setting-row"><span>${name(e.staffId)} · ${formatDate(e.date)}</span><strong>${money(e.commission)}</strong><button class="secondary" data-work-action="pay-earning" data-id="${esc(e.id)}">Xác nhận đã trả</button><button class="danger-text" data-remove-kind="earnings" data-id="${esc(e.id)}">Xóa</button></div>`).join(''):'<p>Không có khoản thời vụ chờ trả.</p>'}</section>
 <section class="panel settings-panel"><h2>Sổ thu nhập theo đơn</h2>
 ${earnings.map(e=>`<div class="setting-row"><span>${name(e.staffId)} · ${formatDate(e.date)}</span><strong>${money(e.commission)}</strong><span>${e.paidAt?'Đã trả':'Theo bảng lương / chờ trả'}</span><button class="danger-text" data-remove-kind="earnings" data-id="${esc(e.id)}">Xóa</button></div>`).join('')||'<p>Chưa có khoản thu nhập.</p>'}</section>
 <section class="panel settings-panel"><h2>Điều chỉnh lương</h2><p>Nhập số dương để cộng, số âm để trừ. Tháng đã chốt cần điều chỉnh ở tháng khác.</p>
 <form id="adjust-form"><div class="fields">
 ${selectField('KTV','staffId',staff.map(s=>[s.id,s.name]),'')}
 ${field('Tháng','month',state.today.slice(0,7),'month','required')}
 ${field('Số tiền điều chỉnh','amount','','number','required step="1"')}
 ${field('Lý do','reason','','text','required minlength="3" maxlength="500"')}</div><p class="form-error" role="alert"></p><button class="primary">Lưu điều chỉnh</button></form>
 ${(state.adjustments||[]).map(a=>`<div class="setting-row"><span>${name(a.staffId)} · ${esc(a.month)} · ${esc(a.reason)}</span><strong>${money(a.amount)}</strong>${a.employmentType==='casual'&&!a.paidAt?`<button class="secondary" data-work-action="pay-adjustment" data-id="${esc(a.id)}">Xác nhận chi</button>`:''}</div>`).join('')}</section>
 <section class="panel settings-panel"><h2>Nhật ký tài chính</h2>
 ${(state.financialAudit||[]).map(a=>`<div class="setting-row"><span>${esc(a.action)}</span><span>${esc(a.at)}</span></div>`).join('')||'<p>Chưa có sự kiện mới.</p>'}</section>
 <section class="panel settings-panel"><h2>Chốt lương toàn thời gian</h2><form id="payroll-form"><div class="fields">
 ${selectField('KTV','staffId',staff.filter(s=>s.employmentType==='fulltime').map(s=>[s.id,s.name]),'')}
 ${field('Tháng đã kết thúc','month',month,'month','required')}${field('Lương lịch sử nếu chưa có (VNĐ)','confirmedBase','','number','min="0" step="1"')}</div><p class="form-error" role="alert"></p><button class="primary" type="submit">Chốt bảng lương</button></form>
 ${payroll.map(p=>`<div class="setting-row"><span>${name(p.staffId)} · ${esc(p.month)}</span><strong>${money(p.total)}</strong><button class="secondary" data-work-action="print-payroll" data-id="${esc(p.id)}">Xuất phiếu lương</button>${p.paidAt?'<span>Đã trả</span>':`<button class="secondary" data-work-action="pay-payroll" data-id="${esc(p.id)}">Xác nhận đã trả</button>`}</div>`).join('')}</section>`;
}
function bindPayroll(){
 const adj=$('#adjust-form');
 if(adj){const requestId=crypto.randomUUID();adj.onsubmit=async e=>{e.preventDefault();
  try{await api('owner/finance/adjustment','POST',{...Object.fromEntries(new FormData(adj)),requestId});await refresh();toast('Đã lưu điều chỉnh.')}
  catch(err){adj.querySelector('.form-error').textContent=err.message}
 }}
 const f=$('#payroll-form');if(!f)return;
 f.onsubmit=async e=>{e.preventDefault();try{await api('owner/workforce/payroll','POST',Object.fromEntries([...new FormData(f)].filter(([,v])=>v!=='')));await refresh();toast('Đã chốt bảng lương.')}catch(err){f.querySelector('.form-error').textContent=err.message}};
}
function printDocument(title,rows){
 const w=window.open('','_blank');if(!w){toast('Vui lòng cho phép mở cửa sổ in.');return}
 const image=brandCache.tenant===state.user.tenant_id&&brandCache.version===state.brandVersion&&brandCache.logo
  ?`<img src="${esc(brandCache.logo)}" alt="Logo spa" width="80" height="80" style="object-fit:contain">`:'';
 w.document.open();w.document.write(`<!doctype html><html lang="vi"><head><meta charset="utf-8"><title>${esc(title)}</title></head><body>${image}<h1>${esc(state.user.tenant_name)}</h1><h2>${esc(title)}</h2>${rows.map(([k,v])=>`<p><strong>${esc(k)} </strong> ${esc(v)}</p>`).join('')}</body></html>`);w.document.close();
 Promise.all([...w.document.images].map(img=>img.decode().catch(()=>{}))).then(()=>{w.focus();w.print()});
}
function printInvoice(id){
 const b=state.bookings.find(x=>x.id===id);if(!b||b.status!=='Hoàn thành'||typeof b.price!=='number'){toast('Không tìm thấy hóa đơn.');return}
 printDocument('Hóa đơn dịch vụ', [['Mã phiếu',b.id],['Khách hàng',lookup('customers',b.customerId).name],['Dịch vụ',lookup('services',b.serviceId).name],['Ngày',formatDate(b.date)],['Thành tiền',money(b.price)],['Ghi chú','Hóa đơn dịch vụ nội bộ, không phải hóa đơn điện tử thuế']]);
}
async function workforceAction(action,id){
 if(action==='print-payroll'){
  const p=state.payroll.find(x=>x.id===id);if(!p)return;
  printDocument('Phiếu lương', [['KTV',lookup('staff',p.staffId).name],['Tháng',p.month],['Lương cố định',money(p.baseSalary)],['Hoa hồng',money(p.commission)],['Điều chỉnh',money(p.adjustment||0)],['Tổng cộng',money(p.total)],['Trạng thái',p.paidAt?'Đã trả':'Chưa trả']]);return;
 }
 const labels={clock:id==='in'?'Xác nhận chấm vào?':'Xác nhận chấm ra?',reconcile:'Đồng bộ thu nhập các đơn đã hoàn thành theo dữ liệu hiện có?', 'pay-earning':'Xác nhận đã trả tiền mặt cho KTV thời vụ?', 'pay-payroll':'Xác nhận đã trả bảng lương này?', 'pay-adjustment':'Xác nhận đã chi điều chỉnh này?'};
 if(!labels[action])return;
 dialog('Xác nhận',`<div class="dialog-body"><p>${labels[action]}</p><p class="form-error"></p><div class="dialog-actions"><button class="secondary" data-action="close">Hủy</button><button class="primary" id="work-confirm">Xác nhận</button></div></div>`);
 $('#work-confirm').onclick=async e=>{
  e.currentTarget.disabled=true;
  try{
   const result=action==='clock'?await directApi('workforce/clock','POST',{action:id,token:currentDevice()?.token}):action==='reconcile'?await api('owner/workforce/reconcile','POST',{}):await api('owner/workforce/payment','POST',{kind:action==='pay-earning'?'earnings':action==='pay-adjustment'?'adjustments':'payroll',id});
   closeModal();await refresh();toast(action==='reconcile'?`Đã tạo ${result.created}, bỏ qua ${result.skipped} đơn.`:'Đã cập nhật.');
  }catch(err){$('.form-error').textContent=err.message;$('#work-confirm').disabled=false}
 };
}
function financePage(){
 const r=state.report||{},bs=state.bookings||[],complete=bs.filter(b=>b.status==='Hoàn thành');
 const received=(r.localGross||0)+(r.familyGross||0),refunds=r.localRefunds||0;
 const rows=state.cash||[];
 return `<div class="page-heading"><div><div class="overline">BÁO CÁO</div><h1>Doanh thu</h1><p>Đối soát theo ngày ghi nhận giao dịch.</p></div></div>
 <section class="panel settings-panel"><h2>Báo cáo tháng</h2>
 <label class="field"><span>Tháng</span><input id="report-month" type="month" value="${esc(reportMonth)}"></label>
 <div class="setting-row"><span>Giá trị đơn nội bộ theo ngày hẹn</span><strong>${money(r.localOrderValue||0)}</strong></div>
 <div class="setting-row"><span>Giá trị đơn Family Box theo ngày hẹn</span><strong>${money(r.familyOrderValue||0)}</strong></div>
 <div class="setting-row"><span>Tổng giá trị đã thu</span><strong>${money(received)}</strong></div>
 <div class="setting-row"><span>Đã hoàn nội bộ</span><strong>${money(refunds)}</strong></div>
 <div class="setting-row"><span>Thu nội bộ sau hoàn, trước lương và chi phí</span><strong>${money((r.localGross||0)-refunds)}</strong></div>
 <div class="setting-row"><span>Giá trị đơn Family Box</span><strong>${money(r.familyGross||0)}</strong></div>
 <div class="setting-row"><span>Phần tiệm được hưởng từ Family Box</span><strong>${money(r.familyShare||0)}</strong></div>
 <p class="muted">Phần Family Box là khoản được hưởng theo phiếu thu, chưa xác nhận đã chuyển về tiệm. Giá trị đơn theo ngày hẹn. Tiền thu theo ngày giao dịch. Đồng bộ lịch sử trong Cài đặt để bổ sung đơn cũ. Đơn cũ chưa có giao dịch nội bộ không được tự tính là đã thu.</p></section>
 <section class="panel settings-panel"><h2>Ghi thu hoặc hoàn tiền</h2>
 <form id="cash-form"><div class="fields">
 ${selectField('Đơn hoàn thành','bookingId',[['','Chọn đơn'],...complete.map(b=>[b.id,lookup('customers',b.customerId).name+' · '+b.date+' · '+money(b.price)])],'')}
 ${selectField('Loại giao dịch','type',[['receipt','Thu tiền'],['refund','Hoàn tiền']],'receipt')}
 ${field('Số tiền (VNĐ)','amount','','number','required min="1" step="1"')}
 ${selectField('Phương thức','method',[['cash','Tiền mặt'],['bank','Chuyển khoản'],['other','Khác']],'cash')}
 ${field('Ngày giao dịch','day',state.today,'date',`required max="${state.today}"`)}
 ${field('Mã chứng từ','reference','','text','required minlength="2" maxlength="120"')}</div>
 <p class="form-error" role="alert"></p><button class="primary">Lưu giao dịch</button></form>
 ${state.bookingNext?'<button class="secondary" data-action="more-bookings">Tải thêm đơn</button>':''}</section>
 <section class="panel settings-panel"><h2>Giao dịch đã ghi</h2>
 ${rows.map(x=>`<div class="setting-row"><span>${esc(x.day)} · ${x.type==='receipt'?'Thu':'Hoàn'}</span><strong>${money(x.amount)}</strong><small>${esc(x.reference)}</small></div>`).join('')||'<p>Chưa có giao dịch.</p>'}
 ${state.cashNext?'<button class="secondary" data-action="more-cash">Tải thêm giao dịch</button>':''}</section>
 <section class="panel settings-panel"><h2>Đơn và chứng từ nội bộ</h2>
 ${complete.map(b=>`<div class="setting-row"><span>${esc(lookup('customers',b.customerId).name)} · ${esc(b.date)}</span><button class="secondary" data-invoice="${esc(b.id)}">In phiếu dịch vụ</button></div>`).join('')||'<p>Chưa có đơn hoàn thành trong trang này.</p>'}</section>`;
}
function bindFinance(){
 const month=$('#report-month');if(month)month.onchange=async()=>{
  if(!month.value)return;
  try{const r=await api('owner/finance/report?month='+month.value);reportMonth=r.month;state.report=r.report;render()}catch(err){toast(err.message)}
 };
 const f=$('#cash-form');if(!f)return;
 const requestId=crypto.randomUUID();
 f.onsubmit=async e=>{e.preventDefault();const btn=f.querySelector('button');btn.disabled=true;
  try{await api('owner/finance/cash','POST',{...Object.fromEntries(new FormData(f)),requestId});await refresh();toast('Đã ghi giao dịch.')}
  catch(err){f.querySelector('.form-error').textContent=err.message;btn.disabled=false}
 };
}
async function moreRecords(kind){
 const key=kind==='cash'?'cashNext':'bookingNext',cursor=state[key];if(!cursor)return;
 const r=await api('owner/records-page?kind='+kind+'&view=revenue&cursor='+encodeURIComponent(cursor));
 state[kind]=[...(state[kind]||[]),...r.rows];state.customers=mergeCustomers(state.customers,r.customers);state[key]=r.next;render();
}
function render(){
 if(!state){renderLogin();return}
 if(![...nav.map(x=>x[0]),'settings'].includes(page))page='overview';
 let content=page==='overview'?dashboard():page==='revenue'?financePage():page==='settings'?settingsPage():page==='bookings'?calendarPage():page==='attendance'?attendancePage():page==='payroll'?payrollPage():listPage();
 $('#app').innerHTML=shell(content);
 if(page==='settings')bindSettings();
 if(page==='revenue')bindFinance();
 if(page==='payroll')bindPayroll();
 if(page==='attendance'){
  const f=$('#manual-attendance');if(f)f.onsubmit=async e=>{e.preventDefault();try{await api('owner/attendance/manual','POST',Object.fromEntries(new FormData(f)));await refresh();toast('Đã lưu chấm công thủ công.')}catch(err){f.querySelector('.form-error').textContent=err.message}};
 }
}
function closeModal(){modal=null;$('#overlay-root').innerHTML='';document.body.classList.remove('modal-open')}
function dialog(title,content,wide=false){
 $('#overlay-root').innerHTML=`<div class="overlay"><section class="dialog ${wide?'wide':''}" role="dialog" aria-modal="true" aria-label="${esc(title)}"><div class="dialog-head"><h2>${esc(title)}</h2><button class="icon-btn" data-action="close" aria-label="Đóng">${icon('close')}</button></div>${content}</section></div>`;
 document.body.classList.add('modal-open');
 requestAnimationFrame(()=>($('#overlay-root input')||$('#overlay-root select')||$('#overlay-root button'))?.focus());
}
function field(label,name,value='',type='text',extra=''){
 return `<label class="field"><span>${label}</span><input name="${name}" type="${type}" value="${esc(value)}" ${extra}></label>`;
}
function selectField(label,name,options,value,required=true){
 return `<label class="field"><span>${label}</span><select name="${name}" ${required?'required':''}>${options.map(([v,t])=>`<option value="${esc(v)}" ${v===value?'selected':''}>${esc(t)}</option>`).join('')}</select></label>`;
}
function textArea(label,name,value=''){return `<label class="field"><span>${label}</span><textarea name="${name}" maxlength="1000" rows="3">${esc(value)}</textarea></label>`}
function editForm(kind,key){
 const r=key?state[kind].find(x=>x.id===key):{};if(!r)return;
 modal={kind,key};
 let fields='';
 if(kind==='customers')fields=field('Họ tên','name',r.name,'text','required maxlength="120"')+field('Số điện thoại','phone',r.phone,'tel','maxlength="30"')+field('Ngày tháng năm sinh (không bắt buộc)','birthDate',r.birthDate,'date',`min="0001-01-01" max="${state.today}"`)+textArea('Ghi chú', 'notes',r.notes);
 if(kind==='services')fields=field('Tên dịch vụ','name',r.name,'text','required maxlength="120"')+field('Nhóm dịch vụ','category',r.category,'text','required maxlength="120"')+field('Thời lượng (phút)','duration',r.duration||60,'number','required min="5" max="480"')+field('Giá (VNĐ)','price',r.price??0,'number','required min="0" max="1000000000"');
 if(kind==='staff')fields=field('Họ tên','name',r.name,'text','required maxlength="120"')+field('Số điện thoại','phone',r.phone,'tel','maxlength="30"')+field('Chuyên môn','specialty',r.specialty,'text','required maxlength="120"')+selectField('Trạng thái','status',['Đang làm việc','Tạm nghỉ'].map(x=>[x,x]),r.status||'Đang làm việc')+
 selectField('Loại KTV','employmentType',[['','Chọn loại KTV'],['fulltime','KTV toàn thời gian'],['casual','KTV thời vụ']],r.employmentType||'')+
 field('Email tài khoản chấm công','accountEmail',r.accountEmail||'','email','maxlength="254"')+
 `<div id="fulltime-fields" class="fields">${field('Lương cố định tháng (VNĐ)','baseSalary',r.baseSalary||0,'number','min="0" max="1000000000"')}${field('Giờ bắt đầu','shiftStart',r.shiftStart||'08:00','time')}${field('Giờ kết thúc','shiftEnd',r.shiftEnd||'17:00','time')}</div>`+ `<div id="casual-fields" class="fields">${field('Ca thời vụ bắt đầu','workStart',r.workStart||'08:00','time')}${field('Ca thời vụ kết thúc','workEnd',r.workEnd||'22:00','time')}</div>`;
 if(kind==='bookings'){
   if(!state.customers.length||!state.services.length||!state.staff.length){
     dialog('Đặt lịch hẹn',`<div class="dialog-body"><p>Hãy thêm khách hàng, dịch vụ và nhân viên trước khi đặt lịch.</p><div class="quick-links">${['customers','services','staff'].map(k=>`<button class="secondary" data-create="${k}">Thêm ${singular[k]}</button>`).join('')}</div></div>`);return;
   }
   const opts=k=>state[k].map(x=>[x.id,x.name]);
   fields=selectField('Khách hàng','customerId',opts('customers'),r.customerId)+selectField('Dịch vụ','serviceId',opts('services'),r.serviceId)+selectField('Nhân viên','staffId',opts('staff'),r.staffId)+selectField('Phòng','roomId',[['','Tự chọn'],...(state.rooms||[]).map(r=>[r.id,r.name])],r.roomId||'',false)+`<div class="field-row">${field('Ngày','date',r.date||state.today,'date','required')}${field('Giờ','time',r.time||'09:00','time','required')}</div>`+selectField('Trạng thái','status',statusList.map(x=>[x,x]),r.status||statusList[0])+textArea('Ghi chú','notes',r.notes);
 }
 dialog((key?'Chỉnh sửa ':'Thêm ')+singular[kind],`<form id="record-form" class="dialog-body"><div class="fields">${fields}</div><p class="form-error" role="alert"></p><div class="dialog-actions">${key?`<button type="button" class="danger-text" data-action="delete">${icon('trash',16)} Xóa</button>`:''}<span class="spacer"></span><button type="button" class="secondary" data-action="close">Hủy</button><button class="primary" type="submit">Lưu thay đổi</button></div></form>`);
 if(kind==='staff'){
  const form=$('#record-form'),toggle=()=>{const full=form.elements.employmentType.value==='fulltime';$('#fulltime-fields').style.display=full?'flex':'none';$('#casual-fields').style.display=full?'none':'flex';for(const k of ['baseSalary','shiftStart','shiftEnd'])form.elements[k].disabled=!full;for(const k of ['workStart','workEnd'])form.elements[k].disabled=full};
  form.elements.employmentType.onchange=toggle;toggle();
 }
 $('#record-form').addEventListener('submit',async e=>{
   e.preventDefault();const form=e.currentTarget, data=Object.fromEntries(new FormData(form));
   const submit=form.querySelector('[type=submit]');submit.disabled=true;
   try{await api(kind+(key?'/'+key:''),key?'PUT':'POST',data);closeModal();await refresh();toast('Đã lưu thành công.')}
   catch(err){form.querySelector('.form-error').textContent=err.message;submit.disabled=false}
 });
}
const deleteLabels={customers:'khách hàng',services:'dịch vụ',staff:'KTV',bookings:'lịch hẹn',earnings:'khoản thu nhập',payroll:'bảng lương',attendance:'lượt chấm công'};
async function deletePrompt(kind=modal?.kind,key=modal?.key){
 if(!kind||!key)return;
 try{
  const plan=await api('owner/delete/preview','POST',{kind,id:key});
  const details=Object.entries(plan.counts).filter(([,n])=>n).map(([k,n])=>n+' '+deleteLabels[k]).join(', ');
  dialog('Xác nhận xóa',`<div class="dialog-body"><p>Sẽ xóa vĩnh viễn ${esc(details)}. Dữ liệu liên quan, kể cả khoản đã chi, có thể bị ảnh hưởng. Tài khoản đăng nhập của nhân viên được quản lý riêng trong Cài đặt.</p><p class="form-error" role="alert"></p><div class="dialog-actions"><button class="secondary" data-action="close">Hủy</button><button class="danger" id="confirm-delete">Xóa vĩnh viễn</button></div></div>`);
  $('#confirm-delete').onclick=async e=>{e.currentTarget.disabled=true;try{await api('owner/delete/confirm','POST',{kind,id:key,fingerprint:plan.fingerprint});closeModal();await refresh();toast('Đã xóa dữ liệu.')}catch(err){$('.form-error').textContent=err.message;$('#confirm-delete').disabled=false}};
 }catch(err){toast(err.message)}
}
function searchDialog(){
 dialog('Tìm kiếm',`<div class="dialog-body"><label class="inline-search full">${icon('search',18)}<input id="global-search" placeholder="Tìm khách hàng, dịch vụ, nhân sự..." autofocus></label><div id="search-results" class="search-results"><p class="muted">Nhập từ khóa để tìm trong tiệm.</p></div></div>`);
 $('#global-search').focus();
 $('#global-search').oninput=e=>{
 const q=e.target.value.trim().toLocaleLowerCase('vi');
 if(!q){$('#search-results').innerHTML='<p class="muted">Nhập từ khóa để tìm trong tiệm.</p>';return}
 const kinds=['customers','services','staff'].includes(unlockedSection)?[unlockedSection]:[];
 const results=kinds.flatMap(k=>state[k].filter(x=>x.name.toLocaleLowerCase('vi').includes(q)).map(x=>({k,x}))).slice(0,15);
 $('#search-results').innerHTML=results.map(({k,x})=>`<button class="result-item" data-edit="${k}" data-id="${x.id}"><span>${esc(x.name)}</span><small>${names[k]}</small></button>`).join('')||'<p class="muted">Không tìm thấy kết quả.</p>';
 };
}
function notifications(){
 const rows=sortedBookings().filter(x=>x.status==='Chờ xác nhận'&&x.date>=state.today);
 const birthdays=birthdayReminders();
 dialog('Thông báo',`<div class="dialog-body">${state.deviceAlerts&&(state.deviceAlerts.pending||state.deviceAlerts.denied)?`<h3>Cảnh báo chấm công</h3><p>${state.deviceAlerts.pending} thiết bị chờ duyệt · ${state.deviceAlerts.denied} lần bị từ chối trong 24 giờ qua.</p><button class="secondary" data-action="open-attendance">Xem chấm công</button>`:''}<h3>Sinh nhật khách hàng</h3>${birthdays.length?birthdays.map(birthdayItem).join(''):'<p>Không có sinh nhật trong 7 ngày tới.</p>'}<h3>Lịch chờ xác nhận</h3>${rows.length?rows.map(x=>`<button class="result-item" data-edit="bookings" data-id="${x.id}"><span><strong>${esc(lookup('customers',x.customerId).name)}</strong><small>${esc(lookup('services',x.serviceId).name)}</small></span><small>${formatDate(x.date)} · ${x.time}</small></button>`).join(''):'<p>Không có lịch đang chờ xác nhận.</p>'}</div>`);
}
function pinInput(label,name){
 return field(label,name,'','password','required inputmode="numeric" pattern="[0-9]{6}" minlength="6" maxlength="6" autocomplete="off"');
}
function pinDialog(section){
 pendingNavigation=section;
 if(!state.pinConfigured){setupPinDialog(section);return}
 dialog('Mở khóa cho chủ tiệm',`<form id="pin-form" class="dialog-body"><p>Nhập PIN 6 số để truy cập ${esc(names[section]||'Cài đặt')}.</p>${pinInput('PIN chủ tiệm','pin')}<p class="form-error" role="alert"></p><div class="dialog-actions"><span class="spacer"></span><button type="button" class="secondary" data-action="close">Hủy</button><button class="primary" type="submit">Mở khóa</button></div><button type="button" class="text-btn" data-action="reset-pin">Quên PIN</button></form>`);
 $('#pin-form').onsubmit=async e=>{
  e.preventDefault();const f=e.currentTarget,b=Object.fromEntries(new FormData(f));const btn=f.querySelector('[type=submit]');btn.disabled=true;
  try{const r=await api('pin/unlock','POST',{pin:b.pin,section});unlockToken=r.unlock;unlockedSection=section;pendingNavigation=null;await navTo(section)}
  catch(err){f.querySelector('.form-error').textContent=err.message;btn.disabled=false}
 };
}
function setupPinDialog(section='settings'){
 pendingNavigation=section;
 const demo=config?.demo&&state.user.id==='demo-workspace-admin';
 dialog(state.pinConfigured?'Đặt lại PIN chủ tiệm':'Thiết lập PIN chủ tiệm',`<form id="setup-pin-form" class="dialog-body"><p>PIN gồm 6 chữ số. Xác thực lại tài khoản để thiết lập hoặc đặt lại PIN.</p><div class="fields">${demo?'':field('Mật khẩu tài khoản','password','','password','required autocomplete="current-password"')}${pinInput('PIN mới','pin')}${pinInput('Nhập lại PIN','confirm')}</div><p class="form-error" role="alert"></p><div class="dialog-actions"><span class="spacer"></span><button type="button" class="secondary" data-action="close">Hủy</button><button class="primary" type="submit">Lưu PIN</button></div></form>`);
 $('#setup-pin-form').onsubmit=async e=>{
  e.preventDefault();const f=e.currentTarget,b=Object.fromEntries(new FormData(f)),err=f.querySelector('.form-error'),btn=f.querySelector('[type=submit]');
  if(b.pin!==b.confirm){err.textContent='Hai PIN chưa trùng nhau.';return}
  btn.disabled=true;
  try{
   if(cloudConfig){
    const d=await firebaseAuth('signInWithPassword',{email:state.user.email,password:b.password,returnSecureToken:true});
    saveCloudSession({idToken:d.idToken,refreshToken:d.refreshToken,expires:Date.now()+Number(d.expiresIn)*1000});
   }
   await api('pin/set','POST',{pin:b.pin,...(!cloudConfig?{password:b.password||''}:{})});
   state.pinConfigured=true;unlockToken='';unlockedSection='';
   const r=await api('pin/unlock','POST',{pin:b.pin,section});
   unlockToken=r.unlock;unlockedSection=section;pendingNavigation=null;await navTo(section);toast('Đã thiết lập PIN.');
  }catch(error){err.textContent=error.message;btn.disabled=false}
 };
}
function orderDialog(){
 if(state.user.role==='staff'&&!state.user.permissions?.createOrders){toast('Bạn chưa được cấp quyền nhập đơn.');return}
 const opts=state.services.map(x=>[x.id,x.name+' · '+money(x.price)]);
 if(!opts.length){dialog('Nhập đơn','<div class="dialog-body"><p>Chủ tiệm cần thêm dịch vụ trước khi nhận đơn.</p></div>');return}
 const customers=[['','Khách mới'],...state.customers.map(x=>[x.id,x.name])];
 const staff=[['','Tự phân công'],...state.staff.filter(x=>x.status==='Đang làm việc').map(x=>[x.id,x.name])];
 dialog('Nhập đơn mới',`<form id="order-form" class="dialog-body"><div class="fields">
 ${selectField('Nguồn đơn','source',[['direct','Khách tại tiệm'],['website','Đặt qua website']],'direct')}
 ${field('Tìm khách theo tên','customerSearch','','search','autocomplete="off"')}${selectField('Khách hàng','customerId',customers,'',false)}
 <div id="new-customer-fields" class="fields">${field('Tên khách mới','name','','text','required maxlength="120"')}${field('Số điện thoại (có thể xin sau)','phone','','tel','maxlength="30"')}</div>
 ${selectField('Dịch vụ','serviceId',opts,'')}${selectField('Nhân viên','staffId',staff,'',false)}${selectField('Phòng','roomId',[['','Tự chọn'],...(state.rooms||[]).map(r=>[r.id,r.name])],'',false)}
 <div class="field-row">${field('Ngày','date',state.today,'date',`required min="${state.today}"`)}${field('Giờ','time','09:00','time','required')}</div>
 ${textArea('Ghi chú (không bắt buộc)','notes')}</div><p class="form-error" role="alert"></p><div class="dialog-actions"><span class="spacer"></span><button type="button" class="secondary" data-action="close">Hủy</button><button class="primary" type="submit">Lưu đơn</button></div></form>`);
 const form=$('#order-form'),requestId=crypto.randomUUID();
 let searchTimer;
 form.elements.customerSearch.oninput=()=>{
  clearTimeout(searchTimer);const q=form.elements.customerSearch.value.trim();if(q.length<2)return;
  searchTimer=setTimeout(async()=>{try{
   const r=await api('activity/customer-search?q='+encodeURIComponent(q));
   if(!form.isConnected||form.elements.customerSearch.value.trim()!==q)return;
   state.customers=mergeCustomers(state.customers,r.customers);
   const sel=form.elements.customerId;sel.replaceChildren(new Option('Khách mới',''));
   for(const c of r.customers)sel.append(new Option(c.name,c.id));sel.dispatchEvent(new Event('change'));
  }catch(err){toast(err.message)}},300);
 };
 form.elements.customerId.onchange=()=>{
  const isNew=!form.elements.customerId.value;
  $('#new-customer-fields').hidden=!isNew;form.elements.name.required=isNew;
  form.elements.name.disabled=!isNew;form.elements.phone.disabled=!isNew;
  $('#new-customer-fields').style.display=isNew?'flex':'none';
 };
 form.onsubmit=async e=>{
  e.preventDefault();const b=Object.fromEntries(new FormData(form)),btn=form.querySelector('[type=submit]');btn.disabled=true;
  try{await api('activity/orders','POST',{...b,requestId});closeModal();await refresh();toast('Đã lưu đơn.')}
  catch(err){form.querySelector('.form-error').textContent=err.message;btn.disabled=false}
 };
}
function orderDetail(id){
 const b=state.bookings.find(x=>x.id===id);if(!b)return;
 const c=lookup('customers',b.customerId),s=lookup('services',b.serviceId),staff=lookup('staff',b.staffId);
 const next=({'Chờ xác nhận':['Đã xác nhận','Đã hủy'],'Đã xác nhận':['Hoàn thành','Đã hủy']})[b.status]||[];
 dialog('Chi tiết đơn',`<div class="dialog-body"><div class="setting-row"><span>Khách</span><strong>${esc(c.name)}</strong></div><div class="setting-row"><span>Dịch vụ</span><strong>${esc(s.name)}</strong></div><div class="setting-row"><span>Thời gian</span><strong>${formatDate(b.date)} · ${esc(b.time)}</strong></div><div class="setting-row"><span>Nhân viên</span><strong>${esc(staff.name)}</strong></div><div class="setting-row"><span>Trạng thái</span>${badge(b.status)}</div>
 ${c.needsPhone||c.needsBirthDate?'<button class="secondary" data-action="contact" data-id="'+c.id+'">Bổ sung thông tin</button>':''}
 <div class="dialog-actions">${next.map(status=>`<button class="${status==='Đã hủy'?'danger-text':'primary'}" data-order-status="${esc(status)}" data-id="${b.id}">${esc(status)}</button>`).join('')}</div></div>`);
}
function contactDialog(id){
 const c=state.customers.find(x=>x.id===id);if(!c)return;
 dialog('Bổ sung thông tin',`<form id="contact-form" class="dialog-body"><p>Nhập thông tin khi khách đã đồng ý cung cấp.</p><div class="fields">${c.needsPhone?field('Số điện thoại','phone','','tel','maxlength="30"'):''}${c.needsBirthDate?field('Ngày sinh (không bắt buộc)','birthDate','','date',`min="0001-01-01" max="${state.today}"`):''}</div><p class="form-error" role="alert"></p><button class="primary" type="submit">Lưu thông tin</button></form>`);
 $('#contact-form').onsubmit=async e=>{e.preventDefault();const f=e.currentTarget;try{await api('activity/customers/'+id+'/contact','POST',Object.fromEntries(new FormData(f)));closeModal();await refresh();toast('Đã bổ sung số điện thoại.')}catch(err){f.querySelector('.form-error').textContent=err.message}};
}
async function prepareLogo(file){
 if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>8*1024*1024)
  throw Error('Chọn ảnh PNG, JPEG hoặc WebP tối đa 8 MB.');
 const url=URL.createObjectURL(file),img=new Image();
 try{
  await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=()=>reject(Error('Không đọc được ảnh.'));img.src=url});
  if(!img.naturalWidth||!img.naturalHeight)throw Error('Kích thước ảnh không hợp lệ.');
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
  if(!ctx)throw Error('Trình duyệt không xử lý được ảnh.');
  for(const max of [512,384,256,128]){
   const scale=Math.min(1,max/Math.max(img.naturalWidth,img.naturalHeight));
   canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));
   canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));
   ctx.drawImage(img,0,0,canvas.width,canvas.height);
   const data=canvas.toDataURL('image/webp',0.85);
   if(/^data:image\/(png|webp);base64,/.test(data)&&data.split(',')[1].length<=4*Math.floor(256*1024/3))return data;
  }
  throw Error('Ảnh quá lớn sau khi thu nhỏ. Vui lòng chọn ảnh khác.');
 }finally{URL.revokeObjectURL(url)}
}
function brandingDialog(){
 const initial=brandCache.tenant===state.user.tenant_id?brandCache.logo:null;
 let change,sequence=0,processing=false;
 dialog('Tên và logo spa',`<form id="branding-form" class="dialog-body"><div class="fields">
  ${field('Tên spa','name',state.user.tenant_name,'text','required maxlength="120"')}
  <label class="field"><span>Chọn logo (không bắt buộc)</span><input name="logo" type="file" accept="image/png,image/jpeg,image/webp"></label>
  <small>PNG, JPEG hoặc WebP, tối đa 8 MB. Ảnh sẽ được thu nhỏ tự động.</small>
  <div id="logo-preview" class="logo-preview"></div>
  <button type="button" class="secondary" id="remove-logo">Xóa logo</button></div>
  <p class="form-error" role="alert"></p><div class="dialog-actions"><span class="spacer"></span>
  <button type="button" class="secondary" data-action="close">Hủy</button><button class="primary" type="submit">Lưu thay đổi</button></div></form>`);
 const form=$('#branding-form'),preview=$('#logo-preview'),error=form.querySelector('.form-error'),submit=form.querySelector('[type=submit]');
 function show(value){
  preview.replaceChildren();
  if(value){const img=document.createElement('img');img.src=value;img.alt='Xem trước logo';preview.append(img)}
  else preview.textContent='Chưa có logo';
 }
 show(initial);
 form.elements.logo.onchange=async()=>{
  const file=form.elements.logo.files[0],current=++sequence;
  if(!file){processing=false;submit.disabled=false;change=undefined;show(initial);return}
  processing=true;submit.disabled=true;error.textContent='';
  try{const data=await prepareLogo(file);if(current===sequence){change=data;show(data)}}
  catch(err){if(current===sequence){form.elements.logo.value='';change=undefined;show(initial);error.textContent=err.message}}
  finally{if(current===sequence){processing=false;submit.disabled=false}}
 };
 $('#remove-logo').onclick=()=>{sequence++;processing=false;submit.disabled=false;form.elements.logo.value='';change=null;error.textContent='';show(null)};
 form.onsubmit=async e=>{
  e.preventDefault();if(processing)return;
  submit.disabled=true;error.textContent='';
  const payload={name:form.elements.name.value};
  if(change!==undefined)payload.logo=change;
  try{await api('owner/branding','POST',payload);closeModal();await refresh();toast('Đã lưu tên và logo spa.')}
  catch(err){if(form.isConnected){error.textContent=err.message;submit.disabled=false}else toast(err.message)}
 };
}
function settingsPage(){
 const url=location.origin+'/booking.html?shop='+encodeURIComponent(state.user.tenant_id);
 return `<div class="page-heading"><div><div class="overline">CHỦ TIỆM</div><h1>Cài đặt</h1><p>Quản lý quyền truy cập và đặt lịch online.</p></div></div>
 <section class="panel settings-panel"><h2>Thông tin tiệm</h2><div class="setting-row"><span>Tên tiệm</span><strong>${esc(state.user.tenant_name)}</strong></div><div class="setting-row"><span>Tài khoản chủ tiệm</span><strong>${esc(state.user.email)}</strong></div>
 <div class="setting-row"><span>Logo spa</span><span class="store-icon">${shopLogo()}</span></div>
 <div class="quick-links"><button class="primary" data-action="edit-branding">Đổi tên và logo</button><button class="secondary" data-action="reset-pin">Đổi PIN</button><button class="secondary" data-action="logout">${icon('logout',16)} Đăng xuất</button></div></section>
 <section class="panel settings-panel"><h2>Đặt lịch website</h2><div class="setting-row"><span>Trạng thái</span><strong>${state.onlineEnabled?'Đang mở':'Đang tắt'}</strong></div><button class="secondary" data-action="toggle-online">${state.onlineEnabled?'Tắt đặt online':'Bật đặt online'}</button>
 ${state.onlineEnabled?`<p><a href="${esc(url)}" target="_blank" rel="noopener">Mở trang đặt lịch của khách</a></p><button class="secondary" data-action="copy-link">Sao chép liên kết</button>`:''}</section>
 ${cloudConfig?`<section class="panel settings-panel"><h2>Liên kết Family Box</h2><p>Dùng email chủ tiệm đã được Family Box cấp quyền đối tác cho tiệm tương ứng.</p>
 ${state.familyBoxSpaId!=null?`<p>Đã liên kết tiệm Family Box #${esc(state.familyBoxSpaId)}.</p><button class="secondary" data-action="family-sync">Đồng bộ lịch sử</button>`:`<form id="family-link"><div class="fields">${field('Mã tiệm Family Box','spaId','','number','required min="0" step="1"')}</div><p class="form-error" role="alert"></p><button class="primary" type="submit">Liên kết tiệm</button></form>`}</section>`:''}
 <section class="panel settings-panel"><h2>Wi-Fi chấm công</h2><p>Kết nối Wi-Fi tiệm rồi lưu IP công khai hiện tại. KTV đăng nhập và chọn Chấm công của tôi ở Hoạt động của tiệm.</p>
 <p>${state.networkConfigured?'Đã cấu hình IP mạng.':'Chưa cấu hình IP mạng.'}</p>
 <form id="network-form"><div class="fields">${field('IP công khai của tiệm','ip','','text','required readonly maxlength="45"')}<label><input type="checkbox" name="ipv6Subnet" ${state.networkSubnet?'checked':''}> Cho phép các địa chỉ IPv6 trong cùng mạng /64</label><small>IPv6 có thể khác nhau trên từng thiết bị. Bật tùy chọn này khi các thiết bị dùng chung tiền tố /64. Phạm vi /64 có thể rộng hơn Wi-Fi của tiệm.</small>
 ${state.networkConfigured?'<label><input type="checkbox" name="append" checked> Giữ mạng đã lưu và thêm IP hiện tại</label>':''}</div><p id="network-info" class="muted" role="status">Đang kiểm tra kết nối mạng…</p><p class="form-error" role="alert"></p><button class="primary" type="submit" disabled>Lưu mạng</button></form></section>
 <section class="panel settings-panel"><h2>Trạng thái vận hành</h2>
 <p>Đồng bộ Family Box · ${state.integrationHealth?.status==='ok'&&Date.now()-Date.parse(state.integrationHealth.lastSuccess)<300000?'Hoạt động':'Cần kiểm tra'}</p>
 <p class="muted">Lần thành công gần nhất · ${esc(state.integrationHealth?.lastSuccess||'Chưa ghi nhận')}</p>
 <p>Kiểm tra IP chấm công · ${state.networkProxyReady?'Đã xác minh':'Chưa xác minh, dùng chấm công thủ công'}</p></section>
 <section class="panel settings-panel"><h2>Phòng phục vụ</h2><p>Mỗi phòng phục vụ một lịch tại một thời điểm. Lịch cũ chưa gán phòng vẫn chiếm một phòng.</p>
 <form id="rooms-form"><label class="field"><span>Tên phòng, mỗi dòng một phòng</span><textarea name="names" rows="4" required>${esc((state.rooms||[]).map(r=>r.name).join('\n'))}</textarea></label><p class="form-error" role="alert"></p><button class="primary">Lưu phòng</button></form></section>
 <section class="panel settings-panel"><h2>Tài khoản nhân viên</h2><p>Nhân viên tạo tài khoản và xác minh email trước khi được thêm vào tiệm.</p>
 ${(state.members||[]).filter(m=>m.role==='staff').map(m=>`<form class="permission-form" data-member="${esc(m.uid)}"><strong>${esc(m.email)}</strong>
 ${[['createOrders','Nhập đơn'],['changeStatus','Đổi trạng thái'],['completeOrders','Xác nhận hoàn thành'],['fillContacts','Bổ sung thông tin khách']].map(([k,n])=>`<label><input type="checkbox" name="${k}" ${m.permissions?.[k]?'checked':''}> ${n}</label>`).join('')}
 <button class="secondary" type="submit">Lưu quyền</button><button class="danger-text" type="button" data-action="remove-member" data-id="${esc(m.uid)}">Gỡ quyền</button><p class="form-error" role="alert"></p></form>`).join('')}
 ${cloudConfig?`<form id="invite-form"><div class="fields">${field('Email nhân viên','email','','email','required')}</div><p class="form-error" role="alert"></p><button class="primary" type="submit">Thêm nhân viên</button></form>`:'<p>Chế độ máy chủ cục bộ quản lý tài khoản bằng công cụ quản trị.</p>'}</section>`;
}
function bindSettings(){
 const rooms=$('#rooms-form');
 if(rooms)rooms.onsubmit=async e=>{e.preventDefault();
  const old=state.rooms||[],names=rooms.elements.names.value.split('\n').map(x=>x.trim()).filter(Boolean);
  const list=names.map(name=>({name,id:old.find(r=>r.name===name)?.id||crypto.randomUUID()}));
  try{await api('owner/rooms','POST',{rooms:list});await refresh();toast('Đã lưu phòng.')}catch(err){rooms.querySelector('.form-error').textContent=err.message}
 };
 document.querySelectorAll('.permission-form').forEach(f=>f.onsubmit=async e=>{e.preventDefault();
  const p=Object.fromEntries(['createOrders','changeStatus','completeOrders','fillContacts'].map(k=>[k,!!f.elements[k]?.checked]));
  try{await api('owner/members/'+f.dataset.member+'/permissions','POST',p);await refresh();toast('Đã lưu quyền.')}catch(err){f.querySelector('.form-error').textContent=err.message}
 });

 const link=$('#family-link');
 if(link)link.onsubmit=async e=>{e.preventDefault();try{await api('owner/familybox/link','POST',{spaId:Number(link.elements.spaId.value)});await refresh();toast('Đã liên kết Family Box.')}catch(err){link.querySelector('.form-error').textContent=err.message}};

 const net=$('#network-form');
 if(net){
  const info=$('#network-info'),btn=net.querySelector('[type=submit]');
  const observe=cloudConfig?directApi('workforce/network'):Promise.resolve({ready:true,ip:state.networkObserved});
  observe.then(d=>{if(!net.isConnected)return;if(!d.ready){info.textContent='Chưa xác minh được mạng. Vui lòng thử lại sau.';return}
   net.elements.ip.value=d.ip||'';const isIpv6=!!d.ip?.includes(':');net.elements.ipv6Subnet.disabled=!isIpv6;net.elements.ipv6Subnet.checked=isIpv6;info.textContent=isIpv6?'Đã nhận diện IPv6 và chọn /64. Hãy xác nhận đang dùng Wi-Fi tiệm rồi lưu mạng.':'IP được máy chủ nhận diện. Hãy kiểm tra đang dùng mạng tiệm.';btn.disabled=false;
  }).catch(()=>{if(net.isConnected)info.textContent='Không kết nối được máy chủ chấm công. Tải lại trang để thử lại.'});
  net.onsubmit=async e=>{e.preventDefault();try{await directApi('owner/network','POST',{ipv6Subnet:net.elements.ipv6Subnet.checked&&!net.elements.ipv6Subnet.disabled,append:!!net.elements.append?.checked});await refresh();toast('Đã lưu mạng tiệm.')}catch(err){net.querySelector('.form-error').textContent=err.message}};
 }
 const form=$('#invite-form');if(!form)return;
 form.onsubmit=async e=>{e.preventDefault();try{await api('owner/members','POST',Object.fromEntries(new FormData(form)));await refresh();toast('Đã thêm nhân viên.')}catch(err){form.querySelector('.form-error').textContent=err.message}};
}
function renderLogin(message=''){
 $('#app').innerHTML=`<div class="login-page"><div class="login-card"><div class="brand static-brand">${logo()}</div><h1>Đăng nhập</h1><p>Truy cập không gian quản lý tiệm của bạn.</p><form id="login-form"><div class="fields">${field('Email','email','','email','required autocomplete="username"')}${field('Mật khẩu','password','','password','required autocomplete="current-password"')}</div><p class="form-error" role="alert">${esc(message)}</p><button class="primary full" type="submit">Đăng nhập</button></form>${cloudConfig?'<button class="secondary full demo-btn" data-action="register">Tạo tài khoản</button>':config?.demo?'<button class="secondary full demo-btn" data-action="demo">Mở không gian trải nghiệm</button>':''}</div></div>`;
 $('#login-form').onsubmit=async e=>{
  e.preventDefault();const form=e.currentTarget,submit=form.querySelector('[type=submit]');submit.disabled=true;
  try{await api('login','POST',Object.fromEntries(new FormData(form)));await refresh()}
  catch(err){if(cloudConfig&&err.status===409){renderWorkspace();return}form.querySelector('.form-error').textContent=err.message;submit.disabled=false}
 };
}
function renderRegister(){
 $('#app').innerHTML=`<div class="login-page"><div class="login-card"><div class="brand static-brand">${logo()}</div><h1>Tạo tài khoản</h1><p>Đăng ký email để tạo không gian cho tiệm.</p><form id="register-form"><div class="fields">${field('Email','email','','email','required autocomplete="email"')}${field('Mật khẩu','password','','password','required minlength="6" autocomplete="new-password"')}</div><p class="form-error" role="alert"></p><button class="primary full" type="submit">Đăng ký</button></form><button class="secondary full demo-btn" data-action="login-screen">Quay lại đăng nhập</button></div></div>`;
 $('#register-form').onsubmit=async e=>{
  e.preventDefault();const form=e.currentTarget,submit=form.querySelector('[type=submit]');submit.disabled=true;
  try{const b=Object.fromEntries(new FormData(form));const d=await firebaseAuth('signUp',{...b,returnSecureToken:true});await firebaseAuth('sendOobCode',{requestType:'VERIFY_EMAIL',idToken:d.idToken});renderLogin('Đã gửi thư xác minh. Hãy xác minh email rồi đăng nhập.')}
  catch(err){form.querySelector('.form-error').textContent=err.message;submit.disabled=false}
 };
}
function renderWorkspace(){
 $('#app').innerHTML=`<div class="login-page"><div class="login-card"><div class="brand static-brand">${logo()}</div><h1>Tạo không gian tiệm</h1><p>Chủ tiệm có thể tạo không gian mới. Nếu bạn là nhân viên, vui lòng nhờ chủ tiệm thêm email của bạn trong Cài đặt rồi đăng nhập lại.</p><form id="workspace-form"><div class="fields">${field('Tên tiệm','name','','text','required maxlength="120"')}</div><p class="form-error" role="alert"></p><button class="primary full" type="submit">Tạo không gian</button></form><button class="secondary full demo-btn" data-action="logout">Đăng xuất</button></div></div>`;
 $('#workspace-form').onsubmit=async e=>{e.preventDefault();const f=e.currentTarget;try{await api('workspace','POST',Object.fromEntries(new FormData(f)));await refresh()}catch(err){f.querySelector('.form-error').textContent=err.message}};
}
function confirmOrderStatus(id,status){
 const booking=state.bookings.find(b=>b.id===id),sensitive=booking?.status==='Hoàn thành';
 if(sensitive&&state.user.role!=='admin'){toast('Chủ tiệm cần nhập PIN để sửa đơn hoàn thành.');return}
 dialog('Xác nhận trạng thái',`<form id="status-form" class="dialog-body"><p>Chuyển đơn sang “${esc(status)}”?</p>
 ${sensitive?`<p class="form-error">Thu nhập và bảng lương liên quan sẽ bị xóa để đối soát lại.</p>${pinInput('PIN chủ tiệm','pin')}<label class="field"><span><input type="checkbox" name="confirm" required> Tôi xác nhận ảnh hưởng đến thu nhập</span></label>`:''}
 <p class="form-error" role="alert"></p><div class="dialog-actions"><button type="button" class="secondary" data-action="close">Hủy</button><button class="primary" type="submit">Xác nhận</button></div></form>`);
 $('#status-form').onsubmit=async e=>{
  e.preventDefault();const f=e.currentTarget,btn=f.querySelector('[type=submit]');btn.disabled=true;
  try{
   let token;if(sensitive){const r=await api('pin/unlock','POST',{pin:f.elements.pin.value,section:'bookings'});token=r.unlock}
   await api('activity/orders/'+id+'/status','POST',{status,confirmFinancialImpact:sensitive},token);
   closeModal();await refresh();toast('Đã cập nhật trạng thái.');
  }catch(err){f.querySelector('.form-error[role=alert]').textContent=err.message;btn.disabled=false}
 };
}
document.addEventListener('click',async e=>{
 const el=e.target.closest('button,[data-action].scrim');if(!el)return;
 try{
 if(el.dataset.calendarView){calendarView=el.dataset.calendarView;await refresh();return}
 if(el.dataset.calendarMove){if(el.dataset.calendarToday)calendarDate=state.today;else moveCalendar(Number(el.dataset.calendarMove));await refresh();return}
 if(el.dataset.calendarDay){calendarDate=el.dataset.calendarDay;calendarView='day';await refresh();return}
 if(el.dataset.nav){await navTo(el.dataset.nav);return}
 if(el.dataset.create){if(unlockedSection!==el.dataset.create){await navTo(el.dataset.create);return}editForm(el.dataset.create);return}
 if(el.dataset.edit){if(unlockedSection!==el.dataset.edit){await navTo(el.dataset.edit);return}editForm(el.dataset.edit,el.dataset.id);return}
 if(el.dataset.removeKind){await deletePrompt(el.dataset.removeKind,el.dataset.id);return}
 if(el.dataset.invoice){printInvoice(el.dataset.invoice);return}
 if(el.dataset.deviceDecision){
  const status=el.dataset.deviceDecision,id=el.dataset.id;
  await api('owner/devices','POST',{id,status});await refresh();toast(status==='approved'?'Đã duyệt thiết bị.':'Đã thu hồi thiết bị.');return;
 }
 if(el.dataset.workAction){await workforceAction(el.dataset.workAction,el.dataset.id);return}
 if(el.dataset.orderStatus){
  confirmOrderStatus(el.dataset.id,el.dataset.orderStatus);return;
 }
 switch(el.dataset.action){
 case 'more-list':{
  const r=await api('owner/records-page?kind='+page+'&cursor='+encodeURIComponent(pageCursor));
  state[page]=[...state[page],...r.rows];pageCursor=r.next;render();break;
 }
 case 'more-bookings':await moreRecords('bookings');break;
 case 'more-cash':await moreRecords('cash');break;
 case 'open-attendance':closeModal();await navTo('attendance');break;
 case 'check-network':{
  const out=$('#network-check-result');out.textContent='Đang kiểm tra…';
  try{const n=await directApi('workforce/network-check');
   out.textContent=!n.ready?'Máy chủ chưa xác minh được IP. Hãy báo chủ tiệm.':!n.configured?'Chủ tiệm chưa lưu mạng.':n.match?'Mạng đã khớp với mạng tiệm.':'IP '+n.ip+' chưa khớp mạng tiệm. Nhờ chủ tiệm kiểm tra cấu hình.';
  }catch(err){out.textContent=err.message}break;
 }
 case 'register-device':registerDeviceDialog();break;
 case 'my-clock':if(page!=='overview')await navTo('overview');if(menuOpen){menuOpen=false;render()}$('#my-clock')?.scrollIntoView({behavior:'smooth'});break;
 case 'new-order':orderDialog();break;
 case 'order-detail':orderDetail(el.dataset.id);break;
 case 'contact':contactDialog(el.dataset.id);break;
 case 'reset-pin':setupPinDialog(pendingNavigation||unlockedSection||'settings');break;
 case 'family-sync':{
  let cursor='',count=0;
  do{const r=await api('owner/familybox/sync','POST',{cursor});count+=r.processed;cursor=r.next;}while(cursor);
  await refresh();toast('Đã đồng bộ '+count+' đơn Family Box.');break;
 }
 case 'edit-branding':brandingDialog();break;
 case 'toggle-online':await api('owner/online','POST',{enabled:!state.onlineEnabled});await refresh();toast('Đã cập nhật đặt lịch online.');break;
 case 'copy-link':await navigator.clipboard.writeText(location.origin+'/booking.html?shop='+encodeURIComponent(state.user.tenant_id));toast('Đã sao chép liên kết.');break;
 case 'remove-member':{
  const id=el.dataset.id;
  dialog('Gỡ quyền nhân viên',`<div class="dialog-body"><p>Gỡ quyền truy cập của tài khoản này?</p><p class="form-error"></p><div class="dialog-actions"><button class="secondary" data-action="close">Hủy</button><button class="danger" id="confirm-remove">Gỡ quyền</button></div></div>`);
  $('#confirm-remove').onclick=async()=>{try{await api('owner/members/'+encodeURIComponent(id),'DELETE');closeModal();await refresh();toast('Đã gỡ quyền.')}catch(err){$('.form-error').textContent=err.message}};break;
 }
 case 'register':renderRegister();break;
 case 'login-screen':renderLogin();break;
 case 'close':pendingNavigation=null;closeModal();break;
 case 'delete':await deletePrompt();break;
 case 'menu':menuOpen=!menuOpen;render();break;
 case 'search':searchDialog();break;
 case 'notifications':notifications();break;
 case 'account':dialog('Tài khoản',`<div class="dialog-body"><div class="setting-row"><span>Người dùng</span><strong>${esc(state.user.name)}</strong></div><button class="secondary" data-action="logout">${icon('logout',16)} Đăng xuất</button></div>`);break;
 case 'help':dialog('Trợ giúp',`<div class="dialog-body"><p>Chọn mục ở thanh bên để quản lý lịch hẹn, khách hàng, dịch vụ và nhân sự. Doanh thu được tính từ các lịch có trạng thái Hoàn thành.</p><p>Để đặt lịch, hãy thêm khách hàng, dịch vụ và nhân viên trước.</p></div>`);break;
 case 'logout':await api('logout','POST');sessionStorage.setItem('spa-logged-out','yes');state=null;unlockToken='';unlockedSection='';page='overview';history.replaceState(null,'','#overview');closeModal();renderLogin();break;
 case 'demo':await api('demo','POST');sessionStorage.removeItem('spa-logged-out');await refresh();break;
 }
 }catch(err){toast(err.message)}
});
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'){closeModal();if(menuOpen){menuOpen=false;render()}}
 if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'&&state&&unlockedSection){e.preventDefault();searchDialog()}
});
document.addEventListener('input',e=>{
 if(e.target.id==='list-search'){
  const pos=e.target.selectionStart;filter=e.target.value;render();const input=$('#list-search');input.focus();input.setSelectionRange(pos,pos);
 }
});
document.addEventListener('change',e=>{
 if(e.target.dataset.orderChange){
  const status=e.target.value,id=e.target.dataset.orderChange,current=e.target.dataset.current;
  e.target.value=current;if(status!==current)confirmOrderStatus(id,status);
 }
 if(e.target.id==='date-filter'){dateFilter=e.target.value;render()}
});
setInterval(()=>{
 if(!state)return;
 const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Ho_Chi_Minh',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 if(today!==state.today){state.today=today;render()}
},60000);
let refreshing=false;
function canSync(){return !!state&&!document.hidden&&!modal&&!$('#overlay-root .overlay')&&!['INPUT','SELECT','TEXTAREA'].includes(document.activeElement?.tagName)}
async function syncVisible(force=false){
 if(!canSync()||refreshing)return;
 refreshing=true;
 try{
  const revision=state.syncRevision;
  const sync=await api('sync?wait='+(force?'0':'1')+'&since='+encodeURIComponent(revision??0));
  if(canSync()&&(force||sync.revision!==state.syncRevision))await refresh();
 }catch{/* Retry on the next connection. */}finally{refreshing=false}
}
setInterval(()=>syncVisible(),1500);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)syncVisible(true)});
window.addEventListener('focus',()=>syncVisible(true));
window.addEventListener('online',()=>syncVisible(true));
function syncPage(){
 const raw=location.hash.slice(1),p=ownerSections.includes(raw)?raw:'overview';
 if(!state){page='overview';return}
 if(p!==page)navTo(p).catch(err=>toast(err.message));
}
window.addEventListener('popstate',syncPage);
window.addEventListener('hashchange',syncPage);
async function init(){
 syncPage();
 try{
  try{
   const r=await fetch('/__/firebase/init.json');
   if(r.ok){const d=await r.json();if(d.projectId==='tn-spa-bmt-667'&&d.apiKey)cloudConfig=d}
  }catch{}
  config=await api('config');
  try{await refresh();syncPage()}catch(e){
   if(cloudConfig&&e.status===409){renderWorkspace();return}
   if(cloudConfig&&e.status===403){renderLogin(e.message);return}
   if(e.status!==401)throw e;
   if(config.demo && sessionStorage.getItem('spa-logged-out')!=='yes'){await api('demo','POST');await refresh()}
   else renderLogin();
  }
 }catch(e){$('#app').innerHTML=`<div class="loading">${esc(e.message)}</div>`}
}
init();
