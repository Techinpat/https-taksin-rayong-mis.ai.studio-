/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * Taksin Rayong College of Technology and Vocational Education, Rayong PAO
 * MIS & ERP System - Automated Backup & Disaster Recovery Service (Prompt 5)
 */

import crypto from 'crypto';
import type {
  BackupArchive,
  BackupConfig,
  RestoreOperation
} from '../types/schema.ts';
import {
  getEnvBoolean,
  getEnvNumber,
  getEnvString,
  getEnvStringOrDefault,
  isEnvExplicitlyDisabled
} from '../utils/envHelper.ts';

// Helper to compute authentic SHA-256 Checksum
export function calculateSha256(content: string): string {
  return crypto.createHash('sha256').update(content).digest('hex');
}

const rawDriver = getEnvStringOrDefault('STORAGE_DRIVER', 'local').toLowerCase();
const s3EndpointEnv = getEnvString('S3_ENDPOINT');
const s3BucketEnv = getEnvString('S3_BUCKET');
const s3AccessKeyEnv = getEnvString('S3_ACCESS_KEY');
const s3SecretKeyEnv = getEnvString('S3_SECRET_KEY');
const hasValidS3Config = Boolean(s3EndpointEnv && s3BucketEnv && s3AccessKeyEnv && s3SecretKeyEnv);
const offsiteRequested = getEnvBoolean('OFFSITE_BACKUP_ENABLED', false);
const useS3Offsite = rawDriver === 's3' && hasValidS3Config && offsiteRequested;
const isLocalStorage = !useS3Offsite;
const localStorageDir = getEnvStringOrDefault('STORAGE_LOCAL_PATH', './storage');
const scheduleCron = getEnvString('BACKUP_SCHEDULE_CRON');
const autoBackupEnabled = !isEnvExplicitlyDisabled('BACKUP_SCHEDULE_CRON');

// Initial Configuration
export const initialBackupConfig: BackupConfig = {
  auto_backup_enabled: autoBackupEnabled,
  schedule_cron: scheduleCron || '0 2 * * *',
  frequency_label: autoBackupEnabled ? 'ทุกวัน เวลา 02:00 น.' : 'ปิดการสำรองอัตโนมัติ (Skipped via ENV)',
  scheduled_time: '02:00',
  retention_days: getEnvNumber('BACKUP_RETENTION_DAYS', 90, 1, 3650),
  aes_encryption_enabled: true,
  compression_level: 'GZIP_MAX',
  offsite_s3_enabled: useS3Offsite,
  offsite_s3_bucket: useS3Offsite ? s3BucketEnv! : 'local-storage-mode',
  offsite_s3_endpoint: useS3Offsite ? s3EndpointEnv! : `${localStorageDir}/backups`,
  offsite_nas_enabled: offsiteRequested && !isLocalStorage,
  offsite_nas_host: isLocalStorage
    ? `Local Storage (${localStorageDir})`
    : 'nas-datacenter.taksinrayong.ac.th (10.10.20.15)',
  last_backup_at: '2026-11-11T02:00:00.000Z',
  next_scheduled_backup_at: '2026-11-12T02:00:00.000Z',
  rpo_target: 'น้อยกว่า 15 นาที (RPO < 15 min)',
  rto_target: 'น้อยกว่า 10 นาที (RTO < 10 min)',
  storage_usage_formatted: isEnvExplicitlyDisabled('STORAGE_DRIVER')
    ? 'In-Memory Only (Storage Disabled)'
    : '1.42 GB / Local Disk'
};

// Seed Historical Backup Archives
export const initialBackupArchives: BackupArchive[] = [
  {
    id: 'bk-20261111-0200',
    file_name: 'taksin_mis_full_db_20261111_020000.sql.tar.gz.enc',
    file_size_bytes: 48920150,
    file_size_formatted: '46.65 MB',
    backup_type: 'FULL_DATABASE',
    frequency: 'DAILY',
    status: 'VERIFIED',
    sha256_checksum: '8f7a4d9c2e1b3056a847e928c0b2d3e4f5a6b7c8d9e0f1a2b3c4d5e6f7a8b9c0',
    is_encrypted: true,
    encryption_algorithm: 'AES-256-GCM',
    storage_destination: 'S3_OFFSITE',
    offsite_synced: true,
    offsite_url: 's3://rayong-pao-dr-vault-ap-southeast-1/backups/daily/2026-11-11/',
    tables_included: [
      'departments',
      'system_modules',
      'module_assignments',
      'data_records',
      'users',
      'roles',
      'admin_permissions',
      'system_audit_logs',
      'security_threat_logs',
      'pdpa_consent_logs',
      'dsr_requests'
    ],
    total_records: 1248,
    created_at: '2026-11-11T02:00:15.000Z',
    created_by: 'ระบบอัตโนมัติ (Automated Daily Cron)',
    verified_at: '2026-11-11T02:05:30.000Z',
    verification_status: 'HEALTHY',
    verification_details: 'SHA-256 Checksum ตรงกัน 100% ตรวจสอบโครงสร้าง Relational Tables และ Decoupled Integrity สำเร็จ',
    download_url: '/api/backups/download/bk-20261111-0200'
  },
  {
    id: 'bk-20261110-0200',
    file_name: 'taksin_mis_full_db_20261110_020000.sql.tar.gz.enc',
    file_size_bytes: 47810420,
    file_size_formatted: '45.60 MB',
    backup_type: 'FULL_DATABASE',
    frequency: 'DAILY',
    status: 'VERIFIED',
    sha256_checksum: '3a4b5c6d7e8f90123456789abcdef0123456789abcdef0123456789abcdef012',
    is_encrypted: true,
    encryption_algorithm: 'AES-256-GCM',
    storage_destination: 'RAYONG_PAO_NAS',
    offsite_synced: true,
    offsite_url: 'smb://10.10.20.15/mis-backups/daily/2026-11-10/',
    tables_included: [
      'departments',
      'system_modules',
      'module_assignments',
      'data_records',
      'users',
      'roles',
      'admin_permissions',
      'system_audit_logs'
    ],
    total_records: 1230,
    created_at: '2026-11-10T02:00:12.000Z',
    created_by: 'ระบบอัตโนมัติ (Automated Daily Cron)',
    verified_at: '2026-11-10T02:04:18.000Z',
    verification_status: 'HEALTHY',
    verification_details: 'ตรวจสอบการคลายการบีบอัด GZIP และถอดรหัส AES-256-GCM ผ่านการรับรอง',
    download_url: '/api/backups/download/bk-20261110-0200'
  },
  {
    id: 'bk-20261108-0300',
    file_name: 'taksin_mis_documents_weekly_20261108_030000.tar.gz.enc',
    file_size_bytes: 182490100,
    file_size_formatted: '174.04 MB',
    backup_type: 'DOCUMENTS_AND_ATTACHMENTS',
    frequency: 'WEEKLY',
    status: 'COMPLETED',
    sha256_checksum: '99887766554433221100aabbccddeeff00112233445566778899aabbccddeeff',
    is_encrypted: true,
    encryption_algorithm: 'AES-256-GCM',
    storage_destination: 'S3_OFFSITE',
    offsite_synced: true,
    offsite_url: 's3://rayong-pao-dr-vault-ap-southeast-1/backups/weekly-docs/2026-11-08/',
    tables_included: [
      'saraban_attachments',
      'project_proposals',
      'mou_contracts',
      'dsr_evidence_files'
    ],
    total_records: 340,
    created_at: '2026-11-08T03:00:45.000Z',
    created_by: 'ระบบอัตโนมัติ (Weekly Document Job)',
    download_url: '/api/backups/download/bk-20261108-0300'
  },
  {
    id: 'bk-20261107-1430',
    file_name: 'taksin_mis_manual_snapshot_20261107_143000.sql.enc',
    file_size_bytes: 46210330,
    file_size_formatted: '44.07 MB',
    backup_type: 'FULL_DATABASE',
    frequency: 'MANUAL',
    status: 'VERIFIED',
    sha256_checksum: '11223344556677889900aabbccddeeff11223344556677889900aabbccddeeff',
    is_encrypted: true,
    encryption_algorithm: 'AES-256-GCM',
    storage_destination: 'LOCAL_SERVER',
    offsite_synced: false,
    tables_included: [
      'departments',
      'system_modules',
      'module_assignments',
      'data_records',
      'users'
    ],
    total_records: 1215,
    created_at: '2026-11-07T14:30:20.000Z',
    created_by: 'ดร.สมเกียรติ สว่างอารมณ์ (Super Admin - Pre-Upgrade Snapshot)',
    verified_at: '2026-11-07T14:32:00.000Z',
    verification_status: 'HEALTHY',
    verification_details: 'SHA-256 Verified, Ready for Point-in-time recovery',
    download_url: '/api/backups/download/bk-20261107-1430'
  }
];

// Initial Restore History
export const initialRestoreOperations: RestoreOperation[] = [
  {
    id: 'rst-20261105-0915',
    backup_archive_id: 'bk-20261104-0200',
    backup_file_name: 'taksin_mis_full_db_20261104_020000.sql.tar.gz.enc',
    initiated_by_user_id: 'usr-001',
    initiated_by_user_name: 'ดร.สมเกียรติ สว่างอารมณ์ (ผู้อำนวยการวิทยาลัยฯ)',
    status: 'SUCCESS',
    pre_restore_snapshot_id: 'bk-safety-snapshot-20261105-0914',
    restored_records_count: 1198,
    duration_seconds: 14.2,
    timestamp: '2026-11-05T09:15:30.000Z',
    audit_ref_id: 'aud-rst-20261105',
    notes: 'ทดสอบกู้คืนข้อมูลซ้อมแผนรับมือภัยพิบัติ (Disaster Recovery Drill 2026) ร่วมกับสำนักดิจิทัล อบจ.ระยอง ผลการกู้คืนสำเร็จ 100%'
  }
];
