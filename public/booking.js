const shop=new URLSearchParams(location.search).get('shop')||'';
const form=document.querySelector('#public-booking'),intro=document.querySelector('#booking-intro'),message=document.querySelector('#booking-message');
async function init(){
 try{
  if(!/^[a-f0-9-]{36}$/.test(shop))throw new Error('Liên kết đặt lịch không hợp lệ.');
  const r=await fetch('/api/public/shops/'+shop),d=await r.json();
  if(!r.ok)throw new Error(d.error||'Tiệm chưa mở đặt lịch.');
  document.querySelector('#shop-name').textContent='Đặt lịch · '+d.name;
  intro.textContent='Gửi yêu cầu để tiệm xác nhận lịch hẹn của bạn.';
  for(const s of d.services){const o=document.createElement('option');o.value=s.id;o.textContent=s.name+' · '+new Intl.NumberFormat('vi-VN').format(s.price)+' ₫';form.elements.serviceId.append(o)}
  if(!d.services.length){intro.textContent='Tiệm chưa mở dịch vụ đặt online.';return}
  form.elements.date.min=d.today;form.elements.date.value=d.today;form.elements.time.value='09:00';form.hidden=false;
 }catch(e){intro.textContent=e.message}
}
form.onsubmit=async e=>{
 e.preventDefault();const btn=form.querySelector('[type=submit]');btn.disabled=true;message.textContent='';
 try{
  const data={...Object.fromEntries(new FormData(form)),tenant:shop};
  const r=await fetch('/api/public/book',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
  const d=await r.json();if(!r.ok)throw new Error(d.error||'Không thể gửi yêu cầu.');
  form.hidden=true;intro.textContent='Đã gửi yêu cầu. Tiệm sẽ kiểm tra và xác nhận lịch hẹn.';
 }catch(err){message.textContent=err.message;btn.disabled=false}
};
init();
