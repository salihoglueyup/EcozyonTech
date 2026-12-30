// Time-based one-time codes (RFC 6238: SHA-1, 6 digits, 30 s), the kind every
// authenticator app produces.
import { createHmac, timingSafeEqual } from 'node:crypto';
import { isConfigured, raise } from '../db/admin-state.db.js';

const STEP_MS = 30_000;
const DIGITS = 6;
const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

/** Base32 key → bytes, or null when it is not a key of at least 128 bits. */
export function decodeSecret(secret) {
  const clean = String(secret || '').replace(/[\s=]/g, '').toUpperCase();
  if (!/^[A-Z2-7]{26,}$/.test(clean)) return null;
  const bytes = [];
  let bits = 0;
  let value = 0;
  for (const char of clean) {
    value = ((value << 5) | ALPHABET.indexOf(char)) & 0xfff;
    bits += 5;
    if (bits >= 8) {
      bits -= 8;
      bytes.push((value >> bits) & 0xff);
    }
  }
  return Buffer.from(bytes);
}

function codeFor(key, counter) {
  const message = Buffer.alloc(8);
  message.writeBigUInt64BE(BigInt(counter));
  const mac = createHmac('sha1', key).update(message).digest();
  const number = mac.readUInt32BE(mac[mac.length - 1] & 0x0f) & 0x7fffffff;
  return String(number % 10 ** DIGITS).padStart(DIGITS, '0');
}

export const totpAt = (secret, ms) => codeFor(decodeSecret(secret), Math.floor(ms / STEP_MS));

let lastUsed = 0; // without a database, per instance
export const _resetTotp = () => {
  lastUsed = 0;
};

// A code works once: only a later time step than the last one used is accepted.
async function claim(counter, env) {
  const fresh = counter > lastUsed;
  if (fresh) lastUsed = counter;
  if (!isConfigured(env)) return fresh;
  try {
    return await raise('totp_counter', counter, env);
  } catch (err) {
    console.error('[login] code store failed', err);
    return fresh;
  }
}

/** True when `code` is current for ADMIN_TOTP_SECRET (±30 s) and unused. */
export async function redeemCode(code, env = process.env, now = Date.now()) {
  const key = decodeSecret(env.ADMIN_TOTP_SECRET);
  if (!key || typeof code !== 'string' || !/^\d{6}$/.test(code)) return false;
  const current = Math.floor(now / STEP_MS);
  for (const counter of [current - 1, current, current + 1]) {
    if (timingSafeEqual(Buffer.from(codeFor(key, counter)), Buffer.from(code))) {
      return claim(counter, env);
    }
  }
  return false;
}
