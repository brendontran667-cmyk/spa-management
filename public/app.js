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
const nav=[['overview','grid','Tổng quan'],['bookings','calendar','Lịch hẹn'],['customers','users','Khách hàng'],['services','spark','Dịch vụ'],['staff','staff','Nhân sự'],['revenue','chart','Doanh thu']];
const names=Object.fromEntries(nav.map(([k,,v])=>[k,v]));
const singular={bookings:'lịch hẹn',customers:'khách hàng',services:'dịch vụ',staff:'nhân viên'};
const statusList=['Chờ xác nhận','Đã xác nhận','Hoàn thành','Đã hủy'];
let state=null,config=null,page='overview',filter='',dateFilter='',modal=null,menuOpen=false;
let toastTimer;
function toast(message){const el=$('#toast');el.textContent=message;el.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('show'),3200)}
async function api(path,method='GET',data){
  const r=await fetch('/api/'+path,{method,headers:method==='GET'?{}:{'Content-Type':'application/json'},...(method==='GET'?{}:{body:JSON.stringify(data||{})})});
  const result=await r.json();
  if(!r.ok) throw Object.assign(new Error(result.error||'Có lỗi xảy ra.'),{status:r.status});
  return result;
}
async function refresh(){state=await api('state');render()}
function dateOffset(date,offset){const d=new Date(date+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+offset);return d.toISOString().slice(0,10)}
function formatDate(date,opts={day:'2-digit',month:'2-digit',year:'numeric'}){return new Intl.DateTimeFormat('vi-VN',{timeZone:'UTC',...opts}).format(new Date(date+'T12:00:00Z'))}
function lookup(kind,id){return state[kind].find(x=>x.id===id)||{name:'—'}}
function initials(name){return name.trim().split(/\s+/).slice(-2).map(x=>x[0]).join('').toUpperCase()}
function avatar(name,seed=0,large=false){let h=seed;for(const c of name)h=(h*31+c.charCodeAt(0))>>>0;return `<span class="avatar tone-${h%6} ${large?'large':''}">${esc(initials(name))}</span>`}
function badge(s){return `<span class="badge ${({'Chờ xác nhận':'pending','Đã xác nhận':'confirmed','Hoàn thành':'done','Đã hủy':'cancelled','Đang làm việc':'done','Tạm nghỉ':'pending'})[s]||''}"><i></i>${esc(s)}</span>`}
function sortedBookings(){return [...state.bookings].sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time))}
function navTo(p){page=p;filter='';dateFilter='';menuOpen=false;closeModal();if(location.hash!=='#'+p)history.pushState(null,'','#'+p);render();window.scrollTo(0,0)}
function logo(){return `<span class="brand-mark">${icon('leaf',27)}</span><span class="brand-text">SpaFlow<small>SPA MANAGEMENT</small></span>`}
function shell(content){
 const title=names[page]||'Cài đặt';
 return `<div class="layout ${menuOpen?'menu-open':''}">
 <div class="scrim" data-action="menu"></div>
 <aside class="sidebar">
 <button class="brand" data-nav="overview" aria-label="SpaFlow - Tổng quan">${logo()}</button>
 <button class="workspace" data-nav="settings"><span class="store-icon">${icon('store',21)}</span><span class="workspace-name"><strong>${esc(state.user.tenant_name)}</strong><small>Không gian tiệm</small></span>${icon('down',16)}</button>
 <div class="nav-label">QUẢN LÝ TIỆM</div>
 <nav>${nav.map(([key,ico,label])=>`<button class="nav-item ${page===key?'active':''}" data-nav="${key}">${icon(ico)}<span>${label}</span>${key==='bookings'&&pendingCount()?'<b class="nav-count">'+pendingCount()+'</b>':''}</button>`).join('')}</nav>
 <div class="sidebar-bottom">
 <button class="nav-item ${page==='settings'?'active':''}" data-nav="settings">${icon('settings')}<span>Cài đặt</span></button>
 <button class="nav-item" data-action="help">${icon('help')}<span>Trợ giúp</span></button>
 <button class="profile" data-action="account">${avatar(state.user.name,1,true)}<span><strong>${esc(state.user.name)}</strong><small>${state.user.role==='admin'?'Quản trị viên':'Nhân viên'}</small></span>${icon('down',16)}</button>
 </div></aside>
 <div class="main-area">
 <header class="topbar"><div class="crumb"><button class="icon-btn mobile-menu" data-action="menu" aria-label="Mở menu">${icon('menu')}</button><span class="crumb-root">Không gian làm việc</span>${icon('chevron',15)}<strong>${title}</strong></div>
 <div class="top-actions"><button class="search-trigger" data-action="search">${icon('search',18)}<span>Tìm kiếm...</span><kbd>⌘ K</kbd></button><button class="icon-btn notification" data-action="notifications" aria-label="Thông báo">${icon('bell',21)}${pendingCount()?'<i></i>':''}</button></div></header>
 <main class="main-content">${content}</main>
 </div></div>`;
}
function pendingCount(){return state.bookings.filter(b=>b.status==='Chờ xác nhận'&&b.date>=state.today).length}
function metric(ico,label,value,caption,tone){return `<div class="metric"><div class="metric-icon ${tone}">${icon(ico,23)}</div><div class="metric-body"><span>${label}</span><strong>${value}</strong><small>${caption}</small></div></div>`}
function dashboard(){
 const today=sortedBookings().filter(x=>x.date===state.today);
 const revenue=today.filter(x=>x.status==='Hoàn thành').reduce((s,x)=>s+x.price,0);
 const first=state.user.name.split(' ').slice(-2).join(' ');
 return `<section class="hero"><div class="hero-copy"><div class="eyebrow">${icon('spark',15)} KHÔNG GIAN QUẢN LÝ</div><h1>Xin chào, ${esc(first)}</h1><p>Cùng theo dõi hoạt động của tiệm hôm nay nhé.</p><button class="primary" data-create="bookings">${icon('plus',18)} Đặt lịch hẹn</button></div><div class="hero-art" aria-hidden="true"></div></section>
 <div class="section-heading"><div><div class="overline">TỔNG QUAN HÔM NAY</div><h2>Hoạt động của tiệm</h2></div><div class="date-pill">${icon('calendar',16)} ${formatDate(state.today,{weekday:'short',day:'numeric',month:'long'})}</div></div>
 <section class="metrics">
 ${metric('calendar','Lịch hẹn hôm nay',today.filter(x=>x.status!=='Đã hủy').length,'Lịch trong ngày','mint')}
 ${metric('wallet','Doanh thu hôm nay',money(revenue),'Từ lịch hoàn thành','sand')}
 ${metric('users','Tổng khách hàng',state.customers.length,'Khách trong hệ thống','lavender')}
 ${metric('staff','Nhân sự hoạt động',state.staff.filter(x=>x.status==='Đang làm việc').length,'Đang làm việc','peach')}
 </section>
 <div class="dashboard-grid"><section class="panel appointments"><div class="panel-header"><div><h2>Lịch hẹn hôm nay</h2><p>Danh sách lịch hẹn của tiệm</p></div><button class="text-btn" data-nav="bookings">Xem tất cả ${icon('arrow',16)}</button></div>
 ${today.length?bookingTable(today.slice(0,6),true):empty('Chưa có lịch hẹn hôm nay.','bookings')}</section>
 <section class="panel chart-panel"><div class="panel-header"><div><h2>Doanh thu</h2><p>7 ngày gần nhất</p></div><span class="chart-icon">${icon('chart',19)}</span></div>${revenueChart()}</section></div>`;
}
function bookingTable(rows,compact=false){
 return `<div class="table-wrap"><table><thead><tr><th>Khách hàng</th><th>Dịch vụ</th><th>${compact?'Giờ':'Ngày / giờ'}</th><th>Trạng thái</th>${compact?'':'<th></th>'}</tr></thead><tbody>
 ${rows.map(b=>{const c=lookup('customers',b.customerId),s=lookup('services',b.serviceId);return `<tr><td><div class="person-cell">${avatar(c.name)}<span><strong>${esc(c.name)}</strong>${compact?'':`<small>${esc(lookup('staff',b.staffId).name)}</small>`}</span></div></td><td>${esc(s.name)}</td><td class="time-cell">${compact?'':formatDate(b.date)+' · '}${esc(b.time)}</td><td>${badge(b.status)}</td>${compact?'':`<td><button class="icon-btn" data-edit="bookings" data-id="${b.id}" aria-label="Sửa lịch hẹn">${icon('edit',17)}</button></td>`}</tr>`}).join('')}</tbody></table></div>`;
}
function revenueChart(){
 const days=Array.from({length:7},(_,i)=>dateOffset(state.today,i-6));
 const vals=days.map(d=>state.bookings.filter(b=>b.date===d&&b.status==='Hoàn thành').reduce((s,b)=>s+b.price,0));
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
 ${filtered.length?(kind==='bookings'?bookingTable(filtered):recordTable(kind,filtered)):empty('Chưa có dữ liệu phù hợp.',kind)}</section>`;
}
function recordTable(kind,rows){
 const headers={customers:['Số điện thoại','Ghi chú'],services:['Nhóm','Thời lượng','Giá'],staff:['Chuyên môn','Số điện thoại','Trạng thái']}[kind];
 return `<div class="table-wrap"><table><thead><tr><th>${kind==='customers'?'Khách hàng':kind==='staff'?'Nhân viên':'Dịch vụ'}</th>${headers.map(x=>`<th>${x}</th>`).join('')}<th></th></tr></thead><tbody>${rows.map(r=>{
 const cells=kind==='customers'?[esc(r.phone||'—'),esc(r.notes||'—')]:kind==='services'?[esc(r.category),r.duration+' phút',money(r.price)]:[esc(r.specialty),esc(r.phone||'—'),badge(r.status)];
 return `<tr><td><div class="person-cell">${kind==='services'?'<span class="service-avatar">'+icon('spark',19)+'</span>':avatar(r.name)}<strong>${esc(r.name)}</strong></div></td>${cells.map(c=>`<td>${c}</td>`).join('')}<td><button class="icon-btn" data-edit="${kind}" data-id="${r.id}" aria-label="Chỉnh sửa">${icon('edit',17)}</button></td></tr>`;
 }).join('')}</tbody></table></div>`;
}
function render(){
 if(!state){renderLogin();return}
 if(![...nav.map(x=>x[0]),'settings'].includes(page))page='overview';
 let content=page==='overview'?dashboard():page==='revenue'?`<div class="page-heading"><div><div class="overline">BÁO CÁO</div><h1>Doanh thu</h1><p>Thống kê từ các lịch hẹn đã hoàn thành.</p></div></div><section class="panel revenue-view"><h2>7 ngày gần nhất</h2>${revenueChart()}</section><section class="panel"><div class="panel-header"><h2>Lịch đã hoàn thành</h2></div>${bookingTable(sortedBookings().filter(x=>x.status==='Hoàn thành').reverse())}</section>`:page==='settings'?`<div class="page-heading"><div><div class="overline">KHÔNG GIAN TIỆM</div><h1>Cài đặt</h1><p>Thông tin không gian đang sử dụng.</p></div></div><section class="panel settings-panel"><h2>Thông tin tiệm</h2><div class="setting-row"><span>Tên tiệm</span><strong>${esc(state.user.tenant_name)}</strong></div><div class="setting-row"><span>Tài khoản</span><strong>${esc(state.user.email)}</strong></div><div class="setting-row"><span>Vai trò</span><strong>${state.user.role==='admin'?'Quản trị viên':'Nhân viên'}</strong></div><button class="secondary" data-action="logout">${icon('logout',17)} Đăng xuất</button></section>`:listPage();
 $('#app').innerHTML=shell(content);
}
function closeModal(){modal=null;$('#overlay-root').innerHTML='';document.body.classList.remove('modal-open')}
function dialog(title,content,wide=false){
 $('#overlay-root').innerHTML=`<div class="overlay"><section class="dialog ${wide?'wide':''}" role="dialog" aria-modal="true" aria-label="${esc(title)}"><div class="dialog-head"><h2>${esc(title)}</h2><button class="icon-btn" data-action="close" aria-label="Đóng">${icon('close')}</button></div>${content}</section></div>`;
 document.body.classList.add('modal-open');
 requestAnimationFrame(()=>$('#overlay-root input, #overlay-root select, #overlay-root button')?.focus());
}
function field(label,name,value='',type='text',extra=''){
 return `<label class="field"><span>${label}</span><input name="${name}" type="${type}" value="${esc(value)}" ${extra}></label>`;
}
function selectField(label,name,options,value){
 return `<label class="field"><span>${label}</span><select name="${name}" required>${options.map(([v,t])=>`<option value="${esc(v)}" ${v===value?'selected':''}>${esc(t)}</option>`).join('')}</select></label>`;
}
function textArea(label,name,value=''){return `<label class="field"><span>${label}</span><textarea name="${name}" maxlength="1000" rows="3">${esc(value)}</textarea></label>`}
function editForm(kind,key){
 const r=key?state[kind].find(x=>x.id===key):{};if(!r)return;
 modal={kind,key};
 let fields='';
 if(kind==='customers')fields=field('Họ tên','name',r.name,'text','required maxlength="120"')+field('Số điện thoại','phone',r.phone,'tel','maxlength="30"')+textArea('Ghi chú', 'notes',r.notes);
 if(kind==='services')fields=field('Tên dịch vụ','name',r.name,'text','required maxlength="120"')+field('Nhóm dịch vụ','category',r.category,'text','required maxlength="120"')+field('Thời lượng (phút)','duration',r.duration||60,'number','required min="5" max="480"')+field('Giá (VNĐ)','price',r.price??0,'number','required min="0" max="1000000000"');
 if(kind==='staff')fields=field('Họ tên','name',r.name,'text','required maxlength="120"')+field('Số điện thoại','phone',r.phone,'tel','maxlength="30"')+field('Chuyên môn','specialty',r.specialty,'text','required maxlength="120"')+selectField('Trạng thái','status',['Đang làm việc','Tạm nghỉ'].map(x=>[x,x]),r.status||'Đang làm việc');
 if(kind==='bookings'){
   if(!state.customers.length||!state.services.length||!state.staff.length){
     dialog('Đặt lịch hẹn',`<div class="dialog-body"><p>Hãy thêm khách hàng, dịch vụ và nhân viên trước khi đặt lịch.</p><div class="quick-links">${['customers','services','staff'].map(k=>`<button class="secondary" data-create="${k}">Thêm ${singular[k]}</button>`).join('')}</div></div>`);return;
   }
   const opts=k=>state[k].map(x=>[x.id,x.name]);
   fields=selectField('Khách hàng','customerId',opts('customers'),r.customerId)+selectField('Dịch vụ','serviceId',opts('services'),r.serviceId)+selectField('Nhân viên','staffId',opts('staff'),r.staffId)+`<div class="field-row">${field('Ngày','date',r.date||state.today,'date','required')}${field('Giờ','time',r.time||'09:00','time','required')}</div>`+selectField('Trạng thái','status',statusList.map(x=>[x,x]),r.status||statusList[0])+textArea('Ghi chú','notes',r.notes);
 }
 dialog((key?'Chỉnh sửa ':'Thêm ')+singular[kind],`<form id="record-form" class="dialog-body"><div class="fields">${fields}</div><p class="form-error" role="alert"></p><div class="dialog-actions">${key?`<button type="button" class="danger-text" data-action="delete">${icon('trash',16)} Xóa</button>`:''}<span class="spacer"></span><button type="button" class="secondary" data-action="close">Hủy</button><button class="primary" type="submit">Lưu thay đổi</button></div></form>`);
 $('#record-form').addEventListener('submit',async e=>{
   e.preventDefault();const form=e.currentTarget, data=Object.fromEntries(new FormData(form));
   const submit=form.querySelector('[type=submit]');submit.disabled=true;
   try{await api(kind+(key?'/'+key:''),key?'PUT':'POST',data);closeModal();await refresh();toast('Đã lưu thành công.')}
   catch(err){form.querySelector('.form-error').textContent=err.message;submit.disabled=false}
 });
}
function deletePrompt(){
 const {kind,key}=modal||{};if(!key)return;
 dialog('Xác nhận xóa',`<div class="dialog-body"><p>Bạn có chắc muốn xóa ${singular[kind]} này? Thao tác không thể hoàn tác.</p><p class="form-error" role="alert"></p><div class="dialog-actions"><button class="secondary" data-action="close">Hủy</button><button class="danger" id="confirm-delete">Xóa</button></div></div>`);
 $('#confirm-delete').onclick=async()=>{try{await api(kind+'/'+key,'DELETE');closeModal();await refresh();toast('Đã xóa dữ liệu.')}catch(e){$('.form-error').textContent=e.message}};
}
function searchDialog(){
 dialog('Tìm kiếm',`<div class="dialog-body"><label class="inline-search full">${icon('search',18)}<input id="global-search" placeholder="Tìm khách hàng, dịch vụ, nhân sự..." autofocus></label><div id="search-results" class="search-results"><p class="muted">Nhập từ khóa để tìm trong tiệm.</p></div></div>`);
 $('#global-search').focus();
 $('#global-search').oninput=e=>{
 const q=e.target.value.trim().toLocaleLowerCase('vi');
 if(!q){$('#search-results').innerHTML='<p class="muted">Nhập từ khóa để tìm trong tiệm.</p>';return}
 const results=['customers','services','staff'].flatMap(k=>state[k].filter(x=>x.name.toLocaleLowerCase('vi').includes(q)).map(x=>({k,x}))).slice(0,15);
 $('#search-results').innerHTML=results.map(({k,x})=>`<button class="result-item" data-edit="${k}" data-id="${x.id}"><span>${esc(x.name)}</span><small>${names[k]}</small></button>`).join('')||'<p class="muted">Không tìm thấy kết quả.</p>';
 };
}
function notifications(){
 const rows=sortedBookings().filter(x=>x.status==='Chờ xác nhận'&&x.date>=state.today);
 dialog('Thông báo',`<div class="dialog-body">${rows.length?rows.map(x=>`<button class="result-item" data-edit="bookings" data-id="${x.id}"><span><strong>${esc(lookup('customers',x.customerId).name)}</strong><small>${esc(lookup('services',x.serviceId).name)}</small></span><small>${formatDate(x.date)} · ${x.time}</small></button>`).join(''):'<p>Không có lịch đang chờ xác nhận.</p>'}</div>`);
}
function renderLogin(){
 $('#app').innerHTML=`<div class="login-page"><div class="login-card"><div class="brand static-brand">${logo()}</div><h1>Đăng nhập</h1><p>Truy cập không gian quản lý tiệm của bạn.</p><form id="login-form"><div class="fields">${field('Email','email','','email','required autocomplete="username"')}${field('Mật khẩu','password','','password','required autocomplete="current-password"')}</div><p class="form-error" role="alert"></p><button class="primary full" type="submit">Đăng nhập</button></form>${config?.demo?'<button class="secondary full demo-btn" data-action="demo">Mở không gian trải nghiệm</button>':''}</div></div>`;
 $('#login-form').onsubmit=async e=>{e.preventDefault();try{await api('login','POST',Object.fromEntries(new FormData(e.target)));await refresh()}catch(err){$('.form-error').textContent=err.message}};
}
document.addEventListener('click',async e=>{
 const el=e.target.closest('button,[data-action].scrim');if(!el)return;
 try{
 if(el.dataset.nav){navTo(el.dataset.nav);return}
 if(el.dataset.create){editForm(el.dataset.create);return}
 if(el.dataset.edit){editForm(el.dataset.edit,el.dataset.id);return}
 switch(el.dataset.action){
 case 'close':closeModal();break;
 case 'delete':deletePrompt();break;
 case 'menu':menuOpen=!menuOpen;render();break;
 case 'search':searchDialog();break;
 case 'notifications':notifications();break;
 case 'account':dialog('Tài khoản',`<div class="dialog-body"><div class="setting-row"><span>Người dùng</span><strong>${esc(state.user.name)}</strong></div><button class="secondary" data-action="logout">${icon('logout',16)} Đăng xuất</button></div>`);break;
 case 'help':dialog('Trợ giúp',`<div class="dialog-body"><p>Chọn mục ở thanh bên để quản lý lịch hẹn, khách hàng, dịch vụ và nhân sự. Doanh thu được tính từ các lịch có trạng thái Hoàn thành.</p><p>Để đặt lịch, hãy thêm khách hàng, dịch vụ và nhân viên trước.</p></div>`);break;
 case 'logout':await api('logout','POST');sessionStorage.setItem('spa-logged-out','yes');state=null;closeModal();renderLogin();break;
 case 'demo':await api('demo','POST');sessionStorage.removeItem('spa-logged-out');await refresh();break;
 }
 }catch(err){toast(err.message)}
});
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'){closeModal();if(menuOpen){menuOpen=false;render()}}
 if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'&&state){e.preventDefault();searchDialog()}
});
document.addEventListener('input',e=>{
 if(e.target.id==='list-search'){
  const pos=e.target.selectionStart;filter=e.target.value;render();const input=$('#list-search');input.focus();input.setSelectionRange(pos,pos);
 }
});
document.addEventListener('change',e=>{if(e.target.id==='date-filter'){dateFilter=e.target.value;render()}});
function syncPage(){const p=location.hash.slice(1);page=[...nav.map(x=>x[0]),'settings'].includes(p)?p:'overview';filter='';dateFilter='';closeModal();if(state)render()}
window.addEventListener('popstate',syncPage);
window.addEventListener('hashchange',syncPage);
async function init(){
 syncPage();
 try{
  config=await api('config');
  try{await refresh()}catch(e){
   if(e.status!==401)throw e;
   if(config.demo && sessionStorage.getItem('spa-logged-out')!=='yes'){await api('demo','POST');await refresh()}
   else renderLogin();
  }
 }catch(e){$('#app').innerHTML=`<div class="loading">${esc(e.message)}</div>`}
}
init();
