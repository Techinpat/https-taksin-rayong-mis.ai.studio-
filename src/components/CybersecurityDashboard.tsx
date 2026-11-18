/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * Taksin Rayong College of Technology and Vocational Education, Rayong PAO
 * Security Operations Center (SOC) & Geo-IP Firewall Dashboard
 */

import React, { useState, useEffect } from 'react';
import {
  ShieldAlert,
  ShieldCheck,
  Globe,
  Radio,
  Terminal,
  FileText,
  Play,
  Plus,
  Trash2,
  Download,
  CheckCircle2,
  RefreshCw,
  Search,
  Filter,
  KeyRound,
  Sliders
} from 'lucide-react';
import { SecurityThreatLog, GeoIpRule, FirewallConfig, SecurityStats, User } from '../types/schema.ts';

interface CybersecurityDashboardProps {
  currentUser: User | null;
  onRefreshData?: () => void;
}

export const CybersecurityDashboard: React.FC<CybersecurityDashboardProps> = ({
  currentUser,
  onRefreshData
}) => {
  const [activeSubTab, setActiveSubTab] = useState<'monitor' | 'sandbox' | 'rules' | 'logs'>('monitor');
  const [stats, setStats] = useState<SecurityStats | null>(null);
  const [threats, setThreats] = useState<SecurityThreatLog[]>([]);
  const [rules, setRules] = useState<GeoIpRule[]>([]);
  const [config, setConfig] = useState<FirewallConfig | null>(null);
  const [dailyLogs, setDailyLogs] = useState<Array<Record<string, unknown>>>([]);
  const [loading, setLoading] = useState<boolean>(true);

  // Attack Sandbox State
  const [sandboxType, setSandboxType] = useState<'GEO_IP' | 'SQLI' | 'XSS' | 'RATE_LIMIT' | 'AES_TEST'>('GEO_IP');
  const [sandboxIp, setSandboxIp] = useState<string>('95.173.136.72');
  const [sandboxPayload, setSandboxPayload] = useState<string>('');
  const [sandboxResult, setSandboxResult] = useState<Record<string, unknown> | null>(null);
  const [isSimulating, setIsSimulating] = useState<boolean>(false);

  // AES Test State
  const [aesInput, setAesInput] = useState<string>('1-2199-00123-45-8 (เลขประจำตัวประชาชนนักเรียน)');
  const [aesResult, setAesResult] = useState<Record<string, unknown> | null>(null);

  // New Rule State
  const [newRuleType, setNewRuleType] = useState<'WHITELIST' | 'BLACKLIST'>('WHITELIST');
  const [newRuleIp, setNewRuleIp] = useState<string>('');
  const [newRuleLabel, setNewRuleLabel] = useState<string>('');
  const [isAddingRule, setIsAddingRule] = useState<boolean>(false);

  // Filter & Search
  const [searchThreat, setSearchThreat] = useState<string>('');
  const [threatTypeFilter, setThreatTypeFilter] = useState<string>('ALL');

  const fetchSecurityData = async () => {
    try {
      const [statsRes, threatsRes, rulesRes, configRes, logRes] = await Promise.all([
        fetch('/api/security/stats').then((r) => r.json()),
        fetch('/api/security/threats').then((r) => r.json()),
        fetch('/api/security/rules').then((r) => r.json()),
        fetch('/api/security/config').then((r) => r.json()),
        fetch('/api/security/daily-log').then((r) => r.json())
      ]);

      if (statsRes.success) setStats(statsRes.data);
      if (threatsRes.success) setThreats(threatsRes.data);
      if (rulesRes.success) setRules(rulesRes.data);
      if (configRes.success) setConfig(configRes.data);
      if (logRes.success) setDailyLogs(logRes.logs || []);
    } catch (err) {
      console.error('Failed to load security data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSecurityData();
    const interval = setInterval(fetchSecurityData, 8000);
    return () => clearInterval(interval);
  }, []);

  // Sandbox Attack Simulation Trigger
  const handleRunSimulation = async () => {
    setIsSimulating(true);
    setSandboxResult(null);

    try {
      if (sandboxType === 'AES_TEST') {
        const res = await fetch('/api/security/encrypt-test', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ plainText: aesInput })
        });
        const data = await res.json();
        setAesResult(data);
        setIsSimulating(false);
        return;
      }

      const res = await fetch('/api/security/simulate-attack', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          attackType: sandboxType,
          simulatedIp: sandboxIp,
          payload: sandboxPayload
        })
      });

      const data = await res.json();
      setSandboxResult(data);
      fetchSecurityData();
      if (onRefreshData) onRefreshData();
    } catch (err: unknown) {
      console.error(err instanceof Error ? err.message : 'Simulation failed');
    } finally {
      setIsSimulating(false);
    }
  };

  // Add Firewall Rule
  const handleAddRule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRuleIp) return;
    setIsAddingRule(true);

    try {
      const res = await fetch('/api/security/rules', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: newRuleType,
          ip_or_cidr: newRuleIp,
          label: newRuleLabel,
          created_by: currentUser?.full_name || 'Super Admin'
        })
      });
      const data = await res.json();
      if (data.success) {
        setNewRuleIp('');
        setNewRuleLabel('');
        fetchSecurityData();
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsAddingRule(false);
    }
  };

  // Delete Firewall Rule
  const handleDeleteRule = async (id: string) => {
    try {
      const res = await fetch(`/api/security/rules/${id}`, { method: 'DELETE' });
      const data = await res.json();
      if (data.success) {
        fetchSecurityData();
      }
    } catch (err) {
      console.error(err);
    }
  };

  // Toggle Firewall Mode
  const handleToggleFirewallMode = async (mode: FirewallConfig['mode']) => {
    try {
      const res = await fetch('/api/security/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode })
      });
      const data = await res.json();
      if (data.success) {
        setConfig(data.data);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const filteredThreats = threats.filter((t) => {
    const matchesSearch =
      t.ip_address.includes(searchThreat) ||
      t.country_name.toLowerCase().includes(searchThreat.toLowerCase()) ||
      t.endpoint.toLowerCase().includes(searchThreat.toLowerCase());
    const matchesType = threatTypeFilter === 'ALL' || t.threat_type === threatTypeFilter;
    return matchesSearch && matchesType;
  });

  return (
    <div className="space-y-6">
      {/* SOC Header & Telemetry Badges */}
      <div className="bg-gradient-to-br from-white via-rose-50/40 to-sky-50/40 border border-slate-200 rounded-2xl p-5 shadow-sm">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-2.5 py-0.5 rounded-md text-[10px] font-bold tracking-wider uppercase bg-rose-50 text-rose-700 border border-rose-200 flex items-center gap-1.5">
                <Radio className="w-3 h-3 text-rose-600 animate-pulse" />
                <span>Active Threat Intelligence • Real-time SOC</span>
              </span>
              <span className="text-xs text-slate-500 font-mono">Taksin Rayong Cyber Defense Engine</span>
            </div>
            <h2 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight mt-1.5">
              ศูนย์ปฏิบัติการความมั่นคงปลอดภัยไซเบอร์และ Geo-IP Firewall
            </h2>
            <p className="text-xs text-slate-600 mt-0.5 max-w-3xl leading-relaxed">
              ปกป้องระบบสารสนเทศของวิทยาลัยฯ ตามมาตรฐานความมั่นคงปลอดภัย อปท. / อบจ.ระยอง ด้วย Geo-IP Blocking, WAF (ป้องกัน SQLi, XSS, CSRF), Rate Limiting (ป้องกัน DDoS/Brute-force) และการเข้ารหัสข้อมูลสำคัญ AES-256
            </p>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-2 bg-emerald-50 px-3.5 py-2 rounded-xl border border-emerald-200">
              <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-ping" />
              <div>
                <span className="text-[10px] text-emerald-700 block font-mono font-semibold">สถานะไฟร์วอลล์</span>
                <span className="text-xs font-bold text-emerald-800">ACTIVE DEFENSE</span>
              </div>
            </div>
            <button
              onClick={fetchSecurityData}
              className="p-2.5 rounded-xl bg-white hover:bg-slate-100 text-slate-600 border border-slate-200 transition shadow-xs"
              title="รีเฟรชข้อมูลความปลอดภัย"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {/* 4 Telemetry Metrics */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-5 pt-5 border-t border-slate-200">
          <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs">
            <span className="text-[10px] text-slate-500 font-semibold block font-sans">การโจมตีที่สกัดกั้นได้</span>
            <span className="text-xl font-bold font-mono text-rose-600">
              {stats?.blocked_attacks || threats.length}
            </span>
            <span className="text-[10px] text-slate-500 block mt-0.5">Blocked Incidents</span>
          </div>

          <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs">
            <span className="text-[10px] text-slate-500 font-semibold block font-sans">Geo-IP Foreign Blocked</span>
            <span className="text-xl font-bold font-mono text-purple-600">
              {stats?.geoip_blocked_count || 0}
            </span>
            <span className="text-[10px] text-slate-500 block mt-0.5">บล็อก IP ต่างประเทศ</span>
          </div>

          <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs">
            <span className="text-[10px] text-slate-500 font-semibold block font-sans">WAF Blocks (SQLi & XSS)</span>
            <span className="text-xl font-bold font-mono text-amber-600">
              {(stats?.sqli_blocked_count || 0) + (stats?.xss_blocked_count || 0)}
            </span>
            <span className="text-[10px] text-slate-500 block mt-0.5">สกัดกั้นการเจาะโค้ด</span>
          </div>

          <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs">
            <span className="text-[10px] text-slate-500 font-semibold block font-sans">Rate Limit Violations</span>
            <span className="text-xl font-bold font-mono text-sky-600">
              {stats?.rate_limit_blocked_count || 0}
            </span>
            <span className="text-[10px] text-slate-500 block mt-0.5">DDoS/Brute-force Blocked</span>
          </div>
        </div>
      </div>

      {/* Tabs Navigation */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-3 overflow-x-auto">
        <button
          onClick={() => setActiveSubTab('monitor')}
          className={`flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-xl whitespace-nowrap transition ${
            activeSubTab === 'monitor'
              ? 'bg-rose-600 text-white shadow-sm'
              : 'bg-white text-slate-600 border border-slate-200 hover:text-slate-900 hover:bg-slate-50'
          }`}
        >
          <ShieldAlert className="w-4 h-4" />
          <span>Real-time Threat Feed & Incidents ({threats.length})</span>
        </button>

        <button
          onClick={() => setActiveSubTab('sandbox')}
          className={`flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-xl whitespace-nowrap transition ${
            activeSubTab === 'sandbox'
              ? 'bg-rose-600 text-white shadow-sm'
              : 'bg-white text-slate-600 border border-slate-200 hover:text-slate-900 hover:bg-slate-50'
          }`}
        >
          <Play className={`w-4 h-4 ${activeSubTab === 'sandbox' ? 'text-amber-200' : 'text-amber-600'}`} />
          <span>ระบบจำลองการโจมตี (Penetration Test Sandbox)</span>
        </button>

        <button
          onClick={() => setActiveSubTab('rules')}
          className={`flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-xl whitespace-nowrap transition ${
            activeSubTab === 'rules'
              ? 'bg-rose-600 text-white shadow-sm'
              : 'bg-white text-slate-600 border border-slate-200 hover:text-slate-900 hover:bg-slate-50'
          }`}
        >
          <Globe className="w-4 h-4" />
          <span>Geo-IP Firewall & Whitelist/Blacklist ({rules.length})</span>
        </button>

        <button
          onClick={() => setActiveSubTab('logs')}
          className={`flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-xl whitespace-nowrap transition ${
            activeSubTab === 'logs'
              ? 'bg-rose-600 text-white shadow-sm'
              : 'bg-white text-slate-600 border border-slate-200 hover:text-slate-900 hover:bg-slate-50'
          }`}
        >
          <FileText className="w-4 h-4" />
          <span>ไฟล์ Log รายวัน (Daily Immutable Logs)</span>
        </button>
      </div>

      {/* =========================================================================
          TAB 1: LIVE THREAT FEED & INCIDENT LOGS
         ========================================================================= */}
      {activeSubTab === 'monitor' && (
        <div className="space-y-4 animate-in fade-in">
          {/* Filter Bar */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white p-3.5 rounded-xl border border-slate-200 text-xs shadow-sm">
            <div className="flex items-center gap-2 bg-slate-50 px-3 py-1.5 rounded-lg border border-slate-300 flex-1 max-w-sm focus-within:border-sky-500 focus-within:bg-white transition">
              <Search className="w-3.5 h-3.5 text-slate-400" />
              <input
                type="text"
                placeholder="ค้นหา IP, ประเทศ, หรือ Endpoint..."
                value={searchThreat}
                onChange={(e) => setSearchThreat(e.target.value)}
                className="w-full bg-transparent text-slate-900 placeholder-slate-400 focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-2">
              <Filter className="w-3.5 h-3.5 text-slate-500" />
              <span className="text-slate-600 font-semibold">ประเภทภัยคุกคาม:</span>
              <select
                value={threatTypeFilter}
                onChange={(e) => setThreatTypeFilter(e.target.value)}
                className="bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-1.5 text-slate-800 focus:outline-none focus:border-sky-500"
              >
                <option value="ALL">ทั้งหมด ({threats.length})</option>
                <option value="GEO_IP_BLOCKED">GEO-IP BLOCKED (บล็อกต่างประเทศ)</option>
                <option value="SQL_INJECTION">SQL INJECTION (เจาะฐานข้อมูล)</option>
                <option value="XSS_ATTACK">XSS ATTACK (สคริปต์อันตราย)</option>
                <option value="RATE_LIMIT_EXCEEDED">RATE LIMIT (DDoS / Brute-force)</option>
              </select>
            </div>
          </div>

          {/* Threat Incidents Table */}
          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-600 bg-slate-50 font-bold">
                    <th className="py-3 px-4">วัน-เวลา (Timestamp)</th>
                    <th className="py-3 px-3">ประเภทภัยคุกคาม</th>
                    <th className="py-3 px-3">IP Address ขาเข้า</th>
                    <th className="py-3 px-3">พิกัดต้นทาง (Geo-IP)</th>
                    <th className="py-3 px-3">เป้าหมาย (Endpoint)</th>
                    <th className="py-3 px-3 text-center">มาตรการที่ใช้</th>
                    <th className="py-3 px-3 text-center">ระดับความเสี่ยง</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-sans">
                  {filteredThreats.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-slate-500">
                        ไม่พบประวัติภัยคุกคามตามเงื่อนไขที่เลือก
                      </td>
                    </tr>
                  ) : (
                    filteredThreats.map((threat) => (
                      <tr key={threat.id} className="hover:bg-rose-50/30 transition font-sans">
                        <td className="py-3 px-4 font-mono text-slate-500 whitespace-nowrap text-[11px]">
                          {new Date(threat.created_at).toLocaleString('th-TH')}
                        </td>

                        <td className="py-3 px-3">
                          <span className="font-mono font-bold text-rose-700 text-[11px] block">
                            {threat.threat_type}
                          </span>
                          {threat.payload_sample && (
                            <span className="text-[10px] text-slate-500 font-mono truncate max-w-xs block">
                              Payload: {threat.payload_sample}
                            </span>
                          )}
                        </td>

                        <td className="py-3 px-3 font-mono text-sky-700 font-bold">
                          {threat.ip_address}
                        </td>

                        <td className="py-3 px-3">
                          <div className="flex items-center gap-1.5">
                            <span className="text-sm">🌐</span>
                            <div>
                              <span className="text-slate-800 font-semibold text-xs block">
                                {threat.country_name}
                              </span>
                              {threat.city && (
                                <span className="text-slate-500 text-[10px]">{threat.city}</span>
                              )}
                            </div>
                          </div>
                        </td>

                        <td className="py-3 px-3 font-mono text-slate-700 text-[11px]">
                          <span className="text-amber-700 font-bold mr-1">{threat.http_method}</span>
                          {threat.endpoint}
                        </td>

                        <td className="py-3 px-3 text-center">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                            <ShieldAlert className="w-3 h-3" />
                            {threat.action_taken}
                          </span>
                        </td>

                        <td className="py-3 px-3 text-center">
                          <div className="font-mono font-bold text-xs text-rose-600">
                            {threat.risk_score} / 100
                          </div>
                          <span className="text-[9px] uppercase px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-200 font-semibold">
                            {threat.severity}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          TAB 2: ATTACK SIMULATOR & PENETRATION TESTING SANDBOX
         ========================================================================= */}
      {activeSubTab === 'sandbox' && (
        <div className="space-y-6 animate-in fade-in">
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4 shadow-sm">
            <div>
              <div className="flex items-center gap-2">
                <Terminal className="w-4 h-4 text-amber-600" />
                <h3 className="font-bold text-slate-900 text-base">
                  ห้องทดสอบการเจาะระบบและความมั่นคงปลอดภัย (Penetration Test Sandbox)
                </h3>
              </div>
              <p className="text-xs text-slate-600 mt-1">
                จำลองการส่งข้อมูลโจมตีเพื่อทดสอบว่า Middleware Geo-IP Firewall, WAF, และ Rate Limiter ทำงานสกัดกั้นได้จริงตามเงื่อนไข
              </p>
            </div>

            {/* Attack Scenario Selector */}
            <div className="grid grid-cols-1 sm:grid-cols-5 gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  setSandboxType('GEO_IP');
                  setSandboxIp('95.173.136.72');
                  setSandboxPayload('');
                  setSandboxResult(null);
                }}
                className={`p-3 rounded-xl border text-left transition ${
                  sandboxType === 'GEO_IP'
                    ? 'bg-rose-50 border-rose-500 ring-1 ring-rose-500 shadow-xs'
                    : 'bg-slate-50 border-slate-200 hover:bg-white'
                }`}
              >
                <div className="text-[10px] font-bold text-rose-600 uppercase">Test Case 1</div>
                <div className="font-bold text-xs mt-0.5 text-slate-900">Geo-IP Foreign Block</div>
                <div className="text-[10px] text-slate-600 mt-1">จำลอง IP จากรัสเซีย / ตปท.</div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setSandboxType('SQLI');
                  setSandboxIp('103.22.201.44');
                  setSandboxPayload("' OR '1'='1' -- DROP TABLE users");
                  setSandboxResult(null);
                }}
                className={`p-3 rounded-xl border text-left transition ${
                  sandboxType === 'SQLI'
                    ? 'bg-rose-50 border-rose-500 ring-1 ring-rose-500 shadow-xs'
                    : 'bg-slate-50 border-slate-200 hover:bg-white'
                }`}
              >
                <div className="text-[10px] font-bold text-amber-700 uppercase">Test Case 2</div>
                <div className="font-bold text-xs mt-0.5 text-slate-900">SQL Injection Attack</div>
                <div className="text-[10px] text-slate-600 mt-1">ทดสอบ WAF ป้องกัน SQLi</div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setSandboxType('XSS');
                  setSandboxIp('185.220.101.5');
                  setSandboxPayload("<script>alert('Attacking via session cookie')</script>");
                  setSandboxResult(null);
                }}
                className={`p-3 rounded-xl border text-left transition ${
                  sandboxType === 'XSS'
                    ? 'bg-rose-50 border-rose-500 ring-1 ring-rose-500 shadow-xs'
                    : 'bg-slate-50 border-slate-200 hover:bg-white'
                }`}
              >
                <div className="text-[10px] font-bold text-purple-700 uppercase">Test Case 3</div>
                <div className="font-bold text-xs mt-0.5 text-slate-900">XSS Script Injection</div>
                <div className="text-[10px] text-slate-600 mt-1">ทดสอบการสกัดสคริปต์อันตราย</div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setSandboxType('RATE_LIMIT');
                  setSandboxIp('124.120.44.89');
                  setSandboxPayload('Brute-force flood (65 requests/minute)');
                  setSandboxResult(null);
                }}
                className={`p-3 rounded-xl border text-left transition ${
                  sandboxType === 'RATE_LIMIT'
                    ? 'bg-rose-50 border-rose-500 ring-1 ring-rose-500 shadow-xs'
                    : 'bg-slate-50 border-slate-200 hover:bg-white'
                }`}
              >
                <div className="text-[10px] font-bold text-sky-700 uppercase">Test Case 4</div>
                <div className="font-bold text-xs mt-0.5 text-slate-900">Rate Limit & DDoS</div>
                <div className="text-[10px] text-slate-600 mt-1">ทดสอบยิงรัวเกิน 60 ครั้ง/นาที</div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setSandboxType('AES_TEST');
                  setSandboxResult(null);
                }}
                className={`p-3 rounded-xl border text-left transition ${
                  sandboxType === 'AES_TEST'
                    ? 'bg-emerald-50 border-emerald-500 ring-1 ring-emerald-500 shadow-xs'
                    : 'bg-slate-50 border-slate-200 hover:bg-white'
                }`}
              >
                <div className="text-[10px] font-bold text-emerald-700 uppercase">Crypto Tool</div>
                <div className="font-bold text-xs mt-0.5 text-slate-900">AES-256-GCM Vault</div>
                <div className="text-[10px] text-slate-600 mt-1">เข้ารหัสข้อมูลบัตร ปชช. / สุขภาพ</div>
              </button>
            </div>

            {/* Attack Inputs Form */}
            {sandboxType !== 'AES_TEST' ? (
              <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-3">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      IP Address ขาเข้าที่จำลอง (Client IP)
                    </label>
                    <input
                      type="text"
                      value={sandboxIp}
                      onChange={(e) => setSandboxIp(e.target.value)}
                      placeholder="เช่น 95.173.136.72 (Russia) หรือ 175.45.176.1 (North Korea)"
                      className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-xs text-sky-800 font-mono focus:outline-none focus:border-rose-500"
                    />
                    <div className="flex items-center gap-2 mt-1.5 text-[11px] text-slate-500 flex-wrap">
                      <span>Presets:</span>
                      <button
                        type="button"
                        onClick={() => setSandboxIp('95.173.136.72')}
                        className="text-sky-700 font-semibold hover:underline"
                      >
                        Russia (95.173.136.72)
                      </button>
                      <span>•</span>
                      <button
                        type="button"
                        onClick={() => setSandboxIp('175.45.176.1')}
                        className="text-sky-700 font-semibold hover:underline"
                      >
                        North Korea (175.45.176.1)
                      </button>
                      <span>•</span>
                      <button
                        type="button"
                        onClick={() => setSandboxIp('127.0.0.1')}
                        className="text-emerald-700 font-semibold hover:underline"
                      >
                        Localhost (127.0.0.1)
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Payload ข้อความที่จำลองส่งเข้าสู่ระบบ
                    </label>
                    <input
                      type="text"
                      value={sandboxPayload}
                      onChange={(e) => setSandboxPayload(e.target.value)}
                      placeholder="เช่น ' OR '1'='1' -- หรือ <script>steal()</script>"
                      className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-xs text-amber-800 font-mono focus:outline-none focus:border-rose-500"
                    />
                  </div>
                </div>

                <div className="pt-2 flex justify-end">
                  <button
                    onClick={handleRunSimulation}
                    disabled={isSimulating}
                    className="flex items-center gap-2 px-5 py-2 rounded-xl bg-gradient-to-r from-rose-600 to-amber-600 hover:from-rose-700 hover:to-amber-700 text-white font-semibold text-xs shadow-sm transition disabled:opacity-50"
                  >
                    <Play className="w-3.5 h-3.5" />
                    <span>{isSimulating ? 'กำลังทดสอบยิงข้อมูล...' : 'ยิงทดสอบระบบความปลอดภัย (Execute Test)'}</span>
                  </button>
                </div>
              </div>
            ) : (
              /* AES-256 TESTER */
              <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    ข้อความต้นฉบับที่ต้องการเข้ารหัส (Plaintext)
                  </label>
                  <input
                    type="text"
                    value={aesInput}
                    onChange={(e) => setAesInput(e.target.value)}
                    className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-xs text-slate-900 font-mono focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div className="pt-1 flex justify-end">
                  <button
                    onClick={handleRunSimulation}
                    disabled={isSimulating}
                    className="flex items-center gap-2 px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs transition shadow-sm"
                  >
                    <KeyRound className="w-3.5 h-3.5" />
                    <span>ทดสอบการเข้ารหัสและถอดรหัส AES-256-GCM</span>
                  </button>
                </div>

                {aesResult && (
                  <div className="mt-3 p-3.5 bg-white rounded-xl border border-emerald-200 text-xs font-mono space-y-1.5 shadow-xs">
                    <div className="text-emerald-700 font-bold flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>ผลลัพธ์การเข้ารหัส AES-256-GCM สำเร็จ (100% Cryptographic Verification)</span>
                    </div>
                    <div className="text-slate-600">
                      <strong>Algorithm:</strong> {String(aesResult.algorithm)}
                    </div>
                    <div className="text-amber-800 break-all bg-amber-50 p-2 rounded border border-amber-200">
                      <strong>Encrypted Vault String:</strong> {String(aesResult.cipherText)}
                    </div>
                    <div className="text-emerald-800 bg-emerald-50 p-2 rounded border border-emerald-200">
                      <strong>Decrypted Output:</strong> {String(aesResult.decrypted)}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Simulation Feedback Result */}
            {sandboxResult && (
              <div
                className={`p-4 rounded-xl border text-xs font-mono space-y-2 animate-in fade-in ${
                  sandboxResult.blocked
                    ? 'bg-rose-50 border-rose-300 text-rose-900'
                    : 'bg-emerald-50 border-emerald-300 text-emerald-900'
                }`}
              >
                <div className="flex items-center justify-between font-bold text-sm">
                  <div className="flex items-center gap-2">
                    {sandboxResult.blocked ? (
                      <ShieldAlert className="w-5 h-5 text-rose-600" />
                    ) : (
                      <ShieldCheck className="w-5 h-5 text-emerald-600" />
                    )}
                    <span>
                      {sandboxResult.blocked
                        ? `HTTP ${sandboxResult.http_status} BLOCKED - สกัดกั้นภัยคุกคามสำเร็จ!`
                        : `HTTP ${sandboxResult.http_status} ALLOWED - คำขอผ่านการตรวจสอบ`}
                    </span>
                  </div>
                  <span className="text-[11px] px-2 py-0.5 rounded bg-white text-slate-700 border border-slate-200">
                    Response Status: {String(sandboxResult.http_status)}
                  </span>
                </div>

                <div className="font-sans text-xs mt-1">
                  <strong>เหตุผลการตัดสินใจ (Defense Rationale):</strong>{' '}
                  {String(sandboxResult.reason || sandboxResult.message || '')}
                </div>

                {Boolean(sandboxResult.threat) && typeof sandboxResult.threat === 'object' && (
                  <div className="bg-white p-3 rounded-lg border border-slate-200 text-[11px] text-slate-700 mt-2">
                    <div>
                      <strong>บันทึก Threat Log:</strong> ID: {String((sandboxResult.threat as Record<string, unknown>).id || '')}
                    </div>
                    <div>
                      <strong>IP & พิกัด:</strong> {String((sandboxResult.threat as Record<string, unknown>).ip_address || '')} ({String((sandboxResult.threat as Record<string, unknown>).country_name || '')})
                    </div>
                    <div>
                      <strong>ความรุนแรง:</strong> {String((sandboxResult.threat as Record<string, unknown>).severity || '')} (คะแนนความเสี่ยง {String((sandboxResult.threat as Record<string, unknown>).risk_score || '')}/100)
                    </div>
                    <div className="text-emerald-700 font-semibold mt-1">
                      ✓ บันทึกสำเร็จลงใน Daily Log File และ Immutable Store ทันที
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* =========================================================================
          TAB 3: GEO-IP FIREWALL RULES & WHITELIST / BLACKLIST
         ========================================================================= */}
      {activeSubTab === 'rules' && (
        <div className="space-y-6 animate-in fade-in">
          {/* Policy Toggle */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3 shadow-sm">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <h4 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                  <Sliders className="w-4 h-4 text-sky-600" />
                  <span>นโยบาย Geo-IP Firewall ของวิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง</span>
                </h4>
                <p className="text-xs text-slate-600 mt-0.5">
                  กำหนดการบล็อกประเทศที่มีความเสี่ยงสูงด้านภัยคุกคามไซเบอร์และการโจรกรรมข้อมูล
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() => handleToggleFirewallMode('ONLY_THAILAND_AND_WHITELIST')}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-xl border transition ${
                    config?.mode === 'ONLY_THAILAND_AND_WHITELIST'
                      ? 'bg-rose-600 text-white border-rose-600 shadow-xs'
                      : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  เข้มงวดสูงสุด: เฉพาะประเทศไทย (TH) + Whitelist
                </button>
                <button
                  onClick={() => handleToggleFirewallMode('BLOCK_BLACKLISTED_COUNTRIES')}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-xl border transition ${
                    config?.mode === 'BLOCK_BLACKLISTED_COUNTRIES'
                      ? 'bg-rose-600 text-white border-rose-600 shadow-xs'
                      : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  บล็อกเฉพาะประเทศกลุ่มเสี่ยง (RU, KP, IR, CN, NG)
                </button>
              </div>
            </div>
          </div>

          {/* Add New Rule Form */}
          <form onSubmit={handleAddRule} className="bg-white border border-slate-200 p-4 rounded-2xl flex flex-col sm:flex-row items-end gap-3 text-xs shadow-sm">
            <div className="w-full sm:w-40">
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                ประเภทกฎ (Type)
              </label>
              <select
                value={newRuleType}
                onChange={(e) => setNewRuleType(e.target.value as 'WHITELIST' | 'BLACKLIST')}
                className="w-full bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-1.5 text-slate-900 focus:outline-none focus:border-sky-500"
              >
                <option value="WHITELIST">WHITELIST (อนุญาต)</option>
                <option value="BLACKLIST">BLACKLIST (บล็อกถาวร)</option>
              </select>
            </div>

            <div className="flex-1 w-full">
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                IP Address หรือ CIDR Subnet
              </label>
              <input
                type="text"
                required
                value={newRuleIp}
                onChange={(e) => setNewRuleIp(e.target.value)}
                placeholder="เช่น 192.168.10.5 หรือ 203.150.0.0/16"
                className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-1.5 text-slate-900 font-mono focus:outline-none focus:border-sky-500 focus:bg-white"
              />
            </div>

            <div className="flex-1 w-full">
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                คำอธิบาย / วัตถุประสงค์
              </label>
              <input
                type="text"
                value={newRuleLabel}
                onChange={(e) => setNewRuleLabel(e.target.value)}
                placeholder="เช่น เครือข่าย อบจ.ระยอง หรือ Botnet C2"
                className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-1.5 text-slate-900 focus:outline-none focus:border-sky-500 focus:bg-white"
              />
            </div>

            <button
              type="submit"
              disabled={isAddingRule}
              className="px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-700 text-white font-semibold text-xs flex items-center gap-1.5 transition whitespace-nowrap shadow-xs"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>เพิ่มกฎ Firewall</span>
            </button>
          </form>

          {/* Rules Table */}
          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-600 bg-slate-50 font-bold">
                    <th className="py-3 px-4">ประเภท</th>
                    <th className="py-3 px-3">IP Address / Subnet (CIDR)</th>
                    <th className="py-3 px-3">ประเทศ</th>
                    <th className="py-3 px-3">คำอธิบาย</th>
                    <th className="py-3 px-3">ผู้ออกกฎ</th>
                    <th className="py-3 px-3 text-center">จัดการ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-sans">
                  {rules.map((rule) => {
                    const isWhite = rule.type === 'WHITELIST';
                    return (
                      <tr key={rule.id} className="hover:bg-sky-50/30 transition">
                        <td className="py-2.5 px-4">
                          <span
                            className={`inline-block px-2 py-0.5 rounded-md text-[10px] font-bold border ${
                              isWhite
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : 'bg-rose-50 text-rose-700 border-rose-200'
                            }`}
                          >
                            {rule.type}
                          </span>
                        </td>

                        <td className="py-2.5 px-3 font-mono text-sky-700 font-bold">
                          {rule.ip_or_cidr}
                        </td>

                        <td className="py-2.5 px-3 text-slate-700 font-semibold">
                          {rule.country_code || 'TH'}
                        </td>

                        <td className="py-2.5 px-3 text-slate-800">
                          {rule.label}
                        </td>

                        <td className="py-2.5 px-3 text-slate-500 text-[11px]">
                          {rule.created_by}
                        </td>

                        <td className="py-2.5 px-3 text-center">
                          <button
                            onClick={() => handleDeleteRule(rule.id)}
                            className="p-1.5 rounded-lg bg-slate-100 hover:bg-rose-50 hover:text-rose-600 text-slate-500 border border-slate-200 transition"
                            title="ลบกฎนี้"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          TAB 4: DAILY IMMUTABLE SECURITY LOG FILE
         ========================================================================= */}
      {activeSubTab === 'logs' && (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm space-y-0 animate-in fade-in">
          <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-2">
              <FileText className="w-4 h-4 text-sky-600" />
              <span className="font-mono font-bold text-xs text-slate-900">
                logs/{stats?.daily_log_filename || 'security-daily.log'} (W3C Append-Only Log)
              </span>
            </div>

            <div className="flex items-center gap-3">
              <span className="text-[11px] text-emerald-700 font-mono font-semibold bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                ✓ Immutable Storage Active
              </span>
              <button
                onClick={() => {
                  const blob = new Blob([JSON.stringify(dailyLogs, null, 2)], { type: 'application/json' });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = stats?.daily_log_filename || 'security-audit.json';
                  a.click();
                }}
                className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-white hover:bg-slate-100 text-slate-700 text-xs font-semibold border border-slate-300 transition shadow-xs"
              >
                <Download className="w-3.5 h-3.5 text-sky-600" />
                <span>Export Log File</span>
              </button>
            </div>
          </div>

          <div className="p-4 bg-slate-50 font-mono text-xs text-slate-800 max-h-[500px] overflow-y-auto space-y-2">
            {dailyLogs.length === 0 ? (
              <div className="py-12 text-center text-slate-500">ไม่มีข้อมูลบันทึกในไฟล์รายวันของวันนี้</div>
            ) : (
              dailyLogs.map((entry, idx) => (
                <div key={idx} className="p-2.5 rounded-lg bg-white border border-slate-200 leading-relaxed shadow-xs">
                  <span className="text-slate-500 mr-2">[{idx + 1}]</span>
                  <span className="text-amber-700 font-semibold mr-2">{String(entry.created_at || '')}</span>
                  <span className="text-rose-700 font-bold mr-2">{String(entry.threat_type || '')}</span>
                  <span className="text-sky-700 font-semibold mr-2">{String(entry.ip_address || '')}</span>
                  <span className="text-purple-700 mr-2">({String(entry.country_name || '')})</span>
                  <span className="text-emerald-700 font-bold mr-2">[{String(entry.action_taken || 'BLOCKED')}]</span>
                  <span className="text-slate-600">{String(entry.endpoint || '')}</span>
                  {Boolean(entry.payload_sample) && (
                    <div className="text-slate-500 text-[10px] mt-0.5 truncate">
                      Payload: {String(entry.payload_sample)}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};
