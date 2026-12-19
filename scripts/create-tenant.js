import { openDatabase, createTenant } from '../database.js';
const { TENANT_NAME: name, ADMIN_EMAIL: email, ADMIN_PASSWORD: password, ADMIN_NAME: adminName } = process.env;
if (!name || !email || !adminName || !password || password.length < 12 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
  console.error('Cần TENANT_NAME, ADMIN_EMAIL, ADMIN_NAME và ADMIN_PASSWORD (ít nhất 12 ký tự).');
  process.exit(1);
}
const db = openDatabase();
try { console.log('Đã tạo tiệm:', createTenant(db, { name, email, password, adminName })); }
finally { db.close(); }
