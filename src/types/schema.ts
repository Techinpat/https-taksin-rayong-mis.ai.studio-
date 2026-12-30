/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * Taksin Rayong College of Technology and Vocational Education, Rayong PAO
 * MIS & ERP System - Decoupled Architecture Schema Types
 */

export type AssignmentStatus = 'ACTIVE' | 'HISTORICAL';

export type UserRoleCode =
  | 'SUPER_ADMIN'
  | 'DEPUTY_ADMIN'
  | 'PAO_EDUCATION'
  | 'PAO_STRATEGY'
  | 'DEPARTMENT_ADMIN'
  | 'MODULE_LEAD'
  | 'STAFF'
  | 'TEACHER'
  | 'STUDENT'
  | 'PARENT'
  | 'EXTERNAL_GUEST';

export type RecordType =
  | 'PROJECT'
  | 'BUDGET_ENCUMBRANCE'
  | 'STUDENT_RECORD'
  | 'SARABAN_DOCUMENT'
  | 'ASSET_ITEM'
  | 'CURRICULUM_PLAN'
  | 'DISCIPLINE_RECORD'
  | 'MOU_CONTRACT'
  | 'OFFICIAL_ORDER'
  | 'GPS_BEACON_START'
  | 'SOS_EMERGENCY_ALERT';

export type AuditSeverity = 'INFO' | 'WARNING' | 'CRITICAL';

export interface Department {
  id: string; // e.g. "dept-plan"
  code: string; // e.g. "DEPT-01"
  name_th: string; // e.g. "กลุ่มงานแผนงานและงบประมาณ"
  name_en: string; // e.g. "Planning and Budget Department"
  description: string;
  head_title: string; // e.g. "หัวหน้ากลุ่มงานแผนงานและงบประมาณ"
  color: string; // hex or tailwind token
  icon: string;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface SystemModule {
  id: string; // e.g. "mod-plan-01"
  code: string; // e.g. "MOD-PLAN-01"
  name_th: string; // e.g. "งานโครงการและแผนงาน"
  name_en: string;
  description: string;
  category: string;
  icon: string;
  color: string;
  status: 'ACTIVE' | 'MAINTENANCE' | 'DISABLED';
  maintenance_message?: string;
  route_path: string;
  lead_user_id?: string;
  config_schema?: Record<string, unknown>;
  custom_fields?: ModuleCustomField[];
  custom_approval_flow?: ApprovalStepRole[];
  canvas_position?: { x: number; y: number };
  created_at: string;
  updated_at: string;
}

export interface ModuleAssignment {
  id: string;
  module_id: string; // FK -> system_modules.id
  department_id: string; // FK -> departments.id
  status: AssignmentStatus; // ACTIVE or HISTORICAL
  assigned_by_user_id: string;
  transfer_reason?: string;
  notes?: string;
  effective_date: string;
  expired_date: string | null;
  created_at: string;
}

export interface DataRecord {
  id: string;
  record_code: string; // e.g. "PRJ-2567-001"
  module_id: string; // CRITICAL: Tied strictly to module_id, NEVER hardcoded to dept_id!
  record_type: RecordType;
  title: string;
  description?: string;
  amount?: number; // For budget, grants, orders
  payload: Record<string, unknown>; // JSONB structured data
  status: 'DRAFT' | 'PENDING_APPROVAL' | 'APPROVED' | 'COMPLETED' | 'REJECTED';
  created_by_user_id: string;
  created_at: string;
  updated_at: string;

  // Dynamically resolved at query time:
  current_department?: Department;
  module_info?: SystemModule;
}

export interface Role {
  id: string;
  code: UserRoleCode;
  name_th: string;
  name_en: string;
  tier_level: 1 | 2 | 3 | 4; // 1: Super Admin, 2: Deputy Admin, 3: Dept Admin, 4: Module Lead / Staff
  description: string;
}

export interface User {
  id: string;
  username: string;
  full_name: string;
  position_title: string;
  email: string;
  phone: string;
  role_id: string;
  role_code: UserRoleCode;
  department_id?: string; // Default organizational placement
  student_code?: string | null;
  level_grade?: string | null; // e.g. 'ปวช.1', 'ปวช.2', 'ปวช.3', 'ปวส.1', 'ปวส.2'
  classroom_name?: string | null; // e.g. 'ปวช.1/1 ช่างยนต์'
  major_code?: string | null;
  major_name?: string | null;
  user_category?: 'EXECUTIVE' | 'TEACHER' | 'STAFF' | 'STUDENT' | 'PARENT' | 'OTHER';
  login_mode?: 'STAFF' | 'STUDENT' | 'PARENT' | 'SANDBOX_DEMO' | 'EXTERNAL_GUEST';
  avatar_url?: string;
  is_active: boolean;
  status?: 'active' | 'suspended' | 'deleted' | string;
  deleted_at?: string | null;
  created_at: string;
}

export interface AdminPermission {
  id: string;
  user_id?: string;
  role_id?: string;
  module_id: string; // Can be '*' for all or specific module_id
  can_create: boolean;
  can_read: boolean;
  can_update: boolean;
  can_delete: boolean;
  can_approve: boolean;
  can_configure: boolean;
  granted_by: string;
  updated_at: string;
}

export interface SystemAuditLog {
  id: string;
  user_id: string;
  user_name: string;
  user_role: string;
  action: string;
  target_type:
    | 'MODULE_TRANSFER'
    | 'DATA_RECORD'
    | 'PERMISSION_CHANGE'
    | 'CONFIG_UPDATE'
    | 'SECURITY_ALERT'
    | 'SCHEMA_MIGRATION'
    | 'PDPA_DSR'
    | 'PDPA_UNMASK'
    | 'PDPA_CONSENT'
    | 'SYSTEM_BACKUP'
    | 'SYSTEM_RESTORE';
  target_id: string;
  details: Record<string, unknown>;
  ip_address: string;
  user_agent: string;
  severity: AuditSeverity;
  is_immutable: boolean;
  created_at: string;
}

export interface SystemConfig {
  maintenance_mode: boolean;
  maintenance_message: string;
  allow_super_admin_bypass: boolean;
  updated_at: string;
}

export interface DatabaseStats {
  departments_count: number;
  modules_count: number;
  active_assignments_count: number;
  historical_assignments_count: number;
  data_records_count: number;
  users_count: number;
  audit_logs_count: number;
  decoupled_integrity_rate: number;
  maintenance_mode?: boolean;
}

export type SecurityThreatType =
  | 'GEO_IP_BLOCKED'
  | 'SQL_INJECTION'
  | 'XSS_ATTACK'
  | 'RATE_LIMIT_EXCEEDED'
  | 'BRUTE_FORCE'
  | 'UNAUTHORIZED_ACCESS'
  | 'MALICIOUS_USER_AGENT';

export interface SecurityThreatLog {
  id: string;
  threat_type: SecurityThreatType;
  ip_address: string;
  country_code: string;
  country_name: string;
  city?: string;
  risk_score: number;
  action_taken: 'BLOCKED' | 'RATE_LIMITED' | 'FLAGGED';
  endpoint: string;
  http_method: string;
  payload_sample?: string;
  user_agent: string;
  severity: AuditSeverity;
  is_immutable: boolean;
  created_at: string;
}

export interface GeoIpRule {
  id: string;
  type: 'WHITELIST' | 'BLACKLIST';
  ip_or_cidr: string;
  country_code?: string;
  label: string;
  created_by: string;
  created_at: string;
  is_active: boolean;
}

export interface FirewallConfig {
  geo_blocking_enabled: boolean;
  mode: 'ONLY_THAILAND_AND_WHITELIST' | 'BLOCK_BLACKLISTED_COUNTRIES';
  rate_limit_per_minute: number;
  sqli_protection_enabled: boolean;
  xss_protection_enabled: boolean;
  security_headers_enabled: boolean;
  aes_encryption_active: boolean;
  blocked_countries: string[];
  allowed_countries: string[];
}

export interface SecurityStats {
  total_requests: number;
  blocked_attacks: number;
  threat_level: 'NORMAL' | 'ELEVATED' | 'HIGH' | 'CRITICAL';
  sqli_blocked_count: number;
  xss_blocked_count: number;
  geoip_blocked_count: number;
  rate_limit_blocked_count: number;
  daily_log_filename: string;
}

// ==========================================
// PDPA (Personal Data Protection Act) Types
// ==========================================

export interface CookieConsentSettings {
  necessary: boolean; // Always true & locked
  analytics: boolean;
  functional: boolean;
  updated_at?: string;
}

export interface CookieConsentLog {
  id: string;
  session_id: string;
  ip_address: string;
  user_agent: string;
  consent_settings: CookieConsentSettings;
  consent_type: 'ACCEPT_ALL' | 'REJECT_OPTIONAL' | 'CUSTOM_PREFERENCES';
  timestamp: string;
}

export type DsrRequestType =
  | 'ACCESS' // ขอเข้าถึงข้อมูลส่วนบุคคล
  | 'RECTIFICATION' // ขอแก้ไขข้อมูลส่วนบุคคลให้ถูกต้อง
  | 'ERASURE' // ขอลบหรือทำลายข้อมูลส่วนบุคคล (Right to be Forgotten)
  | 'RESTRICT_PROCESSING' // ขอระงับการประมวลผลข้อมูล
  | 'DATA_PORTABILITY'; // ขอโอนย้ายข้อมูลส่วนบุคคล

export type DsrRequestStatus =
  | 'PENDING_DPO_REVIEW'
  | 'UNDER_INVESTIGATION'
  | 'APPROVED'
  | 'REJECTED'
  | 'EXECUTED';

export interface DataSubjectRequest {
  id: string;
  ticket_number: string; // e.g. "DSR-2567-0012"
  requester_name: string;
  requester_type: 'STUDENT' | 'ALUMNI' | 'TEACHER' | 'STAFF' | 'PARENT' | 'EXTERNAL';
  citizen_id_masked: string; // e.g. "1-2199-XXXXX-12-3"
  email: string;
  phone_masked: string; // e.g. "081-XXX-4567"
  request_type: DsrRequestType;
  title: string;
  description: string;
  attached_evidence?: string;
  status: DsrRequestStatus;
  sla_deadline: string; // 30-day legal statutory deadline
  submitted_at: string;
  reviewed_by_dpo_id?: string;
  reviewed_by_dpo_name?: string;
  dpo_decision_notes?: string;
  execution_timestamp?: string;
}

export interface SensitivePersonnelRecord {
  id: string;
  student_or_staff_id: string;
  full_name: string;
  citizen_id_raw: string; // 13-digit Thai national ID
  citizen_id_masked: string; // 1-2199-XXXXX-12-3
  phone_raw: string;
  phone_masked: string;
  email: string;
  health_data_raw: string; // Sensitive health record
  health_data_masked: string;
  behavior_records_raw: string; // Behavioral evaluations
  behavior_records_masked: string;
  department_or_faculty: string;
  user_type: 'STUDENT' | 'STAFF' | 'ALUMNI';
  status: 'ACTIVE' | 'GRADUATED' | 'RESIGNED';
  last_consent_date: string;
}

// ==========================================
// Backup & Disaster Recovery Types (Prompt 5)
// ==========================================

export type BackupType =
  | 'FULL_DATABASE'
  | 'DOCUMENTS_AND_ATTACHMENTS'
  | 'AUDIT_SECURITY_LOGS'
  | 'SYSTEM_FULL_IMAGE';

export type BackupFrequency = 'MANUAL' | 'DAILY' | 'WEEKLY' | 'HOURLY';

export type BackupStatus = 'COMPLETED' | 'IN_PROGRESS' | 'FAILED' | 'VERIFIED' | 'RESTORING';

export type StorageDestination = 'LOCAL_SERVER' | 'S3_OFFSITE' | 'RAYONG_PAO_NAS' | 'ADMIN_DOWNLOAD';

export interface BackupArchive {
  id: string;
  file_name: string;
  file_size_bytes: number;
  file_size_formatted: string;
  backup_type: BackupType;
  frequency: BackupFrequency;
  status: BackupStatus;
  sha256_checksum: string;
  is_encrypted: boolean;
  encryption_algorithm: string; // e.g. "AES-256-GCM"
  storage_destination: StorageDestination;
  offsite_synced: boolean;
  offsite_url?: string;
  tables_included: string[];
  total_records: number;
  created_at: string;
  created_by: string;
  verified_at?: string;
  verification_status?: 'HEALTHY' | 'CORRUPTED' | 'UNVERIFIED';
  verification_details?: string;
  download_url?: string;
}

export interface BackupConfig {
  auto_backup_enabled: boolean;
  schedule_cron: string;
  frequency_label: string;
  scheduled_time: string; // e.g. "02:00"
  retention_days: number;
  aes_encryption_enabled: boolean;
  compression_level: 'GZIP_FAST' | 'GZIP_MAX' | 'STANDARD_ZIP';
  offsite_s3_enabled: boolean;
  offsite_s3_bucket: string;
  offsite_s3_endpoint: string;
  offsite_nas_enabled: boolean;
  offsite_nas_host: string;
  last_backup_at?: string;
  next_scheduled_backup_at?: string;
  rpo_target: string;
  rto_target: string;
  storage_usage_formatted: string;
}

export interface RestoreOperation {
  id: string;
  backup_archive_id: string;
  backup_file_name: string;
  initiated_by_user_id: string;
  initiated_by_user_name: string;
  status: 'IN_PROGRESS' | 'SUCCESS' | 'FAILED';
  pre_restore_snapshot_id: string;
  restored_records_count: number;
  duration_seconds: number;
  timestamp: string;
  audit_ref_id: string;
  notes?: string;
}

// ==========================================
// Phase 2: Visual Canvas, Builder & Workflow (Prompts 6-8)
// ==========================================

export interface ModuleCustomField {
  id: string;
  field_name: string;
  field_label: string;
  field_type: 'TEXT' | 'NUMBER' | 'DATE' | 'SELECT' | 'FILE' | 'CURRENCY';
  required: boolean;
  options?: string[];
  placeholder?: string;
}

export type ApprovalStepRole =
  | 'MODULE_LEAD'
  | 'DEPARTMENT_HEAD'
  | 'COLLEGE_DIRECTOR'
  | 'DEPUTY_DIRECTOR'
  | 'CUSTOM_USER';

export interface ApprovalStep {
  step_number: number;
  title: string;
  approver_role: ApprovalStepRole;
  approver_user_id?: string;
  approver_name?: string;
  approver_position?: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'SKIPPED';
  signature_url?: string;
  pin_verified?: boolean;
  decision_timestamp?: string;
  comments?: string;
}

export interface ApprovalWorkflowInstance {
  id: string;
  document_code: string; // e.g. "REQ-2567-0042"
  module_id: string;
  module_name: string;
  title: string;
  description: string;
  creator_user_id: string;
  creator_name: string;
  creator_role: string;
  amount?: number;
  current_step: number;
  status: 'DRAFT' | 'IN_PROGRESS' | 'APPROVED' | 'REJECTED' | 'RETURNED_FOR_REVISION';
  steps: ApprovalStep[];
  current_department_info?: {
    id: string;
    name_th: string;
    head_title: string;
    head_user_name: string;
  };
  attachments?: string[];
  created_at: string;
  updated_at: string;
}

export interface SystemNotification {
  id: string;
  recipient_user_id: string;
  title: string;
  message: string;
  type: 'APPROVAL_PENDING' | 'MODULE_TRANSFERRED' | 'MODULE_MAINTENANCE' | 'SYSTEM_ALERT';
  link_url?: string;
  is_read: boolean;
  created_at: string;
}

export interface WebhookConfig {
  enabled: boolean;
  provider: 'LINE_NOTIFY' | 'TELEGRAM_BOT' | 'CUSTOM_WEBHOOK';
  webhook_url: string;
  secret_token: string;
  events: {
    on_approval_request: boolean;
    on_approval_decision: boolean;
    on_module_transfer: boolean;
    on_system_alert: boolean;
  };
  last_sent_at?: string;
  last_status?: 'SUCCESS' | 'FAILED';
  last_response_summary?: string;
}
