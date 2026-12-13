import { gcm } from '@noble/ciphers/aes.js';
import { pbkdf2Async } from '@noble/hashes/pbkdf2.js';
import { sha256 } from '@noble/hashes/sha2.js';

/**
 * Locks a backup file with a password: AES-256-GCM, with the key made from the password by
 * PBKDF2-SHA256. Without the password the file cannot be read or changed unnoticed. There is no
 * way to open it if the password is lost.
 */
export const LOCKED_FORMAT = 'wellth-locked-backup';
const ITERATIONS = 60000;

export type LockedBackup = { format: typeof LOCKED_FORMAT; v: 1; kdf: 'pbkdf2-sha256'; iter: number; salt: string; nonce: string; data: string };

/** Text to UTF-8 bytes without TextEncoder. */
export function utf8ToBytes(text: string): Uint8Array {
  const out: number[] = [];
  for (const ch of text) {
    const cp = ch.codePointAt(0)!;
    if (cp < 0x80) out.push(cp);
    else if (cp < 0x800) out.push(0xc0 | (cp >> 6), 0x80 | (cp & 0x3f));
    else if (cp < 0x10000) out.push(0xe0 | (cp >> 12), 0x80 | ((cp >> 6) & 0x3f), 0x80 | (cp & 0x3f));
    else out.push(0xf0 | (cp >> 18), 0x80 | ((cp >> 12) & 0x3f), 0x80 | ((cp >> 6) & 0x3f), 0x80 | (cp & 0x3f));
  }
  return new Uint8Array(out);
}

/** UTF-8 bytes to text without TextDecoder, which the phone's JS engine may not have. */
export function bytesToUtf8(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; ) {
    const b = bytes[i];
    let cp: number;
    if (b < 0x80) { cp = b; i += 1; }
    else if (b < 0xe0) { cp = ((b & 0x1f) << 6) | (bytes[i + 1] & 0x3f); i += 2; }
    else if (b < 0xf0) { cp = ((b & 0x0f) << 12) | ((bytes[i + 1] & 0x3f) << 6) | (bytes[i + 2] & 0x3f); i += 3; }
    else { cp = ((b & 0x07) << 18) | ((bytes[i + 1] & 0x3f) << 12) | ((bytes[i + 2] & 0x3f) << 6) | (bytes[i + 3] & 0x3f); i += 4; }
    out += String.fromCodePoint(cp);
  }
  return out;
}

const toB64 = (bytes: Uint8Array) => {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
};
const fromB64 = (b64: string) => Uint8Array.from(atob(b64), c => c.charCodeAt(0));
// The async form yields to the app now and then, so the screen does not freeze while it works.
const keyFor = (password: string, salt: Uint8Array, iter: number) => pbkdf2Async(sha256, utf8ToBytes(password.normalize('NFC')), salt, { c: iter, dkLen: 32, asyncTick: 10 });

/** `random(n)` gives n random bytes (expo-crypto on the phone). */
export async function lockBackup(json: string, password: string, random: (n: number) => Uint8Array): Promise<string> {
  const salt = random(16);
  const nonce = random(12);
  const data = gcm(await keyFor(password, salt, ITERATIONS), nonce).encrypt(utf8ToBytes(json));
  const out: LockedBackup = { format: LOCKED_FORMAT, v: 1, kdf: 'pbkdf2-sha256', iter: ITERATIONS, salt: toB64(salt), nonce: toB64(nonce), data: toB64(data) };
  return JSON.stringify(out);
}

export function isLockedBackup(parsed: unknown): parsed is LockedBackup {
  return !!parsed && typeof parsed === 'object' && (parsed as LockedBackup).format === LOCKED_FORMAT;
}

/** The backup's JSON text. Throws WrongPasswordError when the password does not open it. */
export async function unlockBackup(locked: LockedBackup, password: string): Promise<string> {
  try {
    const key = await keyFor(password, fromB64(locked.salt), Math.min(Math.max(Number(locked.iter) || ITERATIONS, 10000), 1000000));
    return bytesToUtf8(gcm(key, fromB64(locked.nonce)).decrypt(fromB64(locked.data)));
  } catch {
    throw new WrongPasswordError();
  }
}

export class WrongPasswordError extends Error {
  constructor() {
    super('Wrong password');
    this.name = 'WrongPasswordError';
  }
}
