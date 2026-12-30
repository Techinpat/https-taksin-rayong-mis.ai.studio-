import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { calculateSupervisionScore } from '../services/supervisionScoring.ts';
import { isSupervisionDriveConfigured, uploadSupervisionPdf } from '../services/supervisionDriveService.ts';

const criteria = Array.from({ length: 7 }, (_, index) => ({
  id: `criterion-${index + 1}`,
  score_min: 0,
  score_max: 3
}));

describe('Smart Supervision scoring and storage', () => {
  it('calculates total and percentage from seven configured criteria', () => {
    const result = calculateSupervisionScore(
      criteria,
      criteria.map((criterion) => ({ criterionId: criterion.id, hasEvidence: true, score: 3 }))
    );
    assert.deepEqual(result, { totalScore: 21, maxScore: 21, percentage: 100 });
  });

  it('requires all seven scores and bounds scores to each criterion', () => {
    const complete = criteria.map((criterion) => ({
      criterionId: criterion.id,
      hasEvidence: true,
      score: 3
    }));
    assert.throws(() => calculateSupervisionScore(criteria, complete.slice(1)), /ครบทั้ง 7 ด้าน/);
    assert.throws(
      () => calculateSupervisionScore(criteria, complete.map((item, index) => index ? item : { ...item, score: 4 })),
      /คะแนนต้องอยู่ในช่วง/
    );
  });

  it('treats missing evidence as zero without changing the configured maximum', () => {
    const scores = criteria.map((criterion, index) => ({
      criterionId: criterion.id,
      hasEvidence: index !== 0,
      score: index === 0 ? 0 : 3
    }));
    assert.deepEqual(calculateSupervisionScore(criteria, scores), {
      totalScore: 18,
      maxScore: 21,
      percentage: 85.71
    });
  });

  it('fails clearly when Shared Drive credentials are not configured', async () => {
    const keys = [
      'GOOGLE_SERVICE_ACCOUNT_EMAIL',
      'GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY',
      'GOOGLE_DRIVE_SUPERVISION_FOLDER_ID'
    ];
    const previous = new Map(keys.map((key) => [key, process.env[key]]));
    try {
      for (const key of keys) delete process.env[key];
      assert.equal(isSupervisionDriveConfigured(), false);
      await assert.rejects(
        uploadSupervisionPdf('report.pdf', Buffer.from('%PDF-1.7\n%%EOF')),
        /GOOGLE_SERVICE_ACCOUNT_EMAIL.*GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY.*GOOGLE_DRIVE_SUPERVISION_FOLDER_ID/
      );
    } finally {
      for (const [key, value] of previous) {
        if (value === undefined) delete process.env[key];
        else process.env[key] = value;
      }
    }
  });

  it('declares database-enforced overlap exclusion for pending and approved bookings', () => {
    const migration = fs.readFileSync(
      new URL('../../supabase/migrations/20261230_smart_supervision.sql', import.meta.url),
      'utf8'
    );
    assert.match(migration, /EXCLUDE USING gist/);
    assert.match(migration, /WHERE \(status IN \('PENDING', 'APPROVED'\)\)/);
    assert.match(migration, /teacher_time_no_overlap/);
    assert.match(migration, /evaluator_time_no_overlap/);
    assert.match(migration, /ENABLE ROW LEVEL SECURITY/);
    assert.match(migration, /FROM anon/);
    assert.match(migration, /FROM authenticated/);
  });
});
