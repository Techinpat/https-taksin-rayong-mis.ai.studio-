/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * Taksin Rayong College of Technology and Vocational Education, Rayong PAO
 * Std 02 (ศธ.02 - สำนักงานคณะกรรมการการอาชีวศึกษา) REST API Gateway & Sync Panel
 */

import React, { useState, useEffect, useCallback } from 'react';
import {
  Globe,
  RefreshCw,
  CheckCircle2,
  ArrowUpRight,
  ArrowDownLeft,
  Settings,
  Code2,
  ShieldCheck,
  Activity,
  Webhook,
  Play,
  FileJson,
  FileSpreadsheet,
  Lock,
  Save
} from 'lucide-react';
import {
  Std02ApiConfig,
  Std02StudentMapping,
  Std02SyncJob,
  Std02EndpointSpec,
  Std02DatasetType
} from '../../types/std02Schema';

interface Std02ApiConnectorPanelProps {
  onShowToast: (msg: string) => void;
  onRefreshParent: () => void;
}

export const Std02ApiConnectorPanel: React.FC<Std02ApiConnectorPanelProps> = ({
  onShowToast,
  onRefreshParent
}) => {
  const [config, setConfig] = useState<Std02ApiConfig | null>(null);
  const [mappings, setMappings] = useState<Std02StudentMapping[]>([]);
  const [syncJobs, setSyncJobs] = useState<Std02SyncJob[]>([]);
  const [endpoints, setEndpoints] = useState<Std02EndpointSpec[]>([]);
  const [samplePayload, setSamplePayload] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState(true);

  const [activeSubView, setActiveSubView] = useState<'sync' | 'config' | 'endpoints' | 'payload'>('sync');
  const [testingConn, setTestingConn] = useState(false);
  const [syncingDataset, setSyncingDataset] = useState<string | null>(null);
  const [lastTestReport, setLastTestReport] = useState<string | null>(null);

  // Editable Config Form States
  const [formSchoolCode, setFormSchoolCode] = useState('2111012101');
  const [formBaseUrl, setFormBaseUrl] = useState('https://api-std02.vec.go.th/v2');
  const [formAuthType, setFormAuthType] = useState('OAUTH2_CLIENT_CREDENTIALS');
  const [formClientId, setFormClientId] = useState('');
  const [formClientSecret, setFormClientSecret] = useState('');
  const [formSyncMode, setFormSyncMode] = useState('BIDIRECTIONAL');
  const [formSandboxFallback, setFormSandboxFallback] = useState(true);
  const [savingConfig, setSavingConfig] = useState(false);

  const fetchStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/std02/status');
      const json = await res.json();
      if (json.success && json.data) {
        setConfig(json.data.config);
        setMappings(json.data.mappings || []);
        setSyncJobs(json.data.sync_jobs || []);
        setEndpoints(json.data.endpoint_catalog || []);
        setSamplePayload(json.data.sample_payload || null);

        setFormSchoolCode(json.data.config.school_code);
        setFormBaseUrl(json.data.config.api_base_url);
        setFormAuthType(json.data.config.auth_type);
        setFormClientId(json.data.config.client_id);
        setFormSyncMode(json.data.config.sync_mode);
        setFormSandboxFallback(json.data.config.sandbox_fallback);
      }
    } catch (err) {
      console.error('Failed to fetch Std 02 API status:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchStatus();
  }, [fetchStatus]);

  const handleTestConnection = async (probeLive: boolean) => {
    setTestingConn(true);
    setLastTestReport(null);
    try {
      const res = await fetch('/api/std02/test-connection', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ probe_live_url: probeLive })
      });
      const json = await res.json();
      if (json.success) {
        onShowToast(json.message);
        setLastTestReport(`${json.data.detail} (Latency: ${json.data.latency_ms} ms)`);
        await fetchStatus();
      } else {
        onShowToast(json.error || 'เชื่อมต่อ API ศธ.02 ไม่สำเร็จ');
        setLastTestReport(json.error || 'การเชื่อมต่อล้มเหลว');
      }
    } catch (err) {
      console.error('Std 02 connection test failed:', err);
    } finally {
      setTestingConn(false);
    }
  };

  const handleSync = async (direction: 'PULL_FROM_STD02' | 'PUSH_TO_STD02', dataset: Std02DatasetType) => {
    const key = `${direction}-${dataset}`;
    setSyncingDataset(key);
    try {
      const res = await fetch('/api/std02/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ direction, dataset_type: dataset })
      });
      const json = await res.json();
      if (json.success) {
        onShowToast(json.message);
        await fetchStatus();
        onRefreshParent();
      } else {
        onShowToast(json.error || 'ไม่สามารถซิงค์ข้อมูล ศธ.02 ได้');
      }
    } catch (err) {
      console.error('Std 02 sync error:', err);
    } finally {
      setSyncingDataset(null);
    }
  };

  const handleSimulateWebhook = async () => {
    try {
      const res = await fetch('/api/std02/webhook/receive', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-std02-signature': 'sha256=vec_central_verified_signature'
        },
        body: JSON.stringify({
          event_type: 'STUDENT_TRANSFER_APPROVED',
          student_code: '6720901001',
          payload: {
            source_college: 'วิทยาลัยเทคนิคระยอง',
            target_college_code: config?.school_code || '2111012101',
            approved_at: new Date().toISOString()
          }
        })
      });
      const json = await res.json();
      if (json.success) {
        onShowToast(json.message);
        await fetchStatus();
      }
    } catch (err) {
      console.error('Webhook simulation failed:', err);
    }
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingConfig(true);
    try {
      const res = await fetch('/api/std02/config', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          school_code: formSchoolCode,
          api_base_url: formBaseUrl,
          auth_type: formAuthType,
          client_id: formClientId,
          client_secret: formClientSecret || undefined,
          sync_mode: formSyncMode,
          sandbox_fallback: formSandboxFallback
        })
      });
      const json = await res.json();
      if (json.success) {
        onShowToast(json.message);
        setFormClientSecret('');
        await fetchStatus();
      } else {
        onShowToast(json.error || 'บันทึกการตั้งค่าไม่สำเร็จ');
      }
    } catch (err) {
      console.error('Save config failed:', err);
    } finally {
      setSavingConfig(false);
    }
  };

  if (loading || !config) {
    return (
      <div className="bg-white border border-slate-200 rounded-2xl p-6 text-center text-xs text-slate-600 shadow-xs">
        กำลังโหลดสถานะการเชื่อมต่อ API ระบบกลาง ศธ.02 (สอศ.)...
      </div>
    );
  }

  return (
    <div className="bg-gradient-to-br from-white via-cyan-50/40 to-sky-50/40 border border-cyan-200 rounded-2xl p-5 sm:p-6 shadow-sm space-y-5 relative overflow-hidden">
      <div className="absolute top-0 right-0 w-72 h-72 bg-cyan-200/20 rounded-full blur-3xl pointer-events-none" />

      {/* Top Gateway Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 relative z-10">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <span className="px-2.5 py-0.5 rounded-full bg-cyan-50 text-cyan-700 border border-cyan-200 text-[11px] font-bold flex items-center gap-1.5">
              <Globe className="w-3.5 h-3.5" />
              MOE VEC ศธ.02 OpenAPI v2 Gateway
            </span>
            <span
              className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border flex items-center gap-1 ${
                config.connection_status === 'CONNECTED' || config.connection_status === 'SANDBOX_MODE'
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-rose-50 text-rose-700 border-rose-200'
              }`}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              {config.connection_status === 'SANDBOX_MODE' ? 'Sandbox Gateway Active' : 'API Connected'} ({config.last_latency_ms} ms)
            </span>
          </div>
          <h3 className="text-base sm:text-lg font-bold text-slate-900">
            ระบบเชื่อมต่อ API กลาง ศธ.02 (สำนักงานคณะกรรมการการอาชีวศึกษา)
          </h3>
          <p className="text-xs text-slate-600 mt-0.5">
            รหัสสถานศึกษา: <span className="font-mono text-cyan-700 font-bold">{config.school_code}</span> • Endpoint:{' '}
            <span className="font-mono text-slate-700">{config.api_base_url}</span> • Auth: <span className="text-emerald-700 font-semibold">{config.auth_type}</span>
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => handleTestConnection(false)}
            disabled={testingConn}
            className="px-3.5 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-700 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 transition cursor-pointer shadow-xs"
          >
            <Activity className={`w-3.5 h-3.5 ${testingConn ? 'animate-spin' : ''}`} />
            <span>ทดสอบเชื่อมต่อ API ศธ.02</span>
          </button>

          <a
            href="/api/std02/export-json"
            download
            className="px-3 py-2 rounded-xl bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 text-xs font-semibold flex items-center gap-1.5 transition shadow-xs"
          >
            <FileJson className="w-3.5 h-3.5 text-amber-600" />
            <span>Export JSON (API Spec)</span>
          </a>

          <a
            href="/api/std02/export-csv"
            download
            className="px-3 py-2 rounded-xl bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 text-xs font-semibold flex items-center gap-1.5 transition shadow-xs"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
            <span>Export CSV (UTF-8)</span>
          </a>
        </div>
      </div>

      {lastTestReport && (
        <div className="p-3 rounded-xl bg-cyan-50 border border-cyan-200 text-xs text-cyan-800 flex items-center gap-2 relative z-10">
          <CheckCircle2 className="w-4 h-4 text-cyan-600 flex-shrink-0" />
          <span className="font-medium">{lastTestReport}</span>
        </div>
      )}

      {/* Sub-Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3 relative z-10">
        {([
          { id: 'sync', label: '1. ซิงค์ข้อมูล & Mapping นักศึกษา', icon: RefreshCw },
          { id: 'config', label: '2. ตั้งค่า API Endpoint & OAuth2', icon: Settings },
          { id: 'endpoints', label: '3. รายการ OpenAPI Endpoints', icon: Globe },
          { id: 'payload', label: '4. ตัวอย่าง JSON Payload ศธ.02', icon: Code2 }
        ] as const).map((t) => {
          const Icon = t.icon;
          const active = activeSubView === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setActiveSubView(t.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
                active
                  ? 'bg-cyan-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-white border border-transparent hover:border-slate-200'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* VIEW 1: SYNC ACTIONS & STUDENT MAPPINGS */}
      {activeSubView === 'sync' && (
        <div className="space-y-5 relative z-10">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <button
              onClick={() => handleSync('PUSH_TO_STD02', 'GRADES')}
              disabled={syncingDataset !== null}
              className="p-3.5 bg-white hover:bg-emerald-50/60 border border-slate-200 hover:border-emerald-300 rounded-xl text-left transition cursor-pointer group shadow-xs"
            >
              <div className="flex items-center justify-between text-xs font-bold text-emerald-700 mb-1">
                <span>PUSH ผลการเรียน</span>
                <ArrowUpRight className="w-4 h-4 group-hover:translate-x-0.5 transition" />
              </div>
              <div className="text-[11px] text-slate-700 font-medium">นำส่งเกรด & สถานะ มส ไปยัง ศธ.02</div>
              <div className="text-[10px] text-slate-500 mt-1 font-mono">POST /grades/batch</div>
            </button>

            <button
              onClick={() => handleSync('PUSH_TO_STD02', 'STUDENTS')}
              disabled={syncingDataset !== null}
              className="p-3.5 bg-white hover:bg-sky-50/60 border border-slate-200 hover:border-sky-300 rounded-xl text-left transition cursor-pointer group shadow-xs"
            >
              <div className="flex items-center justify-between text-xs font-bold text-sky-700 mb-1">
                <span>PUSH ทะเบียนรับเข้า</span>
                <ArrowUpRight className="w-4 h-4 group-hover:translate-x-0.5 transition" />
              </div>
              <div className="text-[11px] text-slate-700 font-medium">ส่งขึ้นทะเบียนนักศึกษาใหม่ ศธ.02</div>
              <div className="text-[10px] text-slate-500 mt-1 font-mono">POST /students/enroll</div>
            </button>

            <button
              onClick={() => handleSync('PULL_FROM_STD02', 'STUDENTS')}
              disabled={syncingDataset !== null}
              className="p-3.5 bg-white hover:bg-amber-50/60 border border-slate-200 hover:border-amber-300 rounded-xl text-left transition cursor-pointer group shadow-xs"
            >
              <div className="flex items-center justify-between text-xs font-bold text-amber-700 mb-1">
                <span>PULL โอนย้าย/ทะเบียนกลาง</span>
                <ArrowDownLeft className="w-4 h-4 group-hover:-translate-x-0.5 transition" />
              </div>
              <div className="text-[11px] text-slate-700 font-medium">ดึงข้อมูลนักศึกษาโอนย้ายจาก สอศ.</div>
              <div className="text-[10px] text-slate-500 mt-1 font-mono">GET /students?status=TRN</div>
            </button>

            <button
              onClick={handleSimulateWebhook}
              className="p-3.5 bg-white hover:bg-purple-50/60 border border-slate-200 hover:border-purple-300 rounded-xl text-left transition cursor-pointer group shadow-xs"
            >
              <div className="flex items-center justify-between text-xs font-bold text-purple-700 mb-1">
                <span>ทดสอบรับ Webhook ศธ.02</span>
                <Webhook className="w-4 h-4" />
              </div>
              <div className="text-[11px] text-slate-700 font-medium">จำลอง Event แจ้งเตือนจากส่วนกลาง</div>
              <div className="text-[10px] text-slate-500 mt-1 font-mono">POST /webhook/receive</div>
            </button>
          </div>

          {/* Student Mapping Table & Recent Sync Jobs */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3 shadow-xs">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-cyan-600" />
                  <span>ตารางจับคู่รหัสประจำตัวนักศึกษา (MIS ↔ ศธ.02)</span>
                </h4>
                <span className="text-[11px] text-slate-500 font-mono">{mappings.length} รายการ</span>
              </div>

              <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                {mappings.map((m) => (
                  <div
                    key={m.student_code}
                    className="p-2.5 bg-slate-50 rounded-lg border border-slate-200 flex items-center justify-between text-xs"
                  >
                    <div>
                      <div className="font-bold text-slate-900">{m.full_name}</div>
                      <div className="text-[11px] text-slate-600 font-mono mt-0.5">
                        MIS: {m.student_code} → {m.std02_id}
                      </div>
                      <div className="text-[11px] text-cyan-700 mt-0.5">
                        หลักสูตร: {m.curriculum_code} • {m.branch_code}
                      </div>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-bold border ${
                        m.sync_status === 'SYNCED'
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : 'bg-amber-50 text-amber-800 border-amber-200'
                      }`}
                    >
                      {m.sync_status === 'SYNCED' ? 'SYNCED' : 'รอส่ง API'}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3 shadow-xs">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                  <Activity className="w-4 h-4 text-emerald-600" />
                  <span>ประวัติการรับ-ส่งข้อมูล API ศธ.02 (Sync Logs)</span>
                </h4>
                <span className="text-[11px] text-slate-500 font-mono">Decoupled: mod-acad-05</span>
              </div>

              <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                {syncJobs.map((job) => (
                  <div
                    key={job.id}
                    className="p-2.5 bg-slate-50 rounded-lg border border-slate-200 space-y-1 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-bold text-cyan-700">{job.job_code}</span>
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                        HTTP {job.http_status} • {job.records_succeeded} รายการ ({job.duration_ms}ms)
                      </span>
                    </div>
                    <div className="text-[11px] font-mono text-slate-700 truncate">{job.endpoint_called}</div>
                    <div className="flex items-center justify-between text-[11px] text-slate-500">
                      <span>โดย: {job.executed_by}</span>
                      <span>{new Date(job.executed_at).toLocaleTimeString('th-TH')} น.</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* VIEW 2: CONFIGURATION FORM */}
      {activeSubView === 'config' && (
        <form onSubmit={handleSaveConfig} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4 shadow-xs relative z-10">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="space-y-1">
              <label className="text-slate-700 font-semibold">รหัสสถานศึกษา 10 หลัก (สอศ. / ศธ.02)</label>
              <input
                type="text"
                value={formSchoolCode}
                onChange={(e) => setFormSchoolCode(e.target.value)}
                maxLength={10}
                className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-slate-900 font-mono focus:outline-none focus:border-cyan-500 focus:bg-white"
                required
              />
            </div>

            <div className="space-y-1">
              <label className="text-slate-700 font-semibold">API Base URL (ศธ.02 Endpoint)</label>
              <input
                type="url"
                value={formBaseUrl}
                onChange={(e) => setFormBaseUrl(e.target.value)}
                className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-slate-900 font-mono focus:outline-none focus:border-cyan-500 focus:bg-white"
                required
              />
            </div>

            <div className="space-y-1">
              <label className="text-slate-700 font-semibold">รูปแบบการยืนยันตัวตน (Authentication)</label>
              <select
                value={formAuthType}
                onChange={(e) => setFormAuthType(e.target.value)}
                className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-slate-900 focus:outline-none focus:border-cyan-500 focus:bg-white"
              >
                <option value="OAUTH2_CLIENT_CREDENTIALS">OAuth 2.0 Client Credentials (แนะนำ)</option>
                <option value="API_KEY_BEARER">Bearer API Token</option>
                <option value="MTLS_CERT">Mutual TLS Certificate (mTLS)</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-slate-700 font-semibold">Client ID</label>
              <input
                type="text"
                value={formClientId}
                onChange={(e) => setFormClientId(e.target.value)}
                className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-slate-900 font-mono focus:outline-none focus:border-cyan-500 focus:bg-white"
              />
            </div>

            <div className="space-y-1">
              <label className="text-slate-700 font-semibold flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-amber-600" />
                <span>Client Secret ใหม่ (ปัจจุบัน: {config.client_secret_masked})</span>
              </label>
              <input
                type="password"
                value={formClientSecret}
                onChange={(e) => setFormClientSecret(e.target.value)}
                placeholder="เว้นว่างไว้หากต้องการใช้ Secret เดิม"
                className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-slate-900 placeholder-slate-400 font-mono focus:outline-none focus:border-cyan-500 focus:bg-white"
              />
            </div>

            <div className="space-y-1">
              <label className="text-slate-700 font-semibold">ทิศทางการซิงค์ข้อมูล (Sync Mode)</label>
              <select
                value={formSyncMode}
                onChange={(e) => setFormSyncMode(e.target.value)}
                className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-slate-900 focus:outline-none focus:border-cyan-500 focus:bg-white"
              >
                <option value="BIDIRECTIONAL">ซิงค์ 2 ทิศทาง (Bidirectional Pull & Push)</option>
                <option value="PUSH_ONLY">ส่งออกสู่ ศธ.02 เท่านั้น (Push Only)</option>
                <option value="PULL_ONLY">ดึงเข้าจาก ศธ.02 เท่านั้น (Pull Only)</option>
              </select>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-slate-200">
            <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={formSandboxFallback}
                onChange={(e) => setFormSandboxFallback(e.target.checked)}
                className="rounded border-slate-300 text-cyan-600"
              />
              <span>เปิดโหมด Sandbox Gateway อัตโนมัติเมื่อเครือข่ายภายในไม่สามารถออกปลายทางภายนอกได้</span>
            </label>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleTestConnection(true)}
                disabled={testingConn}
                className="px-3.5 py-2 rounded-xl bg-white hover:bg-slate-50 text-cyan-700 border border-slate-300 text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" />
                <span>ทดสอบ Probe Live URL</span>
              </button>
              <button
                type="submit"
                disabled={savingConfig}
                className="px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-bold flex items-center gap-1.5 transition cursor-pointer shadow-xs"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{savingConfig ? 'กำลังบันทึก...' : 'บันทึกการตั้งค่า API'}</span>
              </button>
            </div>
          </div>
        </form>
      )}

      {/* VIEW 3: OPENAPI ENDPOINT CATALOG */}
      {activeSubView === 'endpoints' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto shadow-xs relative z-10">
          <table className="w-full min-w-[640px] text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200 text-[11px] uppercase font-bold">
              <tr>
                <th className="py-2.5 px-3">Method</th>
                <th className="py-2.5 px-3">Std 02 Endpoint Path</th>
                <th className="py-2.5 px-3">รายละเอียดการทำงาน</th>
                <th className="py-2.5 px-3">Schema</th>
                <th className="py-2.5 px-3 text-right">สถานะล่าสุด</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {endpoints.map((ep, idx) => (
                <tr key={idx} className="hover:bg-sky-50/40">
                  <td className="py-2.5 px-3">
                    <span
                      className={`px-2 py-0.5 rounded font-mono text-[11px] font-bold ${
                        ep.method === 'GET'
                          ? 'bg-sky-50 text-sky-700 border border-sky-200'
                          : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      }`}
                    >
                      {ep.method}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 font-mono text-cyan-700 font-semibold">{ep.path}</td>
                  <td className="py-2.5 px-3 text-slate-700">{ep.description_th}</td>
                  <td className="py-2.5 px-3 font-mono text-slate-500 text-[11px]">{ep.schema_version}</td>
                  <td className="py-2.5 px-3 text-right font-mono font-bold text-emerald-600">
                    HTTP {ep.last_status}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* VIEW 4: JSON PAYLOAD PREVIEW */}
      {activeSubView === 'payload' && (
        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-2 shadow-xs relative z-10">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-cyan-700">
              โครงสร้าง JSON มาตรฐานสำหรับส่ง API ศธ.02 (GET /api/std02/export-json)
            </span>
            <span className="text-[11px] text-slate-500 font-mono">MOE-VEC-STD02-OPENAPI-V2</span>
          </div>
          <pre className="bg-slate-50 border border-slate-200 rounded-lg p-3 text-[11px] font-mono text-slate-800 overflow-x-auto max-h-72 overflow-y-auto">
            {JSON.stringify(samplePayload, null, 2)}
          </pre>
        </div>
      )}
    </div>
  );
};
