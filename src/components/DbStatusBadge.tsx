/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Real-time Supabase Direct Connection Status Badge
 * Connects directly from browser using @supabase/supabase-js (VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY)
 */

import React, { useState, useEffect, useCallback } from 'react';
import {
  Database,
  RefreshCw,
  ChevronUp,
  ChevronDown,
  CheckCircle2,
  AlertTriangle,
  HardDrive,
  ShieldCheck
} from 'lucide-react';
import {
  fetchSupabaseHealth,
  type SupabaseHealthStatus
} from '../services/supabaseApiBridge.ts';

export const DbStatusBadge: React.FC = () => {
  const [health, setHealth] = useState<SupabaseHealthStatus | null>(null);
  const [checking, setChecking] = useState<boolean>(true);
  const [expanded, setExpanded] = useState<boolean>(false);

  const checkHealth = useCallback(async () => {
    setChecking(true);
    try {
      const data = await fetchSupabaseHealth();
      setHealth(data);
    } catch (err) {
      setHealth({
        configured: false,
        connected: false,
        supabaseUrl: '',
        tableCounts: {},
        error: err instanceof Error ? err.message : 'ไม่สามารถเชื่อมต่อ Supabase ได้',
        checkedAt: new Date().toISOString()
      });
    } finally {
      setChecking(false);
    }
  }, []);

  useEffect(() => {
    checkHealth();
    const timer = window.setInterval(checkHealth, 30000);
    return () => window.clearInterval(timer);
  }, [checkHealth]);

  const isConnected = Boolean(health?.connected);
  const counts = health?.tableCounts || {};
  let hostLabel = 'ยังไม่ได้ระบุ';
  if (health?.supabaseUrl) {
    try {
      hostLabel = new URL(health.supabaseUrl).hostname;
    } catch {
      hostLabel = health.supabaseUrl;
    }
  }

  return (
    <div className="fixed bottom-2 right-2 sm:bottom-4 sm:right-4 z-40 max-w-[calc(100vw-1rem)] sm:max-w-sm select-none print:hidden">
      {/* Expanded Diagnostic Panel */}
      {expanded && (
        <div className="mb-2 bg-white border border-slate-200 rounded-2xl shadow-2xl p-3.5 sm:p-4 w-[calc(100vw-1rem)] max-w-96 sm:w-96 text-xs text-slate-700 space-y-3">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
            <div className="flex items-center gap-2 min-w-0">
              <Database className={`w-4 h-4 shrink-0 ${isConnected ? 'text-emerald-600' : 'text-rose-600'}`} />
              <span className="font-bold text-slate-900 truncate">สถานะการเชื่อมต่อ Supabase โดยตรง</span>
            </div>
            <button
              type="button"
              onClick={checkHealth}
              disabled={checking}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-100 hover:bg-sky-50 text-slate-700 hover:text-sky-700 font-semibold transition shrink-0"
              title="ตรวจสอบการเชื่อมต่อใหม่"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${checking ? 'animate-spin' : ''}`} />
              <span>รีเฟรช</span>
            </button>
          </div>

          <div className="space-y-1.5 bg-slate-50 rounded-xl p-3 border border-slate-200">
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-500">โหมดการทำงาน:</span>
              <span className={`font-bold font-mono truncate ${isConnected ? 'text-emerald-700' : 'text-rose-700'}`}>
                {isConnected ? 'SUPABASE_CLIENT_DIRECT' : 'SUPABASE_DISCONNECTED'}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-500 shrink-0">โฮสต์ Supabase:</span>
              <span className="font-mono font-semibold text-slate-800 truncate">
                {hostLabel}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-500">การเชื่อมต่อ:</span>
              <span className={`font-bold ${isConnected ? 'text-emerald-700' : 'text-amber-700'}`}>
                {isConnected ? 'Connected to Supabase' : 'รอการตั้งค่า Environment'}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-500">SDK ที่ใช้งาน:</span>
              <span className="inline-flex items-center gap-1 font-semibold text-sky-700">
                <HardDrive className="w-3.5 h-3.5" />
                @supabase/supabase-js
              </span>
            </div>
          </div>

          {isConnected ? (
            <div>
              <div className="text-[11px] font-bold text-slate-600 mb-1.5 flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                <span>ข้อมูลจริงบน Supabase (Frontend Direct)</span>
              </div>
              <div className="grid grid-cols-3 gap-1.5 text-center tabular-nums">
                <div className="bg-sky-50 border border-sky-200 rounded-lg py-1.5 px-1">
                  <div className="text-[10px] text-slate-500">ผู้ใช้งาน</div>
                  <div className="font-bold text-sky-800 font-mono">{counts.users ?? 0}</div>
                </div>
                <div className="bg-emerald-50 border border-emerald-200 rounded-lg py-1.5 px-1">
                  <div className="text-[10px] text-slate-500">กลุ่มงาน</div>
                  <div className="font-bold text-emerald-800 font-mono">{counts.departments ?? 0}</div>
                </div>
                <div className="bg-amber-50 border border-amber-200 rounded-lg py-1.5 px-1">
                  <div className="text-[10px] text-slate-500">โมดูลงาน</div>
                  <div className="font-bold text-amber-800 font-mono">{counts.system_modules ?? 0}</div>
                </div>
                <div className="bg-slate-50 border border-slate-200 rounded-lg py-1.5 px-1">
                  <div className="text-[10px] text-slate-500">งาน (Tasks)</div>
                  <div className="font-bold text-slate-800 font-mono">{counts.tasks ?? 0}</div>
                </div>
                <div className="bg-slate-50 border border-slate-200 rounded-lg py-1.5 px-1">
                  <div className="text-[10px] text-slate-500">เอกสาร</div>
                  <div className="font-bold text-slate-800 font-mono">{counts.documents ?? 0}</div>
                </div>
                <div className="bg-slate-50 border border-slate-200 rounded-lg py-1.5 px-1">
                  <div className="text-[10px] text-slate-500">เสาห้องสมุด</div>
                  <div className="font-bold text-slate-800 font-mono">{counts.gate_devices ?? 0}</div>
                </div>
              </div>
            </div>
          ) : (
            <div className="p-2.5 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 text-[11px] break-words">
              <strong>สาเหตุ:</strong> {health?.error || 'กรุณาตั้งค่า VITE_SUPABASE_URL และ VITE_SUPABASE_ANON_KEY'}
            </div>
          )}
        </div>
      )}

      {/* Compact Corner Status Trigger */}
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className={`flex items-center gap-1.5 sm:gap-2 px-2.5 py-1.5 sm:px-3.5 sm:py-2 rounded-xl border shadow-lg text-xs font-bold transition whitespace-nowrap cursor-pointer ${
          checking && !health
            ? 'bg-white border-slate-300 text-slate-700'
            : isConnected
              ? 'bg-white/95 backdrop-blur-md border-emerald-300 text-emerald-800 hover:bg-emerald-50 shadow-emerald-900/10'
              : 'bg-rose-50/95 backdrop-blur-md border-rose-300 text-rose-800 hover:bg-rose-100 shadow-rose-900/10'
        }`}
        title="คลิกเพื่อดูรายละเอียดการเชื่อมต่อ Supabase"
      >
        {checking && !health ? (
          <RefreshCw className="w-3.5 h-3.5 sm:w-4 sm:h-4 animate-spin text-sky-600 shrink-0" />
        ) : isConnected ? (
          <CheckCircle2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-emerald-600 shrink-0" />
        ) : (
          <AlertTriangle className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-rose-600 shrink-0" />
        )}
        <span className="sm:hidden text-[11px]">
          {checking && !health ? 'Supabase...' : isConnected ? 'Supabase' : 'Offline'}
        </span>
        <span className="hidden sm:inline">
          {checking && !health
            ? 'กำลังเชื่อมต่อ Supabase...'
            : isConnected
              ? 'Connected to Supabase'
              : 'Supabase Disconnected'}
        </span>
        {isConnected && typeof counts.gate_devices === 'number' && (
          <span className="hidden sm:inline-block px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 font-mono text-[11px] tabular-nums">
            {counts.users ?? 0}u / {counts.gate_devices}g
          </span>
        )}
        {expanded ? (
          <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
        ) : (
          <ChevronUp className="w-3.5 h-3.5 text-slate-400 shrink-0" />
        )}
      </button>
    </div>
  );
};
