const shop=new URLSearchParams(location.search).get('shop')||'';
const form=document.querySelector('#public-booking'),intro=document.querySelector('#booking-intro'),message=document.querySelector('#booking-message');
let serviceSignature='';
let logoVersion=null,logoRequest=0;
async function updateBrand(d){
 document.querySelector('#shop-name').textContent='Đặt lịch · '+d.name;
 const img=document.querySelector('#shop-logo'),version=d.brandVersion||null;
 if(!version){logoVersion=null;logoRequest++;img.hidden=true;img.removeAttribute('src');return}
 if(logoVersion===version)return;
 const request=++logoRequest;
 try{
  const r=await fetch('/api/public/shops/'+encodeURIComponent(shop)+'/logo',{cache:'no-store'});
  const b=await r.json();
  if(request!==logoRequest||!r.ok||b.version!==version||!b.logo)return;
  img.src=b.logo;img.hidden=false;logoVersion=version;
 }catch{/* Retry on the next refresh. */}
}
const requestId=crypto.randomUUID();
function updateServices(services){
 const signature=JSON.stringify(services);
 if(signature===serviceSignature)return;
 serviceSignature=signature;
 const selected=form.elements.serviceId.value;
 form.elements.serviceId.replaceChildren();
 for(const s of services){const o=document.createElement('option');o.value=s.id;o.textContent=s.name+' · '+new Intl.NumberFormat('vi-VN').format(s.price)+' ₫';form.elements.serviceId.append(o)}
 if(services.some(s=>s.id===selected))form.elements.serviceId.value=selected;
 form.querySelector('[type=submit]').disabled=!services.length;
}
async function syncBooking(){
 if(document.hidden||!/^[a-f0-9-]{36}$/.test(shop))return;
 try{
  const r=await fetch('/api/public/shops/'+shop,{cache:'no-store'}),d=await r.json();
  if(!r.ok){form.hidden=true;intro.textContent=d.error||'Tiệm chưa mở đặt lịch.';return}
  await updateBrand(d);
  updateServices(d.services);
  if(!d.services.length){form.hidden=true;intro.textContent='Tiệm chưa mở dịch vụ đặt online.'}
 }catch{/* Retry after reconnecting. */}
}
async function init(){
 try{
  if(!/^[a-f0-9-]{36}$/.test(shop))throw new Error('Liên kết đặt lịch không hợp lệ.');
  const r=await fetch('/api/public/shops/'+shop),d=await r.json();
  if(!r.ok)throw new Error(d.error||'Tiệm chưa mở đặt lịch.');
  await updateBrand(d);
  intro.textContent='Gửi yêu cầu để tiệm xác nhận lịch hẹn của bạn.';
  updateServices(d.services);
  if(!d.services.length){intro.textContent='Tiệm chưa mở dịch vụ đặt online.';return}
  form.elements.date.min=d.today;form.elements.date.value=d.today;form.elements.time.value='09:00';form.hidden=false;
 }catch(e){intro.textContent=e.message}
}
form.onsubmit=async e=>{
 e.preventDefault();const btn=form.querySelector('[type=submit]');btn.disabled=true;message.textContent='';
 try{
  const data={...Object.fromEntries(new FormData(form)),tenant:shop,requestId};
  const r=await fetch('/api/public/book',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
  const d=await r.json();if(!r.ok)throw new Error(d.error||'Không thể gửi yêu cầu.');
  form.hidden=true;intro.textContent='Đã gửi yêu cầu. Tiệm sẽ kiểm tra và xác nhận lịch hẹn.';
 }catch(err){message.textContent=err.message;btn.disabled=false}
};
init();

setInterval(syncBooking,10000);
window.addEventListener('focus',syncBooking);
window.addEventListener('online',syncBooking);
document.addEventListener('visibilitychange',syncBooking);
