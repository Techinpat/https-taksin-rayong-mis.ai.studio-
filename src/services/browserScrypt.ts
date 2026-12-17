/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Pure Browser RFC 7914 Scrypt Password Verifier & Hasher (N=16384, r=8, p=1, dkLen=64)
 * Matches Node.js crypto.scryptSync(password, salt, 64) used in `scrypt$salt$hash`.
 */

function rotl32(v: number, c: number): number {
  return (v << c) | (v >>> (32 - c));
}

function salsa20_8(B: Uint32Array, offset: number): void {
  const x = new Uint32Array(16);
  for (let i = 0; i < 16; i++) x[i] = B[offset + i];

  for (let i = 8; i > 0; i -= 2) {
    x[4] ^= rotl32((x[0] + x[12]) | 0, 7);
    x[8] ^= rotl32((x[4] + x[0]) | 0, 9);
    x[12] ^= rotl32((x[8] + x[4]) | 0, 13);
    x[0] ^= rotl32((x[12] + x[8]) | 0, 18);

    x[9] ^= rotl32((x[5] + x[1]) | 0, 7);
    x[13] ^= rotl32((x[9] + x[5]) | 0, 9);
    x[1] ^= rotl32((x[13] + x[9]) | 0, 13);
    x[5] ^= rotl32((x[1] + x[13]) | 0, 18);

    x[14] ^= rotl32((x[10] + x[6]) | 0, 7);
    x[2] ^= rotl32((x[14] + x[10]) | 0, 9);
    x[6] ^= rotl32((x[2] + x[14]) | 0, 13);
    x[10] ^= rotl32((x[6] + x[2]) | 0, 18);

    x[3] ^= rotl32((x[15] + x[11]) | 0, 7);
    x[7] ^= rotl32((x[3] + x[15]) | 0, 9);
    x[11] ^= rotl32((x[7] + x[3]) | 0, 13);
    x[15] ^= rotl32((x[11] + x[7]) | 0, 18);

    x[1] ^= rotl32((x[0] + x[3]) | 0, 7);
    x[2] ^= rotl32((x[1] + x[0]) | 0, 9);
    x[3] ^= rotl32((x[2] + x[1]) | 0, 13);
    x[0] ^= rotl32((x[3] + x[2]) | 0, 18);

    x[6] ^= rotl32((x[5] + x[4]) | 0, 7);
    x[7] ^= rotl32((x[6] + x[5]) | 0, 9);
    x[4] ^= rotl32((x[7] + x[6]) | 0, 13);
    x[5] ^= rotl32((x[4] + x[7]) | 0, 18);

    x[11] ^= rotl32((x[10] + x[9]) | 0, 7);
    x[8] ^= rotl32((x[11] + x[10]) | 0, 9);
    x[9] ^= rotl32((x[8] + x[11]) | 0, 13);
    x[10] ^= rotl32((x[9] + x[8]) | 0, 18);

    x[12] ^= rotl32((x[15] + x[14]) | 0, 7);
    x[13] ^= rotl32((x[12] + x[15]) | 0, 9);
    x[14] ^= rotl32((x[13] + x[12]) | 0, 13);
    x[15] ^= rotl32((x[14] + x[13]) | 0, 18);
  }

  for (let i = 0; i < 16; i++) {
    B[offset + i] = (B[offset + i] + x[i]) | 0;
  }
}

function blockMix(B: Uint32Array, Y: Uint32Array, r: number): void {
  const X = new Uint32Array(16);
  const lastOffset = (2 * r - 1) * 16;
  for (let i = 0; i < 16; i++) X[i] = B[lastOffset + i];

  for (let i = 0; i < 2 * r; i++) {
    const bOff = i * 16;
    for (let k = 0; k < 16; k++) X[k] ^= B[bOff + k];
    salsa20_8(X, 0);
    const yOff = i % 2 === 0 ? (i >>> 1) * 16 : (r + (i >>> 1)) * 16;
    Y.set(X, yOff);
  }

  B.set(Y);
}

async function pbkdf2HmacSha256(
  passwordBytes: Uint8Array,
  saltBytes: Uint8Array,
  lengthBytes: number
): Promise<Uint8Array> {
  const subtle = window.crypto?.subtle;
  if (!subtle) {
    throw new Error('WebCrypto API unavailable in this browser context');
  }
  const pwBuf = new Uint8Array(passwordBytes).buffer;
  const saltBuf = new Uint8Array(saltBytes).buffer;
  const key = await subtle.importKey('raw', pwBuf, 'PBKDF2', false, ['deriveBits']);
  const bits = await subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: saltBuf,
      iterations: 1,
      hash: 'SHA-256'
    },
    key,
    lengthBytes * 8
  );
  return new Uint8Array(bits);
}

async function scryptDeriveHex(plainPassword: string, saltStr: string): Promise<string> {
  const N = 16384;
  const r = 8;
  const dkLen = 64;
  const blockWords = 32 * r; // 256 uint32 words = 1024 bytes

  const encoder = new TextEncoder();
  const pwBytes = encoder.encode(plainPassword);
  const saltBytes = encoder.encode(saltStr);

  const B = await pbkdf2HmacSha256(pwBytes, saltBytes, blockWords * 4);
  const X = new Uint32Array(B.buffer, B.byteOffset, blockWords);
  const Y = new Uint32Array(blockWords);
  const V = new Uint32Array(N * blockWords);

  for (let i = 0; i < N; i++) {
    V.set(X, i * blockWords);
    blockMix(X, Y, r);
  }

  const jMask = N - 1;
  const lastBlockWordOffset = (2 * r - 1) * 16;
  for (let i = 0; i < N; i++) {
    const j = X[lastBlockWordOffset] & jMask;
    const vOff = j * blockWords;
    for (let k = 0; k < blockWords; k++) {
      X[k] ^= V[vOff + k];
    }
    blockMix(X, Y, r);
  }

  const dk = await pbkdf2HmacSha256(pwBytes, B, dkLen);
  return Array.from(dk)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function verifyScryptPassword(
  plainPassword: string,
  storedHash: string | null | undefined
): Promise<boolean> {
  if (!plainPassword || !storedHash) return false;
  if (!storedHash.startsWith('scrypt$')) return false;
  const parts = storedHash.split('$');
  if (parts.length !== 3) return false;
  const [, salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  try {
    const derivedHex = await scryptDeriveHex(plainPassword, salt);
    if (derivedHex.length !== expectedHex.length) return false;
    let diff = 0;
    for (let i = 0; i < derivedHex.length; i++) {
      diff |= derivedHex.charCodeAt(i) ^ expectedHex.charCodeAt(i);
    }
    return diff === 0;
  } catch {
    return false;
  }
}

export async function hashScryptPassword(plainPassword: string): Promise<string> {
  const bytes = new Uint8Array(16);
  window.crypto.getRandomValues(bytes);
  const salt = Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  const derivedHex = await scryptDeriveHex(plainPassword, salt);
  return `scrypt$${salt}$${derivedHex}`;
}
