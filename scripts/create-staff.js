import { openDatabase, hashPassword, id } from '../database.js';
const { OWNER_EMAIL:owner, STAFF_EMAIL:email, STAFF_NAME:name, STAFF_PASSWORD:password }=process.env;
if(!owner||!email||!name||!password||password.length<12||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){
  console.error('Cần OWNER_EMAIL, STAFF_EMAIL, STAFF_NAME và STAFF_PASSWORD (ít nhất 12 ký tự).');process.exit(1);
}
const db=openDatabase();
try{
  const admin=db.prepare("SELECT tenant_id FROM users WHERE email=? AND role='admin'").get(owner.toLowerCase());
  if(!admin)throw new Error('Không tìm thấy chủ tiệm.');
  db.prepare('INSERT INTO users VALUES(?,?,?,?,?,?)').run(id(),admin.tenant_id,email.toLowerCase(),hashPassword(password),name,'staff');
  console.log('Đã tạo tài khoản nhân viên.');
}finally{db.close()}
