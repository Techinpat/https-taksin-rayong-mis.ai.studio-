/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Top Header Smart Notification Bell + Popover (กล่องข้อความแจ้งเตือนสถานะการดำเนินงาน)
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Bell,
  CheckCircle2,
  AlertTriangle,
  BarChart3,
  Send,
  ArrowUpRight,
  RefreshCw,
  Check,
  Clock,
  Users
} from 'lucide-react';
import { AUTH_TOKEN_STORAGE_KEY } from '../../main.tsx';

export interface SmartNotificationBellProps {
  currentUserRole?: string;
  onOpenFullCenter: () => void;
  onNavigateToTab?: (tabId: string) => void;
  onShowToast?: (msg: string, type?: 'success' | 'error') => void;
}

interface EscalationStep {
  level: 1 | 2 | 3;
  role_label: string;
  recipient_name: string;
  notified_at: string;
  status: 'NOTIFIED' | 'REPORTED_COMPLETE';
}

interface BellTaskItem {
  id: string;
  task_code: string;
  category_label: string;
  title: string;
  status: 'COMPLETED' | 'PENDING' | 'OVERDUE';
  department_id: string;
  department_name: string;
  assignee_name: string;
  department_head_name: string;
  super_admin_name: string;
  updated_at: string;
  completed_at: string | null;
  completed_by: string | null;
  related_menu_tab: string;
  escalation_chain: EscalationStep[];
}

interface BellDeptSummary {
  department_id: string;
  department_name: string;
  head_name: string;
  total: number;
  completed: number;
  pending_and_overdue: number;
  completion_rate: number;
}

interface BellSummaryPayload {
  tasks: BellTaskItem[];
  counts: {
    total: number;
    completed: number;
    pending: number;
    overdue: number;
    pending_and_overdue: number;
    completion_rate: number;
  };
  department_summary: BellDeptSummary[];
  can_export_external: boolean;
}

export const SMART_NOTIFICATIONS_UPDATED_EVENT = 'trct:smart-notifications-updated';

function getAuthHeaders(): HeadersInit {
  const token = typeof window !== 'undefined' ? window.localStorage.getItem(AUTH_TOKEN_STORAGE_KEY) : null;
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {})
  };
}

export const SmartNotificationBell: React.FC<SmartNotificationBellProps> = ({
  currentUserRole,
  onOpenFullCenter,
  onNavigateToTab,
  onShowToast
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [activeSubTab, setActiveSubTab] = useState<'PENDING' | 'COMPLETED' | 'SUMMARY'>('PENDING');
  const [summary, setSummary] = useState<BellSummaryPayload | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [completingId, setCompletingId] = useState<string | null>(null);
  const [isSendingLine, setIsSendingLine] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const isStaffEligible =
    currentUserRole &&
    currentUserRole !== 'STUDENT' &&
    currentUserRole !== 'PARENT';

  const loadSummary = useCallback(async () => {
    if (!isStaffEligible) return;
    setIsLoading(true);
    try {
      const res = await fetch('/api/smart-notifications/summary', {
        headers: getAuthHeaders(),
        credentials: 'include'
      });
      const json = await res.json();
      if (
        json?.success &&
        json.data &&
        typeof json.data === 'object' &&
        !Array.isArray(json.data) &&
        json.data.counts &&
        typeof json.data.counts === 'object'
      ) {
        setSummary(json.data);
      }
    } catch {
      // Silent network retry on next interaction
    } finally {
      setIsLoading(false);
    }
  }, [isStaffEligible]);

  useEffect(() => {
    loadSummary();
    const handleExternalSync = () => {
      loadSummary();
    };
    window.addEventListener(SMART_NOTIFICATIONS_UPDATED_EVENT, handleExternalSync);
    return () => {
      window.removeEventListener(SMART_NOTIFICATIONS_UPDATED_EVENT, handleExternalSync);
    };
  }, [loadSummary]);

  useEffect(() => {
    if (isOpen) {
      loadSummary();
    }
  }, [isOpen, loadSummary]);

  useEffect(() => {
    const onDocMouseDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocMouseDown);
    return () => document.removeEventListener('mousedown', onDocMouseDown);
  }, []);

  if (!isStaffEligible) {
    return null;
  }

  const pendingCount = summary?.counts?.pending_and_overdue ?? 0;
  const completedCount = summary?.counts?.completed ?? 0;

  const summaryTasks = Array.isArray(summary?.tasks) ? summary.tasks : [];
  const pendingItems = summaryTasks.filter((t) => t.status !== 'COMPLETED');
  const completedItems = summaryTasks.filter((t) => t.status === 'COMPLETED');

  const handleQuickComplete = async (task: BellTaskItem) => {
    setCompletingId(task.id);
    try {
      const res = await fetch(`/api/smart-notifications/${encodeURIComponent(task.id)}/complete`, {
        method: 'POST',
        headers: getAuthHeaders(),
        credentials: 'include',
        body: JSON.stringify({
          note: 'บันทึกดำเนินการเสร็จสิ้นจากกล่องแจ้งเตือนด่วน'
        })
      });
      const json = await res.json();
      if (json.success) {
        onShowToast?.(json.message || 'บันทึกดำเนินการเสร็จสิ้นแล้ว', 'success');
        await loadSummary();
        window.dispatchEvent(new CustomEvent(SMART_NOTIFICATIONS_UPDATED_EVENT));
      } else {
        onShowToast?.(json.error || 'ไม่สามารถบันทึกสถานะได้', 'error');
      }
    } catch {
      onShowToast?.('เกิดข้อผิดพลาดในการเชื่อมต่อเซิร์ฟเวอร์', 'error');
    } finally {
      setCompletingId(null);
    }
  };

  const handleQuickLineExport = async () => {
    setIsSendingLine(true);
    try {
      const res = await fetch('/api/smart-notifications/export', {
        method: 'POST',
        headers: getAuthHeaders(),
        credentials: 'include',
        body: JSON.stringify({
          channel: 'LINE',
          department_id: 'ALL'
        })
      });
      const json = await res.json();
      if (json.success && json.data) {
        if (navigator.clipboard && json.data.formatted_message) {
          await navigator.clipboard.writeText(json.data.formatted_message).catch(() => {});
        }
        onShowToast?.(
          json.data.delivery_mode === 'API_SENT'
            ? 'ส่งสรุปรายงานแจ้งเตือนเข้ากลุ่ม LINE ผู้บริหาร/หัวหน้ากลุ่มงานแล้ว'
            : 'จัดเตรียมและคัดลอกสรุปรายงานแจ้งเตือน LINE ลงคลิปบอร์ดแล้ว (พร้อมส่งเข้ากลุ่ม)',
          'success'
        );
        window.dispatchEvent(new CustomEvent(SMART_NOTIFICATIONS_UPDATED_EVENT));
      } else {
        onShowToast?.(json.error || 'ไม่สามารถส่งสรุปรายงานได้', 'error');
      }
    } catch {
      onShowToast?.('ไม่สามารถเชื่อมต่อระบบส่งสรุปรายงานได้', 'error');
    } finally {
      setIsSendingLine(false);
    }
  };

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className={`relative flex items-center justify-center w-9 h-9 rounded-xl border transition cursor-pointer ${
          isOpen
            ? 'bg-sky-50 border-sky-400 text-sky-700'
            : pendingCount > 0
            ? 'bg-amber-50/80 hover:bg-amber-100/80 border-amber-300 text-amber-800'
            : 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-700'
        }`}
        title="กล่องข้อความแจ้งเตือนสถานะการดำเนินงาน (Smart Notification Center)"
        aria-label="เปิดกล่องข้อความแจ้งเตือนสถานะการดำเนินงาน"
      >
        <Bell className="w-4 h-4" />
        {pendingCount > 0 && (
          <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 bg-rose-600 text-white text-[10px] font-bold rounded-full flex items-center justify-center tabular-nums shadow-xs">
            {pendingCount > 99 ? '99+' : pendingCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div className="fixed sm:absolute right-2 sm:right-0 top-14 sm:top-auto sm:mt-2 w-[calc(100vw-1rem)] max-w-[440px] sm:w-[440px] bg-white border border-slate-200 rounded-xl shadow-xl z-50 overflow-hidden">
          {/* Popover Header */}
          <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                แจ้งเตือนสถานะการดำเนินงาน
              </h3>
              <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                ค้างอยู่ {pendingCount} รายการ · เสร็จสิ้น {completedCount} รายการ
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={loadSummary}
                disabled={isLoading}
                className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-200/70 transition cursor-pointer"
                title="รีเฟรชข้อมูลแจ้งเตือน"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsOpen(false);
                  onOpenFullCenter();
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition whitespace-nowrap cursor-pointer"
              >
                <span>เปิดเต็มหน้าจอ</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* 3-Tab Segmented Switcher */}
          <div className="px-3 py-2 border-b border-slate-200 bg-white">
            <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => setActiveSubTab('PENDING')}
                className={`px-2 py-1.5 rounded-md text-xs font-semibold transition flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer ${
                  activeSubTab === 'PENDING'
                    ? 'bg-white text-rose-700 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <span>ค้างอยู่</span>
                <span className="tabular-nums">({pendingCount})</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveSubTab('COMPLETED')}
                className={`px-2 py-1.5 rounded-md text-xs font-semibold transition flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer ${
                  activeSubTab === 'COMPLETED'
                    ? 'bg-white text-emerald-700 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <span>เสร็จสิ้น</span>
                <span className="tabular-nums">({completedCount})</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveSubTab('SUMMARY')}
                className={`px-2 py-1.5 rounded-md text-xs font-semibold transition flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer ${
                  activeSubTab === 'SUMMARY'
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <span>สรุปภาพรวม</span>
              </button>
            </div>
          </div>

          {/* Content Area */}
          <div className="max-h-[380px] overflow-y-auto divide-y divide-slate-100">
            {activeSubTab === 'PENDING' && (
              <>
                {pendingItems.length === 0 ? (
                  <div className="px-6 py-10 text-center">
                    <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto mb-2" />
                    <p className="text-sm font-semibold text-slate-900">ไม่มีรายการงานค้าง</p>
                    <p className="text-xs text-slate-500 mt-1">
                      ทุกกลุ่มงานบันทึกข้อมูลการดำเนินงานครบถ้วนแล้ว
                    </p>
                  </div>
                ) : (
                  pendingItems.slice(0, 6).map((task) => {
                    const isOverdue = task.status === 'OVERDUE';
                    return (
                      <div key={task.id} className="px-4 py-3 hover:bg-slate-50/80 transition">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                              <span
                                className={`font-bold ${
                                  isOverdue ? 'text-rose-700' : 'text-amber-700'
                                }`}
                              >
                                {isOverdue ? 'เกินกำหนด' : 'รอดำเนินการ'}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className="truncate">{task.category_label}</span>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono tabular-nums">{task.task_code}</span>
                            </div>
                            <p className="text-xs font-bold text-slate-900 mt-1 leading-snug">
                              {task.title}
                            </p>
                            <div className="text-[11px] text-slate-600 mt-1 space-y-0.5">
                              <div>
                                {task.department_name} · ผู้รับผิดชอบ: <span className="font-semibold text-slate-800">{task.assignee_name}</span>
                              </div>
                              <div className="text-slate-500 flex items-center gap-1">
                                <Users className="w-3 h-3 shrink-0" />
                                <span className="truncate">
                                  แจ้งเตือน 3 ระดับ: {task.assignee_name} → {task.department_head_name} → แอดมินหลัก
                                </span>
                              </div>
                            </div>
                          </div>
                          {isOverdue ? (
                            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                          ) : (
                            <Clock className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                          )}
                        </div>

                        <div className="mt-2.5 flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => handleQuickComplete(task)}
                            disabled={completingId === task.id}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition disabled:opacity-50 whitespace-nowrap cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>
                              {completingId === task.id
                                ? 'กำลังบันทึก...'
                                : 'บันทึกดำเนินการเสร็จสิ้น'}
                            </span>
                          </button>
                          {onNavigateToTab && (
                            <button
                              type="button"
                              onClick={() => {
                                setIsOpen(false);
                                onNavigateToTab(task.related_menu_tab);
                              }}
                              className="text-xs font-semibold text-slate-600 hover:text-slate-900 hover:underline whitespace-nowrap cursor-pointer"
                            >
                              เปิดหน้างาน
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </>
            )}

            {activeSubTab === 'COMPLETED' && (
              <>
                {completedItems.length === 0 ? (
                  <div className="px-6 py-10 text-center text-xs text-slate-500">
                    ยังไม่มีรายการที่ดำเนินการเสร็จสิ้น
                  </div>
                ) : (
                  completedItems.slice(0, 6).map((task) => (
                    <div key={task.id} className="px-4 py-3 hover:bg-emerald-50/30 transition">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                            <span className="font-bold text-emerald-700">ดำเนินการเรียบร้อยแล้ว</span>
                            <span aria-hidden="true">·</span>
                            <span>{task.category_label}</span>
                          </div>
                          <p className="text-xs font-bold text-slate-900 mt-1 leading-snug">
                            {task.title}
                          </p>
                          <p className="text-[11px] text-slate-600 mt-1">
                            {task.department_name} · บันทึกโดย {task.completed_by || task.assignee_name}
                          </p>
                          <p className="text-[11px] text-emerald-700 mt-0.5">
                            รายงานผลแล้ว: หัวหน้ากลุ่มงาน ({task.department_head_name}) และแอดมินหลัก
                          </p>
                        </div>
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                      </div>
                    </div>
                  ))
                )}
              </>
            )}

            {activeSubTab === 'SUMMARY' && (
              <div className="p-4 space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-900 flex items-center gap-1.5">
                    <BarChart3 className="w-4 h-4 text-sky-600" />
                    ความคืบหน้าแยกตาม 5 กลุ่มงาน
                  </span>
                  <span className="font-mono font-bold text-emerald-700 tabular-nums">
                    รวมสำเร็จ {summary?.counts?.completion_rate ?? 0}%
                  </span>
                </div>
                <div className="space-y-2.5">
                  {(Array.isArray(summary?.department_summary) ? summary.department_summary : []).map((dept) => (
                    <div key={dept.department_id} className="space-y-1">
                      <div className="flex items-center justify-between text-xs gap-2">
                        <span className="font-semibold text-slate-800 truncate">
                          {dept.department_name}
                        </span>
                        <span className="text-[11px] font-mono text-slate-600 tabular-nums shrink-0">
                          เสร็จ {dept.completed}/{dept.total} · ค้าง {dept.pending_and_overdue}
                        </span>
                      </div>
                      <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${
                            dept.pending_and_overdue === 0 ? 'bg-emerald-600' : 'bg-amber-500'
                          }`}
                          style={{ width: `${dept.completion_rate}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Popover Footer */}
          <div className="px-4 py-2.5 border-t border-slate-200 bg-slate-50 flex items-center justify-between gap-2">
            {summary?.can_export_external ? (
              <button
                type="button"
                onClick={handleQuickLineExport}
                disabled={isSendingLine}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#06C755] hover:bg-[#05b34c] text-white text-xs font-bold transition disabled:opacity-50 whitespace-nowrap cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>
                  {isSendingLine ? 'กำลังส่ง...' : 'ส่งสรุปรายงานเข้า LINE'}
                </span>
              </button>
            ) : (
              <span className="text-[11px] text-slate-500">
                แจ้งเตือนสายบังคับบัญชา 3 ระดับ
              </span>
            )}
            <button
              type="button"
              onClick={() => {
                setIsOpen(false);
                onOpenFullCenter();
              }}
              className="text-xs font-bold text-sky-700 hover:text-sky-900 hover:underline whitespace-nowrap cursor-pointer"
            >
              ดูทั้งหมด ({summary?.counts?.total ?? 0}) →
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
