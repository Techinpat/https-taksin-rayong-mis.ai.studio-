/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * UI Helpers, Charts (Hourly Today & 7-Day History) และ Real-time Event Feed
 * สำหรับโมดูลประตูห้องสมุดอัจฉริยะ (RFID Security Gate + Flap Gate)
 */

import React, { useMemo } from 'react';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  BarChart3,
  CheckCircle2,
  Clock,
  ShieldAlert,
  UserCheck,
  UserX
} from 'lucide-react';
import type { GateEventRecord, GateEventType } from '../../services/libraryGateService.ts';

export function getEventTypeMeta(eventType: GateEventType): {
  label: string;
  badgeClass: string;
  dotColor: string;
} {
  switch (eventType) {
    case 'IN':
      return {
        label: 'เข้าห้องสมุด (IN)',
        badgeClass: 'bg-sky-50 text-sky-800 border-sky-200',
        dotColor: 'text-sky-600'
      };
    case 'OUT':
      return {
        label: 'ออกห้องสมุด (OUT)',
        badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
        dotColor: 'text-slate-600'
      };
    case 'PASS':
      return {
        label: 'หนังสือผ่านปกติ (PASS)',
        badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
        dotColor: 'text-emerald-600'
      };
    case 'ALARM':
      return {
        label: 'แจ้งเตือนยังไม่ยืม (ALARM)',
        badgeClass: 'bg-rose-50 text-rose-800 border-rose-200',
        dotColor: 'text-rose-600'
      };
    case 'MEMBER_ALLOW':
      return {
        label: 'อนุญาตผ่านประตู (ALLOW)',
        badgeClass: 'bg-teal-50 text-teal-800 border-teal-200',
        dotColor: 'text-teal-600'
      };
    case 'MEMBER_DENY':
    default:
      return {
        label: 'ปฏิเสธการผ่าน (DENY)',
        badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
        dotColor: 'text-amber-600'
      };
  }
}

export function renderEventTypeIcon(eventType: GateEventType) {
  switch (eventType) {
    case 'IN':
      return <ArrowDownLeft className="w-3.5 h-3.5 text-sky-600 shrink-0" />;
    case 'OUT':
      return <ArrowUpRight className="w-3.5 h-3.5 text-slate-600 shrink-0" />;
    case 'PASS':
      return <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />;
    case 'ALARM':
      return <AlertTriangle className="w-3.5 h-3.5 text-rose-600 shrink-0" />;
    case 'MEMBER_ALLOW':
      return <UserCheck className="w-3.5 h-3.5 text-teal-600 shrink-0" />;
    case 'MEMBER_DENY':
    default:
      return <UserX className="w-3.5 h-3.5 text-amber-600 shrink-0" />;
  }
}

export function formatThaiDateTime(isoString?: string | null): string {
  if (!isoString) return '-';
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return String(isoString);
  return d.toLocaleString('th-TH', {
    day: '2-digit',
    month: 'short',
    year: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  });
}

function toBangkokDateKey(dateInput: Date | string = new Date()): string {
  const d = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  if (Number.isNaN(d.getTime())) {
    return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Bangkok' });
  }
  return d.toLocaleDateString('en-CA', { timeZone: 'Asia/Bangkok' });
}

function getBangkokHour(dateInput: Date | string): number {
  const d = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  if (Number.isNaN(d.getTime())) return 0;
  const hourStr = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Bangkok',
    hour: '2-digit',
    hour12: false
  }).format(d);
  const parsed = Number(hourStr);
  return Number.isFinite(parsed) ? parsed % 24 : 0;
}

export const LibraryGateTrafficCharts: React.FC<{
  events7Days: GateEventRecord[];
  isLoading: boolean;
}> = ({ events7Days, isLoading }) => {
  // Strictly keep hooks at the top
  const hourlyStats = useMemo(() => {
    const todayKey = toBangkokDateKey();
    const hours = Array.from({ length: 12 }, (_, idx) => {
      const hour = idx + 7; // 07:00 - 18:00
      return {
        hour,
        label: `${String(hour).padStart(2, '0')}:00`,
        inCount: 0,
        outCount: 0,
        alarmCount: 0
      };
    });

    for (const ev of events7Days) {
      if (toBangkokDateKey(ev.created_at) !== todayKey) continue;
      const h = getBangkokHour(ev.created_at);
      const slot = hours.find((item) => item.hour === h);
      if (!slot) continue;
      if (ev.event_type === 'IN' || ev.event_type === 'MEMBER_ALLOW') slot.inCount += 1;
      if (ev.event_type === 'OUT') slot.outCount += 1;
      if (ev.event_type === 'ALARM' || ev.event_type === 'MEMBER_DENY') slot.alarmCount += 1;
    }

    const maxVal = Math.max(
      1,
      ...hours.map((h) => Math.max(h.inCount, h.outCount, h.alarmCount))
    );
    return { hours, maxVal };
  }, [events7Days]);

  const daily7Stats = useMemo(() => {
    const days: Array<{
      dateKey: string;
      shortLabel: string;
      visits: number;
      alarms: number;
    }> = [];
    const now = new Date();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
      const dateKey = toBangkokDateKey(d);
      const shortLabel = d.toLocaleDateString('th-TH', {
        timeZone: 'Asia/Bangkok',
        day: 'numeric',
        month: 'short'
      });
      days.push({ dateKey, shortLabel, visits: 0, alarms: 0 });
    }

    const byKey = new Map(days.map((d) => [d.dateKey, d]));
    for (const ev of events7Days) {
      const key = toBangkokDateKey(ev.created_at);
      const target = byKey.get(key);
      if (!target) continue;
      if (ev.event_type === 'IN' || ev.event_type === 'MEMBER_ALLOW') target.visits += 1;
      if (ev.event_type === 'ALARM' || ev.event_type === 'MEMBER_DENY') target.alarms += 1;
    }

    const maxVisits = Math.max(1, ...days.map((d) => d.visits + d.alarms));
    return { days, maxVisits };
  }, [events7Days]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      {/* Hourly Today Chart */}
      <div className="bg-white rounded-xl border border-slate-200 p-5">
        <div className="flex items-center justify-between gap-2 mb-4">
          <div>
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#0F2C59]" />
              สถิติผู้ใช้บริการรายชั่วโมง (วันนี้ 07:00 – 18:00 น.)
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              แสดงยอดเข้า-ออกและแจ้งเตือนแยกตามช่วงเวลาในวันนี้
            </p>
          </div>
          <div className="flex items-center gap-3 text-[11px] text-slate-600 shrink-0">
            <span className="flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-xs bg-[#0F2C59] inline-block" /> เข้า
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-xs bg-slate-400 inline-block" /> ออก
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-xs bg-rose-600 inline-block" /> แจ้งเตือน
            </span>
          </div>
        </div>

        {isLoading ? (
          <div className="h-44 bg-slate-50 rounded-lg animate-pulse" />
        ) : (
          <div className="h-44 flex items-end justify-between gap-1.5 pt-4 border-b border-slate-200 pb-2">
            {hourlyStats.hours.map((slot) => {
              const inPct = Math.round((slot.inCount / hourlyStats.maxVal) * 100);
              const outPct = Math.round((slot.outCount / hourlyStats.maxVal) * 100);
              const alarmPct = Math.round((slot.alarmCount / hourlyStats.maxVal) * 100);
              return (
                <div
                  key={slot.hour}
                  className="flex-1 flex flex-col items-center justify-end h-full group"
                  title={`${slot.label} น. | เข้า ${slot.inCount} · ออก ${slot.outCount} · แจ้งเตือน ${slot.alarmCount}`}
                >
                  <div className="w-full flex items-end justify-center gap-0.5 h-32">
                    <div
                      className="w-2 sm:w-2.5 bg-[#0F2C59] rounded-t-xs transition-all"
                      style={{ height: `${slot.inCount > 0 ? Math.max(8, inPct) : 2}%` }}
                    />
                    <div
                      className="w-2 sm:w-2.5 bg-slate-400 rounded-t-xs transition-all"
                      style={{ height: `${slot.outCount > 0 ? Math.max(8, outPct) : 2}%` }}
                    />
                    {slot.alarmCount > 0 && (
                      <div
                        className="w-1.5 bg-rose-600 rounded-t-xs"
                        style={{ height: `${Math.max(10, alarmPct)}%` }}
                      />
                    )}
                  </div>
                  <span className="text-[10px] text-slate-500 tabular-nums mt-1.5">
                    {String(slot.hour).padStart(2, '0')}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 7-Day History Chart */}
      <div className="bg-white rounded-xl border border-slate-200 p-5">
        <div className="flex items-center justify-between gap-2 mb-4">
          <div>
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-[#8B1E1E]" />
              สถิติผู้เข้าใช้บริการห้องสมุดย้อนหลัง 7 วัน
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              ข้อมูลสะสมจากเสาตรวจจับและประตูบานกั้น (gate_events)
            </p>
          </div>
          <span className="text-xs text-slate-500 tabular-nums">7 วันล่าสุด</span>
        </div>

        {isLoading ? (
          <div className="h-44 bg-slate-50 rounded-lg animate-pulse" />
        ) : (
          <div className="h-44 flex items-end justify-between gap-2 pt-4 border-b border-slate-200 pb-2">
            {daily7Stats.days.map((d) => {
              const visitPct = Math.round((d.visits / daily7Stats.maxVisits) * 100);
              const alarmPct = Math.round((d.alarms / daily7Stats.maxVisits) * 100);
              return (
                <div
                  key={d.dateKey}
                  className="flex-1 flex flex-col items-center justify-end h-full"
                  title={`${d.shortLabel}: เข้าใช้ ${d.visits} ครั้ง · แจ้งเตือน ${d.alarms} ครั้ง`}
                >
                  <span className="text-[11px] font-semibold text-slate-700 tabular-nums mb-1">
                    {d.visits}
                  </span>
                  <div className="w-full max-w-[36px] flex flex-col justify-end h-28 bg-slate-100 rounded-t-md overflow-hidden">
                    {d.alarms > 0 && (
                      <div
                        className="w-full bg-rose-600"
                        style={{ height: `${Math.max(8, alarmPct)}%` }}
                      />
                    )}
                    <div
                      className="w-full bg-[#8B1E1E] transition-all"
                      style={{ height: `${d.visits > 0 ? Math.max(10, visitPct) : 3}%` }}
                    />
                  </div>
                  <span className="text-[10px] text-slate-600 mt-1.5 whitespace-nowrap">
                    {d.shortLabel}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export const LibraryGateRealtimeFeed: React.FC<{
  events: GateEventRecord[];
  isLoading: boolean;
}> = ({ events, isLoading }) => {
  return (
    <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
      <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-slate-900">
            ฟีดเหตุการณ์ประตูห้องสมุดล่าสุดแบบ Real-time
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            แสดง 30 รายการล่าสุดจาก SGT10001 และ FGT10001 (อัปเดตอัตโนมัติ)
          </p>
        </div>
        <span className="text-xs font-medium text-slate-500 tabular-nums">
          {events.length} รายการ
        </span>
      </div>

      {isLoading ? (
        <div className="p-5 space-y-2.5">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-10 bg-slate-100 rounded-lg animate-pulse" />
          ))}
        </div>
      ) : events.length === 0 ? (
        <div className="p-8 text-center text-sm text-slate-500">
          ยังไม่มีข้อมูลเหตุการณ์จากประตูห้องสมุดในระบบ
        </div>
      ) : (
        <div className="divide-y divide-slate-100 max-h-[420px] overflow-y-auto">
          {events.slice(0, 30).map((ev) => {
            const meta = getEventTypeMeta(ev.event_type);
            return (
              <div
                key={ev.id}
                className="px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-slate-50/80 transition-colors"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div className="mt-0.5">{renderEventTypeIcon(ev.event_type)}</div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[11px] font-semibold whitespace-nowrap ${meta.badgeClass}`}
                      >
                        {meta.label}
                      </span>
                      <span className="text-xs font-mono font-semibold text-slate-700">
                        {ev.gate_name}
                      </span>
                      {ev.barcode_or_card && (
                        <span className="text-xs font-mono font-bold text-[#0F2C59] bg-slate-100 px-2 py-0.5 rounded tabular-nums">
                          #{ev.barcode_or_card}
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-700 mt-1 truncate">
                      {ev.item_title ||
                        (ev.event_type === 'IN'
                          ? 'ผู้ใช้งานเดินเข้าห้องสมุด'
                          : ev.event_type === 'OUT'
                          ? 'ผู้ใช้งานเดินออกจากห้องสมุด'
                          : 'เหตุการณ์จากอุปกรณ์ประตู')}
                    </div>
                  </div>
                </div>

                <div className="text-xs text-slate-500 tabular-nums whitespace-nowrap shrink-0 pl-6 sm:pl-0">
                  {formatThaiDateTime(ev.created_at)}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export const LiveGateAlertBanner: React.FC<{
  event: GateEventRecord;
  canMute: boolean;
  isSubmitting: boolean;
  onMuteNow: (gateName: string) => void;
  onDismiss: () => void;
}> = ({ event, canMute, isSubmitting, onMuteNow, onDismiss }) => {
  const isAlarm = event.event_type === 'ALARM';
  return (
    <div
      role="alert"
      className={`rounded-xl border p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 ${
        isAlarm
          ? 'bg-rose-50 border-rose-300 text-rose-950'
          : 'bg-amber-50 border-amber-300 text-amber-950'
      }`}
    >
      <div className="flex items-start gap-3">
        <div
          className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${
            isAlarm ? 'bg-rose-600 text-white' : 'bg-amber-600 text-white'
          }`}
        >
          <ShieldAlert className="w-5 h-5" />
        </div>
        <div>
          <div className="text-sm font-bold">
            {isAlarm
              ? 'แจ้งเตือนด่วน: ตรวจพบหนังสือที่ยังไม่ทำรายการยืมผ่านเสา RFID'
              : 'แจ้งเตือนประตูบานกั้น: ปฏิเสธการสแกนบัตรสมาชิก (MEMBER_DENY)'}
          </div>
          <div className="text-xs mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
            <span>
              อุปกรณ์: <strong className="font-mono">{event.gate_name}</strong>
            </span>
            {event.barcode_or_card && (
              <span>
                รหัสบาร์โค้ด/บัตร:{' '}
                <strong className="font-mono tabular-nums underline">{event.barcode_or_card}</strong>
              </span>
            )}
            <span>รายการ: {event.item_title || '-'}</span>
            <span className="tabular-nums">เวลา: {formatThaiDateTime(event.created_at)}</span>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {canMute && (
          <button
            type="button"
            disabled={isSubmitting}
            onClick={() => onMuteNow(event.gate_name || 'SGT10001')}
            className="px-4 py-2 rounded-lg bg-rose-700 hover:bg-rose-800 text-white text-xs font-bold transition whitespace-nowrap disabled:opacity-60 cursor-pointer"
          >
            ปิดเสียงเตือน (MUTE)
          </button>
        )}
        <button
          type="button"
          onClick={onDismiss}
          className="px-3 py-2 rounded-lg bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-semibold transition whitespace-nowrap cursor-pointer"
        >
          รับทราบ
        </button>
      </div>
    </div>
  );
};
