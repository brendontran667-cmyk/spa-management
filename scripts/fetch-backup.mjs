import { writeFileSync } from 'node:fs';
import { backupKey, openBackup } from '../functions/backup.js';
import { signBackupRequest } from '../functions/backup-auth.js';
import { MAX_BACKUP_BYTES } from '../functions/backup-endpoint.js';

export function backupUrl(value) {
  const url = new URL(value);
  if (url.protocol !== 'https:' || !/^spaflowbackup-[a-z0-9-]+\.a\.run\.app$/.test(url.hostname) ||
      url.port || url.username || url.password || url.pathname !== '/' || url.search || url.hash)
    throw Error('Unexpected backup service URL');
  return url;
}

async function main() {
  const [service, file] = process.argv.slice(2);
  const url = backupUrl(service);
  const key = backupKey(process.env.SPAFLOW_BACKUP_KEY);
  const token = process.env.SPAFLOW_BACKUP_ID_TOKEN;
  if (!token || !file) throw Error('Missing backup token or destination');
  const response = await fetch(url, {
    method: 'POST', redirect: 'error',
    headers: { authorization: 'Bearer ' + token, ...signBackupRequest(key) },
    signal: AbortSignal.timeout(550_000)
  });
  if (!response.ok || !response.headers.get('content-type')?.startsWith('application/octet-stream'))
    throw Error('Backup service rejected request (HTTP ' + response.status + ')');
  const chunks = [];
  let size = 0;
  for await (const chunk of response.body) {
    size += chunk.length;
    if (size > MAX_BACKUP_BYTES) throw Error('Backup exceeds size limit');
    chunks.push(Buffer.from(chunk));
  }
  const bytes = Buffer.concat(chunks);
  const archive = openBackup(bytes, key);
  if (archive.format !== 1 || !Array.isArray(archive.rows)) throw Error('Invalid backup');
  writeFileSync(file, bytes, { mode: 0o600, flag: 'wx' });
  console.log(JSON.stringify({ action: 'download', documents: archive.rows.length }));
}

if (process.argv[1] && import.meta.url === new URL('file://' + process.argv[1]).href) {
  main().catch(() => { console.error('SpaFlow backup download or verification failed.'); process.exitCode = 1; });
}
