import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { randomBytes, scryptSync, timingSafeEqual, randomUUID } from 'node:crypto';

export const id = () => randomUUID();
export function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  return salt + ':' + scryptSync(password, salt, 64).toString('hex');
}
export function verifyPassword(password, stored) {
  try {
    const [salt, hash] = stored.split(':');
    return timingSafeEqual(Buffer.from(hash, 'hex'), scryptSync(password, salt, 64));
  } catch { return false; }
}
export function openDatabase(path = process.env.DATABASE_PATH || './data/spa.sqlite') {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec(`
    PRAGMA foreign_keys=ON;
    PRAGMA journal_mode=WAL;
    CREATE TABLE IF NOT EXISTS tenants(id TEXT PRIMARY KEY, name TEXT NOT NULL, created_at TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL REFERENCES tenants(id), email TEXT UNIQUE NOT NULL, password_hash TEXT NOT NULL, name TEXT NOT NULL, role TEXT NOT NULL CHECK(role IN ('admin','staff')));
    CREATE TABLE IF NOT EXISTS sessions(token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS records(id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL REFERENCES tenants(id), kind TEXT NOT NULL, data TEXT NOT NULL, created_at TEXT NOT NULL);
    CREATE INDEX IF NOT EXISTS records_tenant_kind ON records(tenant_id,kind);
    CREATE TABLE IF NOT EXISTS tenant_security(tenant_id TEXT PRIMARY KEY REFERENCES tenants(id), hash TEXT NOT NULL, version INTEGER NOT NULL, attempts INTEGER NOT NULL DEFAULT 0, locked_until INTEGER NOT NULL DEFAULT 0);
    CREATE TABLE IF NOT EXISTS unlocks(token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id), tenant_id TEXT NOT NULL REFERENCES tenants(id), section TEXT NOT NULL, version INTEGER NOT NULL, expires INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS tenant_network(tenant_id TEXT PRIMARY KEY REFERENCES tenants(id), ip_hash TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS tenant_options(tenant_id TEXT PRIMARY KEY REFERENCES tenants(id), online_enabled INTEGER NOT NULL DEFAULT 0);
    CREATE TABLE IF NOT EXISTS tenant_branding(tenant_id TEXT PRIMARY KEY REFERENCES tenants(id), logo TEXT NOT NULL, version TEXT NOT NULL);
  `);
  db.exec('CREATE TABLE IF NOT EXISTS tenant_revisions(tenant_id TEXT PRIMARY KEY, revision INTEGER NOT NULL DEFAULT 0)');
  for(const [table,column] of [['records','tenant_id'],['tenant_network','tenant_id'],['tenant_options','tenant_id'],['tenant_security','tenant_id'],['users','tenant_id']]){
    for(const operation of ['INSERT','UPDATE','DELETE']){
      const row=operation==='DELETE'?'OLD':'NEW';
      db.exec(`CREATE TRIGGER IF NOT EXISTS sync_${table}_${operation} AFTER ${operation} ON ${table}
       BEGIN INSERT INTO tenant_revisions(tenant_id,revision) VALUES(${row}.${column},1)
       ON CONFLICT(tenant_id) DO UPDATE SET revision=revision+1; END`);
    }
  }
  return db;
}
export function createTenant(db, { name, email, password, adminName }) {
  const tenant = id(), user = id(), now = new Date().toISOString();
  db.exec('BEGIN');
  try {
    db.prepare('INSERT INTO tenants VALUES(?,?,?)').run(tenant, name, now);
    db.prepare('INSERT INTO users VALUES(?,?,?,?,?,?)').run(user, tenant, email.toLowerCase(), hashPassword(password), adminName, 'admin');
    db.exec('COMMIT');
    return tenant;
  } catch (e) { db.exec('ROLLBACK'); throw e; }
}
export function insertRecord(db, tenant, kind, data) {
  const key = id(), now = new Date().toISOString();
  db.prepare('INSERT INTO records VALUES(?,?,?,?,?)').run(key, tenant, kind, JSON.stringify(data), now);
  return { id: key, ...data };
}
export function localDate(offset = 0) {
  const d = new Date(Date.now() + offset * 86400000);
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh', year:'numeric', month:'2-digit', day:'2-digit' }).format(d);
}
export function seedDemo(db) {
  if (db.prepare('SELECT id FROM users WHERE id=?').get('demo-workspace-admin')) return;
  const tenant = id();
  db.prepare('INSERT INTO tenants VALUES(?,?,?)').run(tenant, 'Lotus Spa', new Date().toISOString());
  db.prepare('INSERT INTO users VALUES(?,?,?,?,?,?)').run('demo-workspace-admin', tenant, '', hashPassword(randomBytes(48).toString('hex')), 'Nguyễn Minh Anh', 'admin');
  const add = (kind, data) => insertRecord(db, tenant, kind, data);
  const services = [
    ['Massage Thụy Điển',60,450000,'Massage'], ['Chăm sóc da cơ bản',45,350000,'Chăm sóc da'],
    ['Gội đầu dưỡng sinh',40,180000,'Dưỡng sinh'], ['Massage đá nóng',90,650000,'Massage'],
    ['Chăm sóc da chuyên sâu',75,750000,'Chăm sóc da']
  ].map(([name,duration,price,category]) => add('services',{name,duration,price,category}));
  const staff = ['Ngọc Mai','Thu Hương','Thanh Trúc','Hà My'].map((name,i) => add('staff',{name,phone:'',specialty:['Massage','Chăm sóc da','Dưỡng sinh','Massage'][i],status:'Đang làm việc'}));
  const customers = ['Trần Thảo Vy','Lê Hoàng Nam','Phạm Ngọc Lan','Võ Minh Châu','Nguyễn Hải Yến','Đặng Khánh Linh','Bùi Thu Trang','Hoàng Anh Tuấn','Nguyễn Ngọc Hân','Trần Quỳnh Mai','Lê Phương Thảo','Phạm Gia Hân'].map((name,i) => add('customers',{name,phone:'090'+String(1234500+i),notes:''}));
  const slots = [['08:00',0,0,'Hoàn thành'],['09:00',1,1,'Hoàn thành'],['10:00',2,2,'Đã xác nhận'],['11:00',3,0,'Đã xác nhận'],['13:30',4,3,'Chờ xác nhận'],['14:30',0,1,'Đã xác nhận'],['15:30',1,2,'Chờ xác nhận'],['16:30',2,3,'Đã xác nhận']];
  slots.forEach(([time,s,t,status],i) => add('bookings',{customerId:customers[i].id,serviceId:services[s].id,staffId:staff[t].id,date:localDate(),time,status,price:services[s].price,notes:''}));
  for (let day=-6;day<0;day++) for(let i=0;i<5+(day+6)%3;i++) {
    const s=services[(i+day+10)%5];
    add('bookings',{customerId:customers[i].id,serviceId:s.id,staffId:staff[i%4].id,date:localDate(day),time:String(9+i).padStart(2,'0')+':00',status:'Hoàn thành',price:s.price,notes:''});
  }
  add('bookings',{customerId:customers[3].id,serviceId:services[1].id,staffId:staff[1].id,date:localDate(1),time:'09:30',status:'Đã xác nhận',price:350000,notes:''});
}
