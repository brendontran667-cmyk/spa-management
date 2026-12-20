import { verifyBackupRequest } from './backup-auth.js';

export const MAX_BACKUP_BYTES = 24 * 1024 * 1024;

// Cloud Run IAM authenticates the caller before this handler. The signed request
// also protects the export if invocation permissions are ever misconfigured.
export function createBackupHandler({ collect, encrypt, getKey, now = Date.now, report = () => {} }) {
  return async (req, res) => {
    res.set('Cache-Control', 'no-store');
    if (req.method !== 'POST') return res.status(405).end();
    let key;
    try { key = getKey(); } catch { return res.status(503).end(); }
    if (!verifyBackupRequest(key, name => req.get(name), now())) return res.status(403).end();
    try {
      const archive = await collect();
      const bytes = encrypt(archive, key);
      if (!Buffer.isBuffer(bytes) || bytes.length > MAX_BACKUP_BYTES) {
        report('spaflow_backup_too_large');
        return res.status(413).end();
      }
      res.set('Content-Type', 'application/octet-stream');
      return res.status(200).end(bytes);
    } catch {
      report('spaflow_backup_failed');
      return res.status(503).end();
    }
  };
}
