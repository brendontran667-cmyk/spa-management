// Check the hosting release on every page, including public booking links.
const loaded=document.querySelector('meta[name="spaflow-release"]')?.content;
let checking=false,updatePending=false;
const dirty=new Set();
document.addEventListener('input',e=>dirty.add(e.target));
document.addEventListener('change',e=>dirty.add(e.target));
document.addEventListener('submit',e=>{for(const x of dirty)if(e.target.contains(x))dirty.delete(x)});
function editing(){for(const x of dirty)if(!x.isConnected)dirty.delete(x);return !!document.querySelector('.overlay')||dirty.size>0}
function updateNotice(){
 if(document.getElementById('release-notice'))return;
 const box=document.createElement('div');box.id='release-notice';
 box.setAttribute('role','status');
 box.style.cssText='position:fixed;bottom:12px;left:12px;right:12px;z-index:9999;background:#214f45;color:white;padding:12px;border-radius:12px;text-align:center';
 box.textContent='Có phiên bản mới. Trang sẽ tự cập nhật khi bạn nhập xong. ';
 const b=document.createElement('button');b.textContent='Tải lại ngay';b.type='button';
 b.onclick=()=>{if(!editing()||confirm('Tải lại có thể làm mất nội dung đang nhập. Tiếp tục?'))location.reload()};
 box.append(b);document.body.append(box);
}
async function checkRelease(){
 if(!loaded||checking)return;
 checking=true;
 try{
  const r=await fetch('/version.json?check='+Date.now(),{cache:'no-store'});
  if(!r.ok)return;
  const {version}=await r.json();
  if(version&&version!==loaded){
   updatePending=true;
   if(!editing()){location.reload();return}
   updateNotice();
  }
 }catch{/* Retry after reconnecting. */}finally{checking=false}
}
setInterval(checkRelease,5000);
window.addEventListener('focus',checkRelease);
window.addEventListener('online',checkRelease);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)checkRelease()});
document.addEventListener('reset',e=>{for(const x of dirty)if(e.target.contains(x))dirty.delete(x)});
document.addEventListener('focusout',()=>{if(updatePending)setTimeout(checkRelease,500)});
checkRelease();
