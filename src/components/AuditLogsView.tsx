/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { SystemAuditLog, AuditSeverity } from '../types/schema.ts';
import { ShieldCheck, Lock, Search, FileCode } from 'lucide-react';

interface AuditLogsViewProps {
  logs: SystemAuditLog[];
}

export const AuditLogsView: React.FC<AuditLogsViewProps> = ({ logs }) => {
  const [search, setSearch] = useState('');
  const [severityFilter, setSeverityFilter] = useState<string>('ALL');
  const [selectedLog, setSelectedLog] = useState<SystemAuditLog | null>(null);

  const filteredLogs = logs.filter((log) => {
    const matchesSearch =
      log.action.toLowerCase().includes(search.toLowerCase()) ||
      log.user_name.toLowerCase().includes(search.toLowerCase()) ||
      log.target_id.toLowerCase().includes(search.toLowerCase());
    const matchesSeverity = severityFilter === 'ALL' || log.severity === severityFilter;
    return matchesSearch && matchesSeverity;
  });

  const getSeverityBadge = (sev: AuditSeverity) => {
    switch (sev) {
      case 'CRITICAL':
        return 'bg-rose-50 text-rose-700 border-rose-200';
      case 'WARNING':
        return 'bg-amber-50 text-amber-800 border-amber-200';
      default:
        return 'bg-sky-50 text-sky-700 border-sky-200';
    }
  };

  return (
    <div className="space-y-6">
      {/* Overview Banner */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 shadow-sm">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-md text-[10px] font-bold tracking-wider uppercase bg-purple-50 text-purple-700 border border-purple-200 flex items-center gap-1">
              <Lock className="w-3 h-3 text-purple-600" />
              <span>Immutable Ledger • ห้ามลบ/แก้ไข</span>
            </span>
            <span className="text-xs text-slate-500 font-mono">Table: system_audit_logs</span>
          </div>
          <h3 className="text-base font-bold text-slate-900 mt-1.5">
            บันทึกประวัติการทำงานและความปลอดภัย (System Audit Logs)
          </h3>
          <p className="text-xs text-slate-600 mt-0.5 max-w-2xl leading-relaxed">
            บันทึกทุกการเคลื่อนไหวของการโยกย้ายโมดูลข้ามกลุ่มงาน, การปรับปรุงสิทธิ์, การออกคำสั่งราชการ, IP Address, และ User-Agent อย่างโปร่งใส ตรวจสอบย้อนหลังได้ 100%
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs bg-emerald-50 px-3.5 py-2 rounded-xl border border-emerald-200 text-emerald-800 font-semibold">
          <ShieldCheck className="w-4 h-4 text-emerald-600" />
          <span>บันทึกแบบ Append-Only (ไม่รองรับคำสั่ง DELETE/UPDATE)</span>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200 text-xs shadow-sm">
        <div className="flex items-center gap-2 bg-slate-50 px-3 py-1.5 rounded-lg border border-slate-300 flex-1 max-w-md focus-within:border-sky-500 focus-within:bg-white transition">
          <Search className="w-3.5 h-3.5 text-slate-400" />
          <input
            type="text"
            placeholder="ค้นหาชื่อผู้กระทำ, แอ็กชัน, รหัสเป้าหมาย..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-transparent text-slate-900 placeholder-slate-400 focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-2">
          <span className="text-slate-600 font-semibold">ระดับความรุนแรง:</span>
          <select
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value)}
            className="bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-1.5 text-slate-800 focus:outline-none focus:border-sky-500"
          >
            <option value="ALL">ทั้งหมด ({logs.length})</option>
            <option value="INFO">INFO (ทั่วไป)</option>
            <option value="WARNING">WARNING (แจ้งเตือน)</option>
            <option value="CRITICAL">CRITICAL (วิกฤต)</option>
          </select>
        </div>
      </div>

      {/* Audit Log Table */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-slate-600 bg-slate-50">
                <th className="py-3 px-4 font-bold">วัน-เวลา (Timestamp)</th>
                <th className="py-3 px-4 font-bold">การกระทำ (Action)</th>
                <th className="py-3 px-4 font-bold">ผู้ดำเนินการ (User / Role)</th>
                <th className="py-3 px-4 font-bold">ประเภทเป้าหมาย / รหัส</th>
                <th className="py-3 px-4 font-bold">IP Address</th>
                <th className="py-3 px-4 font-bold">ความรุนแรง</th>
                <th className="py-3 px-4 font-bold text-center">รายละเอียด</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-mono text-[11px]">
              {filteredLogs.map((log) => (
                <tr key={log.id} className="hover:bg-sky-50/30 transition font-sans">
                  <td className="py-3 px-4 font-mono text-slate-500 whitespace-nowrap">
                    {new Date(log.created_at).toLocaleString('th-TH')}
                  </td>

                  <td className="py-3 px-4 font-mono font-bold text-sky-700">
                    {log.action}
                  </td>

                  <td className="py-3 px-4">
                    <div className="font-semibold text-slate-900 text-xs">{log.user_name}</div>
                    <span className="text-[10px] text-amber-700 font-mono font-semibold">{log.user_role}</span>
                  </td>

                  <td className="py-3 px-4 font-mono">
                    <span className="text-slate-800 block font-semibold">{log.target_type}</span>
                    <span className="text-slate-500 text-[10px]">{log.target_id}</span>
                  </td>

                  <td className="py-3 px-4 font-mono text-slate-600">
                    {log.ip_address}
                  </td>

                  <td className="py-3 px-4">
                    <span className={`inline-block px-2 py-0.5 rounded-md text-[10px] font-sans font-bold border ${getSeverityBadge(log.severity)}`}>
                      {log.severity}
                    </span>
                  </td>

                  <td className="py-3 px-4 text-center">
                    <button
                      onClick={() => setSelectedLog(log)}
                      className="p-1.5 rounded-lg bg-slate-100 hover:bg-sky-50 text-sky-700 border border-slate-200 transition"
                      title="ดู JSON Details"
                    >
                      <FileCode className="w-3.5 h-3.5 text-sky-600" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Audit Detail Modal */}
      {selectedLog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-lg p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div>
                <h4 className="font-bold text-slate-900 text-sm">
                  Audit Details: {selectedLog.action}
                </h4>
                <p className="text-xs text-slate-500 font-mono">Log ID: {selectedLog.id}</p>
              </div>
              <button
                onClick={() => setSelectedLog(null)}
                className="text-slate-600 hover:text-slate-900 text-xs px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 border border-slate-200 font-semibold transition"
              >
                ปิด
              </button>
            </div>

            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 font-mono text-xs text-sky-800 overflow-x-auto max-h-72">
              <pre>{JSON.stringify(selectedLog.details, null, 2)}</pre>
            </div>

            <div className="text-[11px] text-slate-500 flex items-center justify-between font-mono">
              <span>Timestamp: {new Date(selectedLog.created_at).toISOString()}</span>
              <span className="text-purple-700 font-bold">is_immutable: TRUE</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
