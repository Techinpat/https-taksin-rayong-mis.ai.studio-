/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * Taksin Rayong College of Technology and Vocational Education, Rayong PAO
 * Cryptographic Password Hashing (scrypt) & Stateless HMAC-SHA256 JWT Auth
 */

import crypto from 'crypto';
import type { Request } from 'express';
import { getEnvString } from './envHelper.ts';

function resolveJwtSecret(): string {
  const envSecret = getEnvString('JWT_SECRET');
  if (envSecret) {
    return envSecret;
  }

  // If JWT_SECRET is unset in Cloud Run / preview, derive deterministically from another configured server-side secret env var (never hardcoded or written to disk)
  const fallbackParentSecret =
    getEnvString('ENCRYPTION_MASTER_KEY') ||
    getEnvString('SUPABASE_SERVICE_ROLE_KEY') ||
    getEnvString('SESSION_SECRET') ||
    getEnvString('DATABASE_URL');

  if (fallbackParentSecret) {
    if (getEnvString('NODE_ENV') === 'production' && !getEnvString('DATABASE_URL')) {
      console.warn(
        '[SECURITY WARNING] JWT_SECRET is not explicitly set in production; deriving signing key from configured server secret env.'
      );
    }
    return crypto
      .createHmac('sha256', fallbackParentSecret)
      .update('trct-mis-jwt-signing-v1')
      .digest('hex');
  }

  if (getEnvString('NODE_ENV') === 'production') {
    console.warn(
      '[SECURITY WARNING] JWT_SECRET is not configured in production; generating ephemeral CSPRNG signing key for this instance.'
    );
  }
  // Ephemeral random secret (never hardcoded)
  return crypto.randomBytes(32).toString('hex');
}

const JWT_SECRET = resolveJwtSecret();

export const AUTH_COOKIE_NAME = 'trct_auth_token';

export interface AuthJwtPayload {
  userId: string;
  email: string;
  username: string;
  roleCode: string;
  departmentId: string | null;
  studentCode?: string | null;
  loginMode?: 'STAFF' | 'STUDENT' | 'PARENT' | 'SANDBOX_DEMO';
  iat: number;
  exp: number;
}

export function hashPassword(plainPassword: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(plainPassword, salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

export function hashPasswordAsync(plainPassword: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const salt = crypto.randomBytes(16).toString('hex');
    crypto.scrypt(plainPassword, salt, 64, (err, derived) => {
      if (err) return reject(err);
      resolve(`scrypt$${salt}$${derived.toString('hex')}`);
    });
  });
}

export function verifyPassword(plainPassword: string, storedHash: string | null | undefined): boolean {
  if (!plainPassword || !storedHash) return false;
  if (!storedHash.startsWith('scrypt$')) return false;
  const parts = storedHash.split('$');
  if (parts.length !== 3) return false;
  const [, salt, expectedHex] = parts;
  try {
    const derived = crypto.scryptSync(plainPassword, salt, 64);
    const expectedBuf = Buffer.from(expectedHex, 'hex');
    if (derived.length !== expectedBuf.length) return false;
    return crypto.timingSafeEqual(derived, expectedBuf);
  } catch {
    return false;
  }
}

function base64UrlEncode(input: string | Buffer): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function base64UrlDecode(input: string): string {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((input.length + 3) % 4);
  return Buffer.from(padded, 'base64').toString('utf8');
}

export function signJwt(
  payload: Omit<AuthJwtPayload, 'iat' | 'exp'>,
  expiresInSeconds = 24 * 60 * 60
): string {
  const now = Math.floor(Date.now() / 1000);
  const fullPayload: AuthJwtPayload = {
    ...payload,
    iat: now,
    exp: now + expiresInSeconds
  };
  const headerB64 = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payloadB64 = base64UrlEncode(JSON.stringify(fullPayload));
  const data = `${headerB64}.${payloadB64}`;
  const sig = crypto.createHmac('sha256', JWT_SECRET).update(data).digest();
  return `${data}.${base64UrlEncode(sig)}`;
}

export function verifyJwt(token: string): AuthJwtPayload | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [headerB64, payloadB64, sigB64] = parts;
  const data = `${headerB64}.${payloadB64}`;
  try {
    const expectedSig = base64UrlEncode(crypto.createHmac('sha256', JWT_SECRET).update(data).digest());
    const a = Buffer.from(sigB64);
    const b = Buffer.from(expectedSig);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    const decoded = JSON.parse(base64UrlDecode(payloadB64)) as AuthJwtPayload;
    if (!decoded.exp || decoded.exp < Math.floor(Date.now() / 1000)) return null;
    return decoded;
  } catch {
    return null;
  }
}

export function parseCookies(cookieHeader?: string): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  cookieHeader.split(';').forEach((part) => {
    const eqIdx = part.indexOf('=');
    if (eqIdx > 0) {
      const key = part.slice(0, eqIdx).trim();
      const val = part.slice(eqIdx + 1).trim();
      try {
        result[key] = decodeURIComponent(val);
      } catch {
        result[key] = val;
      }
    }
  });
  return result;
}

export function extractTokenFromRequest(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const bearer = authHeader.slice(7).trim();
    if (bearer && bearer !== 'null' && bearer !== 'undefined') {
      return bearer;
    }
  }
  const cookies = parseCookies(req.headers.cookie);
  const cookieToken = cookies[AUTH_COOKIE_NAME];
  if (cookieToken && cookieToken !== 'null' && cookieToken !== 'undefined') {
    return cookieToken;
  }
  return null;
}
