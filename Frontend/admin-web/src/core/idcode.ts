/**
 * idcode.ts: SHORT CODES INSTEAD OF IDS IN THE ADDRESS BAR.
 * encodeId(10) -> "q4n8x7ab" and decodeId("q4n8x7ab") -> 10. The same id always gives the same code, so links
 * and bookmarks keep working. A 2-character check at the end rejects typed or altered codes (decodeId -> null).
 * The scrambling keys live in config/appConfig.ts (ID_CODE_KEYS).
 * This is obfuscation for the URL only. The server still checks permission on every request.
 */
import { ID_CODE_KEYS as K } from '../config/appConfig';

// modular inverse of the (odd) multiplier, computed once
function inverse(m: number): number {
  let x = m;
  for (let i = 0; i < 5; i++) x = Math.imul(x, 2 - Math.imul(m, x)) >>> 0;
  return x >>> 0;
}
const MUL_INV = inverse(K.mul >>> 0);
const ALPHABET = '0123456789abcdefghijklmnopqrstuvwxyz';

const check = (n: number) => {
  const v = (Math.imul(n >>> 0, 0x45d9f3b) >>> 7) % 1296;
  return ALPHABET[Math.floor(v / 36)] + ALPHABET[v % 36];
};
const toBase36 = (n: number) => n.toString(36).padStart(7, '0');

export function encodeId(id: number): string {
  let x = (id ^ K.xor) >>> 0;
  x = Math.imul(x, K.mul) >>> 0;
  x = (x ^ K.mask) >>> 0;
  return toBase36(x) + check(x);
}

/** Returns the id, or null when the code is not valid. */
export function decodeId(code: string | undefined): number | null {
  if (!code || !/^[0-9a-z]{9}$/.test(code)) return null;
  const body = code.slice(0, 7);
  const x = parseInt(body, 36) >>> 0;
  if (toBase36(x) !== body || check(x) !== code.slice(7)) return null;
  let n = (x ^ K.mask) >>> 0;
  n = Math.imul(n, MUL_INV) >>> 0;
  const id = (n ^ K.xor) >>> 0;
  return id > 0 && id < 2_000_000_000 ? id : null;
}
