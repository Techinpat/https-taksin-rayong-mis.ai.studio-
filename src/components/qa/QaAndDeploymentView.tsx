/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * Taksin Rayong College of Technology and Vocational Education, Rayong PAO
 * Prompt 21: QA Automated Test Suite, Canvas Sync Simulation & Deployment Hub
 */

import React, { useState } from 'react';
import {
  Terminal,
  Cpu,
  Play,
  CheckCircle2,
  Server,
  FileCode,
  Copy,
  BookOpen,
  RotateCcw
} from 'lucide-react';
import { QaScenarioResult } from '../../types/phase4Schema';

interface QaAndDeploymentViewProps {
  currentUser?: unknown;
  onRefreshParent?: () => void;
  onNavigateToCanvas?: () => void;
}

export const QaAndDeploymentView: React.FC<QaAndDeploymentViewProps> = ({
  onRefreshParent,
  onNavigateToCanvas
}) => {
  const [activeTab, setActiveTab] = useState<'qa_suite' | 'docker_compose' | 'env_example' | 'manual'>('qa_suite');
  const [isRunningTests, setIsRunningTests] = useState<boolean>(false);
  const [testResults, setTestResults] = useState<QaScenarioResult[] | null>(null);
  const [selectedScenarioKey, setSelectedScenarioKey] = useState<string>('SCENARIO_A_CANVAS_TRANSFER');
  const [copyFeedback, setCopyFeedback] = useState<string | null>(null);

  // Run all 5 QA Automated Test Scenarios
  const handleRunQaSuite = async () => {
    setIsRunningTests(true);
    try {
      const res = await fetch('/api/qa/run-suite', { method: 'POST' });
      const json = await res.json();
      if (json.success && json.data) {
        setTestResults(json.data.results);
      }
    } catch (err) {
      console.error('Failed to run QA suite:', err);
    } finally {
      setIsRunningTests(false);
      if (onRefreshParent) onRefreshParent();
    }
  };

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    setCopyFeedback(label);
    setTimeout(() => setCopyFeedback(null), 3000);
  };

  const dockerComposeContent = `# =============================================================================
# วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง สังกัด องค์การบริหารส่วนจังหวัดระยอง
# Production Docker Compose for Taksin Rayong MIS / ERP Decoupled System
# =============================================================================

version: '3.8'

services:
  taksin-mis-app:
    build:
      context: .
      dockerfile: Dockerfile
    container_name: taksin_rayong_mis_app
    restart: unless-stopped
    ports:
      - "3000:3000"
    environment:
      - NODE_ENV=production
      - PORT=3000
      - APP_URL=https://mis.taksinrayong.ac.th
      - DATABASE_URL=postgresql://\${POSTGRES_USER:?POSTGRES_USER is required}:\${POSTGRES_PASSWORD:?POSTGRES_PASSWORD is required}@db:5432/\${POSTGRES_DB:?POSTGRES_DB is required}
      - JWT_SECRET=\${JWT_SECRET:?JWT_SECRET is required}
      - REDIS_PASSWORD=\${REDIS_PASSWORD:?REDIS_PASSWORD is required}
      - GEO_IP_DEFAULT_COUNTRY=TH
      - FIREWALL_ENABLED=true
      - RATE_LIMIT_MAX_REQUESTS=120
      - RATE_LIMIT_WINDOW_SECONDS=60
    depends_on:
      db:
        condition: service_healthy
      redis:
        condition: service_started
    volumes:
      - mis_storage_data:/app/storage
      - mis_backups_data:/app/backups
    networks:
      - taksin_internal_net

  db:
    image: postgres:16-alpine
    container_name: taksin_rayong_mis_postgres
    restart: unless-stopped
    environment:
      - POSTGRES_USER=\${POSTGRES_USER:?POSTGRES_USER is required}
      - POSTGRES_PASSWORD=\${POSTGRES_PASSWORD:?POSTGRES_PASSWORD is required}
      - POSTGRES_DB=\${POSTGRES_DB:?POSTGRES_DB is required}
    volumes:
      - postgres_data:/var/lib/postgresql/data
    networks:
      - taksin_internal_net
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U taksin_admin -d taksin_mis_decoupled"]
      interval: 10s
      timeout: 5s
      retries: 5

  redis:
    image: redis:7-alpine
    container_name: taksin_rayong_mis_redis
    restart: unless-stopped
    command: redis-server --appendonly yes --requirepass \${REDIS_PASSWORD:?REDIS_PASSWORD is required}
    volumes:
      - redis_data:/data
    networks:
      - taksin_internal_net

networks:
  taksin_internal_net:
    driver: bridge

volumes:
  postgres_data:
    driver: local
  redis_data:
    driver: local
  mis_storage_data:
    driver: local
  mis_backups_data:
    driver: local`;

  const envExampleContent = `# =============================================================================
# วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง สังกัด องค์การบริหารส่วนจังหวัดระยอง
# Environment Configuration Template (.env.example)
# =============================================================================

NODE_ENV="production"
PORT=3000
APP_URL="https://mis.taksinrayong.ac.th"

# Database Configuration (Decoupled PostgreSQL)
DATABASE_URL="postgresql://taksin_admin:\${POSTGRES_PASSWORD}@localhost:5432/taksin_mis_decoupled"
DB_HOST="localhost"
DB_PORT=5432
DB_USER="taksin_admin"
DB_PASS="\${POSTGRES_PASSWORD}"
DB_NAME="taksin_mis_decoupled"

# Authentication & Security Keys
JWT_SECRET="\${JWT_SECRET}"
JWT_EXPIRATION="24h"
ENCRYPTION_MASTER_KEY="hex-encoded-32-byte-aes-gcm-master-key-here"

# Cybersecurity & Geo-IP Firewall Engine
FIREWALL_ENABLED="true"
GEO_IP_DEFAULT_COUNTRY="TH"
GEO_IP_BLOCKED_COUNTRIES="RU,KP,IR,SY"
ADMIN_IP_WHITELIST="10.0.0.0/8,192.168.1.0/24,203.144.144.1"
RATE_LIMIT_MAX_REQUESTS=120
RATE_LIMIT_WINDOW_SECONDS=60

# Automated Backup & Disaster Recovery Schedule
BACKUP_SCHEDULE_CRON="0 2 * * *"
BACKUP_RETENTION_DAYS=90

# MOE VEC Std 02 (ศธ.02) OpenAPI v2 Integration
STD02_API_BASE_URL="https://api-std02.vec.go.th/v2"
STD02_SCHOOL_CODE="2111012101"
STD02_CLIENT_ID="vec-pao-rayong-2111012101"
STD02_CLIENT_SECRET="replace-with-vec-client-secret"`;

  const selectedScenario = testResults?.find((r) => r.scenario_key === selectedScenarioKey);

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="bg-gradient-to-br from-white via-indigo-50/50 to-sky-50/40 border border-slate-200 rounded-2xl p-6 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1 flex-wrap">
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-indigo-50 text-indigo-700 border border-indigo-200 flex items-center gap-1.5">
                <Cpu className="w-3.5 h-3.5 text-indigo-600" />
                QA Test Suite & Deployment
              </span>
              <span className="text-xs text-slate-600">
                ชุดทดสอบระบบอัตโนมัติและการนำขึ้น Production Cloud / On-Premise
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              ชุดทดสอบอัตโนมัติและเครื่องมือติดตั้งระบบ (QA & Deployment Hub)
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 mt-1">
              ทดสอบลากย้ายโมดูลข้ามกลุ่มงาน, ตรวจจับ Geo-IP, กั้นสิทธิ์ RBAC, ซิงค์ไฟล์ Word (.docx), เชื่อมต่อ API ศธ.02 และคู่มือ Docker Compose
            </p>
          </div>

          {/* Run All Tests Button */}
          <button
            onClick={handleRunQaSuite}
            disabled={isRunningTests}
            className="px-5 py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 disabled:opacity-50 text-white rounded-xl text-xs font-bold shadow-sm flex items-center gap-2 self-start lg:self-auto transition"
          >
            {isRunningTests ? (
              <>
                <RotateCcw className="w-4 h-4 animate-spin" />
                กำลังรันชุดทดสอบ 5 สถานการณ์...
              </>
            ) : (
              <>
                <Play className="w-4 h-4 fill-current" />
                รันชุดทดสอบอัตโนมัติ (Automated QA Suite)
              </>
            )}
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="mt-6 pt-5 border-t border-slate-200 flex flex-wrap items-center gap-2">
          {[
            { id: 'qa_suite', label: '1. ผลทดสอบ 5 สถานการณ์ (Automated QA)', icon: Terminal },
            { id: 'docker_compose', label: '2. docker-compose.yml', icon: Server },
            { id: 'env_example', label: '3. .env.example (Environment)', icon: FileCode },
            { id: 'manual', label: '4. คู่มือติดตั้งสำหรับ Super Admin', icon: BookOpen }
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as typeof activeTab)}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 transition ${
                  isActive
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'bg-white text-slate-600 hover:text-slate-900 hover:bg-slate-50 border border-slate-200'
                }`}
              >
                <Icon className="w-4 h-4" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Copy notification */}
      {copyFeedback && (
        <div className="fixed bottom-6 right-6 z-50 bg-emerald-50 border border-emerald-300 text-emerald-900 px-4 py-2.5 rounded-xl shadow-lg flex items-center gap-2 text-xs font-semibold animate-in fade-in">
          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          <span>คัดลอก {copyFeedback} ไปยังคลิปบอร์ดแล้ว</span>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 1: QA TEST SUITE SCENARIOS                                        */}
      {/* ===================================================================== */}
      {activeTab === 'qa_suite' && (
        <div className="space-y-6">
          {!testResults ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center space-y-4 shadow-sm">
              <div className="w-16 h-16 rounded-2xl bg-indigo-50 border border-indigo-200 text-indigo-600 flex items-center justify-center mx-auto">
                <Terminal className="w-8 h-8" />
              </div>
              <h3 className="font-bold text-lg text-slate-900">ชุดทดสอบอัตโนมัติความสมบูรณ์ของระบบ (QA Test Runner)</h3>
              <p className="text-xs text-slate-600 max-w-lg mx-auto leading-relaxed">
                กดปุ่ม <strong>"รันชุดทดสอบอัตโนมัติ"</strong> ด้านบนเพื่อทำการจำลองและตรวจสอบ 5 สถานการณ์สำคัญ: การลากย้าย Bubble ข้ามกลุ่มงาน, ระบบไฟร์วอลล์ Geo-IP, การกั้นสิทธิ์ RBAC, การซิงค์ไฟล์ Word (.docx) และ API ระบบกลาง ศธ.02
              </p>
              <button
                onClick={handleRunQaSuite}
                className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold transition shadow-sm"
              >
                เริ่มรันชุดทดสอบทันที
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Scenario List */}
              <div className="space-y-3">
                <div className="flex items-center justify-between text-xs font-bold text-slate-700 pb-1">
                  <span>สถานการณ์ทดสอบทั้งหมด ({testResults.length} Scenarios)</span>
                  <span className="text-emerald-700 font-mono">
                    {testResults.filter((r) => r.status === 'PASSED').length}/{testResults.length} PASSED
                  </span>
                </div>

                {testResults.map((scenario) => {
                  const isSelected = scenario.scenario_key === selectedScenarioKey;
                  return (
                    <div
                      key={scenario.scenario_key}
                      onClick={() => setSelectedScenarioKey(scenario.scenario_key)}
                      className={`p-4 rounded-2xl border cursor-pointer transition space-y-2 shadow-xs ${
                        isSelected
                          ? 'bg-indigo-50/70 border-indigo-500 ring-1 ring-indigo-500'
                          : 'bg-white border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-700">
                          {scenario.category}
                        </span>
                        <span className="flex items-center gap-1 text-[11px] font-bold text-emerald-700">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          {scenario.status} ({scenario.execution_time_ms}ms)
                        </span>
                      </div>
                      <h4 className="font-bold text-xs text-slate-900 leading-snug">
                        {scenario.scenario_name}
                      </h4>
                      <p className="text-[11px] text-slate-600 line-clamp-2">
                        {scenario.description}
                      </p>
                    </div>
                  );
                })}
              </div>

              {/* Detailed Output Console */}
              {selectedScenario && (
                <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-6 flex flex-col justify-between">
                  <div className="space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-200">
                      <div>
                        <div className="text-[10px] uppercase font-bold text-indigo-700">
                          {selectedScenario.category}
                        </div>
                        <h3 className="font-bold text-slate-900 text-base mt-0.5">
                          {selectedScenario.scenario_name}
                        </h3>
                      </div>
                      <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center gap-1.5 self-start sm:self-auto">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                        สถานะ: {selectedScenario.status} (ใช้เวลา {selectedScenario.execution_time_ms} ms)
                      </span>
                    </div>

                    {/* Assertion Breakdown */}
                    <div className="space-y-2">
                      <h4 className="text-xs font-bold text-slate-800">ผลการตรวจสอบเงื่อนไข (Assertions):</h4>
                      <div className="space-y-2">
                        {selectedScenario.assertion_details.map((assertion, idx) => (
                          <div
                            key={idx}
                            className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                          >
                            <div className="flex items-center gap-2">
                              <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                              <span className="font-semibold text-slate-900">{assertion.name}</span>
                            </div>
                            <div className="flex items-center gap-3 font-mono text-[11px]">
                              <span className="text-slate-500">Expected: {assertion.expected}</span>
                              <span className="text-emerald-700 font-bold">Actual: {assertion.actual}</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Execution Terminal Logs */}
                    <div className="space-y-2">
                      <h4 className="text-xs font-bold text-slate-800 flex items-center gap-2">
                        <Terminal className="w-3.5 h-3.5 text-indigo-600" />
                        Execution Terminal Output:
                      </h4>
                      <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 font-mono text-[11px] text-slate-800 space-y-1.5 overflow-x-auto max-h-56 overflow-y-auto">
                        {selectedScenario.test_logs.map((log, lIdx) => (
                          <div key={lIdx} className="leading-relaxed">
                            <span className="text-indigo-600 font-bold">&gt;</span> {log}
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="pt-4 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500">
                    <span>การทดสอบดำเนินการต่อยอดข้อมูลจริงใน Decoupled Architecture</span>
                    {onNavigateToCanvas && (
                      <button
                        onClick={onNavigateToCanvas}
                        className="text-xs font-bold text-indigo-700 hover:text-indigo-900"
                      >
                        ดูผัง Bubble Canvas จริง &rarr;
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 2: DOCKER COMPOSE                                                 */}
      {/* ===================================================================== */}
      {activeTab === 'docker_compose' && (
        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200">
            <div>
              <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                <Server className="w-4 h-4 text-indigo-600" />
                ไฟล์คอนฟิกสำหรับการ Deploy ด้วย Docker Compose (docker-compose.yml)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                ติดตั้งระบบครบวงจร: Node.js/Express App, PostgreSQL 16 Database, Redis Caching และ Volumes สำรองข้อมูล
              </p>
            </div>
            <button
              onClick={() => copyToClipboard(dockerComposeContent, 'docker-compose.yml')}
              className="px-3.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition self-start sm:self-auto"
            >
              <Copy className="w-3.5 h-3.5 text-indigo-600" />
              คัดลอกไฟล์ docker-compose.yml
            </button>
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 font-mono text-xs text-slate-800 overflow-x-auto">
            <pre>{dockerComposeContent}</pre>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 3: .ENV.EXAMPLE                                                   */}
      {/* ===================================================================== */}
      {activeTab === 'env_example' && (
        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200">
            <div>
              <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                <FileCode className="w-4 h-4 text-emerald-600" />
                ตัวแปรสภาพแวดล้อมระบบ (.env.example)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                กำหนดการเชื่อมต่อฐานข้อมูล กุญแจความปลอดภัย JWT และกฎไฟร์วอลล์ Geo-IP
              </p>
            </div>
            <button
              onClick={() => copyToClipboard(envExampleContent, '.env.example')}
              className="px-3.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition self-start sm:self-auto"
            >
              <Copy className="w-3.5 h-3.5 text-emerald-600" />
              คัดลอกไฟล์ .env.example
            </button>
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 font-mono text-xs text-slate-800 overflow-x-auto">
            <pre>{envExampleContent}</pre>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 4: DEPLOYMENT MANUAL                                              */}
      {/* ===================================================================== */}
      {activeTab === 'manual' && (
        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-6">
          <div className="pb-3 border-b border-slate-200">
            <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-amber-600" />
              คู่มือการติดตั้งและบริหารจัดการระบบสำหรับ Super Admin (Deployment Manual)
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              ขั้นตอนการติดตั้งขึ้น Server อบจ.ระยอง และการสำรอง-กู้คืนข้อมูลกรณีฉุกเฉิน
            </p>
          </div>

          <div className="space-y-4 text-xs text-slate-700 leading-relaxed font-sans">
            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
              <h4 className="font-bold text-sky-700 text-sm">1. การเตรียม Server และติดตั้ง Docker</h4>
              <p className="text-slate-600">
                รองรับระบบปฏิบัติการ Ubuntu 22.04 LTS หรือ Rocky Linux 9 พร้อมเปิดพอร์ต 80, 443 และ 3000
              </p>
              <div className="bg-white p-3 rounded-lg border border-slate-200 font-mono text-[11px] text-slate-800">
                curl -fsSL https://get.docker.com -o get-docker.sh<br />
                sudo sh get-docker.sh<br />
                sudo usermod -aG docker $USER
              </div>
            </div>

            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
              <h4 className="font-bold text-emerald-700 text-sm">2. การสั่งรันระบบ (Deploy via Docker Compose)</h4>
              <p className="text-slate-600">
                โคลนซอร์สโค้ด สร้างไฟล์ `.env` และสั่ง Build Container ทั้งหมด
              </p>
              <div className="bg-white p-3 rounded-lg border border-slate-200 font-mono text-[11px] text-slate-800">
                git clone https://github.com/taksin-rayong/mis-decoupled.git<br />
                cd mis-decoupled<br />
                cp .env.example .env<br />
                docker compose up -d --build
              </div>
            </div>

            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
              <h4 className="font-bold text-amber-700 text-sm">3. การสำรองข้อมูลอัตโนมัติ (Automated Backup & DR)</h4>
              <p className="text-slate-600">
                ระบบตั้งเวลาสำรองข้อมูลอัตโนมัติทุกวันเวลา 02:00 น. หรือสามารถสั่งสำรองทันทีผ่านคำสั่ง:
              </p>
              <div className="bg-white p-3 rounded-lg border border-slate-200 font-mono text-[11px] text-slate-800">
                docker exec -t taksin_rayong_mis_postgres pg_dump -U taksin_admin taksin_mis_decoupled | gzip &gt; /app/backups/backup_$(date +%Y%m%d).sql.gz
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
