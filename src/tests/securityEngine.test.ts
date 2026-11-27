/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * Taksin Rayong College of Technology and Vocational Education, Rayong PAO
 * Unit Tests: WAF Pattern Matching, AES-256-GCM Encryption & Geo-IP Resolver
 */

import { describe, it } from 'node:test';
import assert from 'node:assert';
import {
  detectSqlInjection,
  detectXss,
  inspectPayload,
  encryptSensitiveField,
  decryptSensitiveField,
  checkRateLimit,
  resolveGeoIp
} from '../services/securityEngine.ts';

describe('Cybersecurity & Threat Detection Unit Tests', () => {
  it('should detect SQL Injection attack patterns', () => {
    assert.strictEqual(detectSqlInjection("' OR '1'='1"), true);
    assert.strictEqual(detectSqlInjection("admin' UNION SELECT * FROM users--"), true);
    assert.strictEqual(detectSqlInjection("DROP TABLE students;--"), true);
    assert.strictEqual(detectSqlInjection("1; SLEEP(5)--"), true);

    // Benign inputs should pass
    assert.strictEqual(detectSqlInjection("นายสมชาย ใจดี"), false);
    assert.strictEqual(detectSqlInjection("แผนกวิชาช่างยนต์ วิทยาลัยตากสิน"), false);
    assert.strictEqual(detectSqlInjection("6720101001"), false);
  });

  it('should detect Cross-Site Scripting (XSS) attack patterns', () => {
    assert.strictEqual(detectXss("<script>alert('XSS')</script>"), true);
    assert.strictEqual(detectXss("<img src=x onerror=alert(document.cookie)>"), true);
    assert.strictEqual(detectXss("javascript:alert(1)"), true);

    // Benign inputs should pass
    assert.strictEqual(detectXss("รายงานผลการศึกษาประจำปี 2569"), false);
    assert.strictEqual(detectXss("https://taksinrayong.ac.th"), false);
  });

  it('should inspect complex nested payloads for attacks', () => {
    const maliciousPayload = {
      user: {
        name: 'Normal Name',
        comment: "<script>evilScript()</script>",
        nested: {
          query: "SELECT * FROM users WHERE id = 1 OR '1'='1'"
        }
      }
    };
    const result = inspectPayload(maliciousPayload);
    assert.strictEqual(result.hasXss, true, 'Should detect nested XSS');
    assert.strictEqual(result.hasSqli, true, 'Should detect nested SQLi');

    const benignPayload = {
      title: 'โครงการอบรมวิชาชีพ',
      amount: 15000,
      notes: 'สำหรับนักศึกษา ปวช. และ ปวส.'
    };
    const benignResult = inspectPayload(benignPayload);
    assert.strictEqual(benignResult.hasXss, false);
    assert.strictEqual(benignResult.hasSqli, false);
  });

  it('should encrypt and decrypt sensitive fields using AES-256-GCM', () => {
    const sensitiveData = '1-2199-00123-45-6';
    const encrypted = encryptSensitiveField(sensitiveData);

    assert.ok(encrypted.startsWith('AES256:'), 'Encrypted text should start with AES256: prefix');
    assert.notStrictEqual(encrypted, sensitiveData, 'Encrypted output must not equal plaintext');

    const decrypted = decryptSensitiveField(encrypted);
    assert.strictEqual(decrypted, sensitiveData, 'Decrypted output must match original plaintext');
  });

  it('should enforce sliding window rate limiting', () => {
    const testIp = '192.0.2.100';
    // Allow up to 3 requests per minute for this test
    const limit = 3;
    assert.strictEqual(checkRateLimit(testIp, limit), true, 'Request 1 should pass');
    assert.strictEqual(checkRateLimit(testIp, limit), true, 'Request 2 should pass');
    assert.strictEqual(checkRateLimit(testIp, limit), true, 'Request 3 should pass');
    assert.strictEqual(checkRateLimit(testIp, limit), false, 'Request 4 should be rate-limited');
  });

  it('should resolve local LAN and localhost to Thailand whitelist', () => {
    const local = resolveGeoIp('127.0.0.1');
    assert.strictEqual(local.country_code, 'TH');
    assert.strictEqual(local.is_whitelisted, true);
    assert.strictEqual(local.is_blacklisted, false);

    const lan = resolveGeoIp('192.168.1.50');
    assert.strictEqual(lan.country_code, 'TH');
    assert.strictEqual(lan.is_whitelisted, true);
  });
});
