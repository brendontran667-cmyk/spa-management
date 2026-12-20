import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

const WINDOW_MS = 60_000;
const purpose = 'spaflow-backup-request-v1';

function signature(key, time, nonce) {
  const requestKey = createHmac('sha256', key).update(purpose).digest();
  return createHmac('sha256', requestKey)
    .update(purpose + '\n' + time + '\n' + nonce).digest('hex');
}

export function signBackupRequest(key, now = Date.now()) {
  const time = String(now);
  const nonce = randomBytes(16).toString('hex');
  return {
    'x-spaflow-time': time,
    'x-spaflow-nonce': nonce,
    'x-spaflow-signature': signature(key, time, nonce)
  };
}

export function verifyBackupRequest(key, getHeader, now = Date.now()) {
  const time = getHeader('x-spaflow-time');
  const nonce = getHeader('x-spaflow-nonce');
  const supplied = getHeader('x-spaflow-signature');
  if (typeof time !== 'string' || !/^\d{13}$/.test(time) ||
      typeof nonce !== 'string' || !/^[0-9a-f]{32}$/.test(nonce) ||
      typeof supplied !== 'string' || !/^[0-9a-f]{64}$/.test(supplied) ||
      Math.abs(now - Number(time)) > WINDOW_MS) return false;
  return timingSafeEqual(Buffer.from(supplied, 'hex'), Buffer.from(signature(key, time, nonce), 'hex'));
}
