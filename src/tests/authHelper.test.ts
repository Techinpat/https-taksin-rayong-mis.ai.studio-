/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * Taksin Rayong College of Technology and Vocational Education, Rayong PAO
 * Unit Tests: Cryptographic Password Hashing & HMAC-SHA256 JWT Authentication
 */

import { describe, it } from 'node:test';
import assert from 'node:assert';
import {
  hashPassword,
  verifyPassword,
  signJwt,
  verifyJwt,
  parseCookies,
  extractTokenFromRequest,
  assertJwtConfig
} from '../utils/authHelper.ts';

describe('Authentication & Cryptography Unit Tests', () => {
  it('should require an explicit JWT secret at configuration check', () => {
    const previous = process.env.JWT_SECRET;
    delete process.env.JWT_SECRET;
    assert.throws(() => assertJwtConfig(), /JWT_SECRET is required/);

    process.env.JWT_SECRET = 'too-short';
    assert.throws(() => assertJwtConfig(), /at least 32 characters/);

    process.env.JWT_SECRET = 'test-only-explicit-secret-32-characters-minimum';
    assert.doesNotThrow(() => assertJwtConfig());
    if (previous === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = previous;
  });

  it('should hash password and verify correctly using scrypt', () => {
    const rawPassword = 'SecureTaksinPassword2569!';
    const hash = hashPassword(rawPassword);

    assert.ok(hash.startsWith('scrypt$'), 'Hash should use scrypt algorithm prefix');
    assert.strictEqual(verifyPassword(rawPassword, hash), true, 'Password should verify successfully');
    assert.strictEqual(verifyPassword('WrongPassword123', hash), false, 'Wrong password should fail');
    assert.strictEqual(verifyPassword('', hash), false, 'Empty password should fail');
    assert.strictEqual(verifyPassword(rawPassword, ''), false, 'Empty hash should fail');
  });

  it('should sign and verify stateless JWT token', () => {
    const previous = process.env.JWT_SECRET;
    process.env.JWT_SECRET = 'test-only-explicit-secret-32-characters-minimum';
    const payload = {
      userId: 'usr-test-01',
      username: 'teacher_somchai',
      email: 'somchai@trct.ac.th',
      roleCode: 'TEACHER',
      departmentId: 'dept-acad'
    };

    const token = signJwt(payload, 3600);
    assert.ok(typeof token === 'string' && token.split('.').length === 3, 'JWT must have 3 segments');

    const decoded = verifyJwt(token);
    assert.ok(decoded !== null, 'Decoded token should not be null');
    assert.strictEqual(decoded.userId, 'usr-test-01');
    assert.strictEqual(decoded.username, 'teacher_somchai');
    assert.strictEqual(decoded.roleCode, 'TEACHER');
    if (previous === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = previous;
  });

  it('should reject tampered or expired JWT tokens', () => {
    const previous = process.env.JWT_SECRET;
    process.env.JWT_SECRET = 'test-only-explicit-secret-32-characters-minimum';
    const payload = {
      userId: 'usr-test-02',
      username: 'tampered_user',
      email: 'tampered@trct.ac.th',
      roleCode: 'STUDENT',
      departmentId: null
    };

    const token = signJwt(payload, 3600);
    const parts = token.split('.');
    // Tamper with payload
    const tampered = `${parts[0]}.eyJuYW1lIjoidGFtcGVyZWQifQ.${parts[2]}`;
    assert.strictEqual(verifyJwt(tampered), null, 'Tampered JWT should be rejected');

    // Test token with negative expiration (already expired)
    const expiredToken = signJwt(payload, -10);
    assert.strictEqual(verifyJwt(expiredToken), null, 'Expired JWT should be rejected');
    if (previous === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = previous;
  });

  it('should parse HTTP cookies correctly', () => {
    const cookieHeader = 'trct_auth_token=my-secret-jwt-token; theme=dark; fontScale=normal';
    const parsed = parseCookies(cookieHeader);

    assert.strictEqual(parsed['trct_auth_token'], 'my-secret-jwt-token');
    assert.strictEqual(parsed['theme'], 'dark');
    assert.strictEqual(parsed['fontScale'], 'normal');
  });

  it('should extract Bearer token from Authorization header or cookie', () => {
    const reqWithBearer = {
      headers: { authorization: 'Bearer test-bearer-jwt-token' }
    } as any;
    assert.strictEqual(extractTokenFromRequest(reqWithBearer), 'test-bearer-jwt-token');

    const reqWithCookie = {
      headers: { cookie: 'trct_auth_token=test-cookie-jwt-token' }
    } as any;
    assert.strictEqual(extractTokenFromRequest(reqWithCookie), 'test-cookie-jwt-token');
  });
});
