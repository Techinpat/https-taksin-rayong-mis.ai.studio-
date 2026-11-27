/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * Taksin Rayong College of Technology and Vocational Education, Rayong PAO
 * Unit Tests: PDPA Data Masking (Citizen ID, Phone, Health & Behavior Records)
 */

import { describe, it } from 'node:test';
import assert from 'node:assert';
import {
  maskCitizenId,
  maskPhone,
  maskHealthData,
  maskBehaviorData
} from '../services/pdpaService.ts';

describe('PDPA Privacy & Data Masking Unit Tests', () => {
  it('should mask 13-digit Thai national ID while preserving prefix and suffix check digits', () => {
    const rawId = '1219900876451';
    const masked = maskCitizenId(rawId);
    assert.strictEqual(masked, '1-2199-XXXXX-45-1');

    // Test with hyphenated input
    const formattedId = '1-2199-00876-45-1';
    assert.strictEqual(maskCitizenId(formattedId), '1-2199-XXXXX-45-1');

    // Invalid length should return safe placeholder
    assert.strictEqual(maskCitizenId('12345'), 'X-XXXX-XXXXX-XX-X');
  });

  it('should mask 10-digit mobile and 9-digit landline phone numbers', () => {
    // 10-digit mobile
    assert.strictEqual(maskPhone('0894567812'), '089-XXX-7812');
    assert.strictEqual(maskPhone('089-456-7812'), '089-XXX-7812');

    // 9-digit landline
    assert.strictEqual(maskPhone('038123456'), '03-XXX-3456');

    // Invalid length
    assert.strictEqual(maskPhone('123'), 'XXX-XXX-XXXX');
  });

  it('should mask sensitive health data under PDPA Section 26', () => {
    const rawHealth = 'โรคหอบหืดรุนแรง แพ้ยาเพนนิซิลิน';
    const masked = maskHealthData(rawHealth);
    assert.strictEqual(masked, '[ปกปิดข้อมูลสุขภาพอ่อนไหวตาม พ.ร.บ. PDPA ม.26]');
    assert.strictEqual(maskHealthData('-'), '-');
    assert.strictEqual(maskHealthData(''), '-');
  });

  it('should mask disciplinary and behavioral evaluations', () => {
    const rawBehavior = 'เคยได้รับทัณฑ์บน 1 ครั้ง';
    const masked = maskBehaviorData(rawBehavior);
    assert.strictEqual(masked, '[ข้อมูลประเมินพฤติกรรม/วินัย - ปกปิดตามสิทธิ์การเข้าถึง]');
    assert.strictEqual(maskBehaviorData('-'), '-');
  });
});
