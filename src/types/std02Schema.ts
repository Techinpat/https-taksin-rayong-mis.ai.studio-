/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * Taksin Rayong College of Technology and Vocational Education, Rayong PAO
 * Std 02 (ศธ.02 - สำนักงานคณะกรรมการการอาชีวศึกษา สอศ.) OpenAPI v2 Integration Schema
 */

export type Std02AuthType = 'OAUTH2_CLIENT_CREDENTIALS' | 'API_KEY_BEARER' | 'MTLS_CERT';
export type Std02SyncMode = 'BIDIRECTIONAL' | 'PUSH_ONLY' | 'PULL_ONLY';
export type Std02ConnectionStatus = 'CONNECTED' | 'DISCONNECTED' | 'SANDBOX_MODE' | 'ERROR';
export type Std02DatasetType = 'STUDENTS' | 'GRADES' | 'CURRICULUM' | 'GRADUATION_RO_01';

export interface Std02ApiConfig {
  school_code: string; // รหัสสถานศึกษา 10 หลัก สอศ. เช่น 2111012101
  school_name_th: string;
  api_base_url: string; // เช่น https://api-std02.vec.go.th/v2
  auth_type: Std02AuthType;
  client_id: string;
  client_secret_masked: string;
  webhook_secret_masked: string;
  sync_mode: Std02SyncMode;
  auto_sync_enabled: boolean;
  auto_sync_cron: string;
  tls_verify: boolean;
  sandbox_fallback: boolean;
  connection_status: Std02ConnectionStatus;
  last_heartbeat_at: string;
  last_latency_ms: number;
  last_token_expires_at: string;
}

export interface Std02StudentMapping {
  student_code: string;
  std02_id: string;
  citizen_id_masked: string;
  full_name: string;
  curriculum_code: string; // รหัสหลักสูตร สอศ. เช่น 20101-2567
  branch_code: string; // รหัสสาขางาน เช่น 20101-01
  academic_year: number;
  semester: string;
  sync_status: 'SYNCED' | 'PENDING_PUSH' | 'CONFLICT';
  last_synced_at: string;
}

export interface Std02SyncJob {
  id: string;
  job_code: string;
  direction: 'PULL_FROM_STD02' | 'PUSH_TO_STD02';
  dataset_type: Std02DatasetType;
  endpoint_called: string;
  http_status: number;
  records_processed: number;
  records_succeeded: number;
  records_failed: number;
  status: 'SUCCESS' | 'PARTIAL' | 'FAILED';
  duration_ms: number;
  executed_by: string;
  executed_at: string;
  payload_preview: Record<string, any>;
}

export interface Std02EndpointSpec {
  method: 'GET' | 'POST' | 'PUT';
  path: string;
  description_th: string;
  schema_version: string;
  last_status: number;
}
