/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * โมดูล: ศูนย์เทคโนโลยีสารสนเทศ (IT & MIS Center)
 * - หน้าแสดงสถานะเซิร์ฟเวอร์และระบบสารสนเทศต่างๆ ของวิทยาลัยฯ (เชื่อมต่อตรวจสอบสถานะจริง)
 * - ระบบแจ้งขอรับบริการด้านไอที (ซ่อมคอมพิวเตอร์/อินเทอร์เน็ต/ขอรหัสผ่านอีเมลวิทยาลัยฯ/ระบบ MIS)
 * - ทะเบียนรหัสผ่านและลิงก์ระบบสารสนเทศภายใน
 */

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Server,
  Plus,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  Clock,
  ExternalLink,
  Copy,
  KeyRound,
  Wifi,
  Laptop,
  Mail,
  Shield,
  X
} from 'lucide-react';
import type { EnrichedAuthUser } from '../../App.tsx';

interface ServerStatusItem {
  id: string;
  name: string;
  host: string;
  status: 'ONLINE' | 'DEGRADED' | 'OFFLINE';
  latency_ms: number;
  uptime_label: string;
  detail: string;
  checked_at: string;
}

type ItTicketCategory =
  | 'COMPUTER_PRINTER'
  | 'INTERNET_WIFI'
  | 'COLLEGE_EMAIL_PASSWORD'
  | 'MIS_ACCOUNT';

type ItTicketStatus = 'PENDING' | 'IN_PROGRESS' | 'RESOLVED';

interface ItServiceTicket {
  id: string;
  ticket_code: string;
  category: ItTicketCategory;
  category_label: string;
  title: string;
  location: string;
  contact_phone: string;
  description: string;
  urgency: 'URGENT' | 'HIGH' | 'NORMAL';
  requester_id: string;
  requester_name: string;
  department_name: string;
  status: ItTicketStatus;
  assigned_staff?: string | null;
  resolution_note?: string | null;
  created_at: string;
  updated_at: string;
}

interface InternalMisLinkItem {
  id: string;
  system_code: string;
  name: string;
  category: string;
  url: string;
  username_hint: string;
  password_policy_or_hint: string;
  admin_contact: string;
  notes: string;
}

interface ItMisCenterViewProps {
  currentUser: EnrichedAuthUser;
  onShowToast: (msg: string, type?: 'success' | 'error') => void;
}

function formatDateTimeShort(iso?: string | null): string {
  if (!iso) return '-';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return dt.toLocaleString('th-TH', {
    day: 'numeric',
    month: 'short',
    year: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  });
}

export const ItMisCenterView: React.FC<ItMisCenterViewProps> = ({
  onShowToast
}) => {
  // ===== React Hooks strictly at top level =====
  const [servers, setServers] = useState<ServerStatusItem[]>([]);
  const [tickets, setTickets] = useState<ItServiceTicket[]>([]);
  const [directory, setDirectory] = useState<InternalMisLinkItem[]>([]);
  const [canManage, setCanManage] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [activeSection, setActiveSection] = useState<'SERVERS' | 'TICKETS' | 'DIRECTORY'>('SERVERS');
  const [showTicketModal, setShowTicketModal] = useState(false);
  const [showAddDirModal, setShowAddDirModal] = useState(false);

  // IT Service Request Form
  const [formCategory, setFormCategory] = useState<ItTicketCategory>('COMPUTER_PRINTER');
  const [formTitle, setFormTitle] = useState('');
  const [formLocation, setFormLocation] = useState('');
  const [formPhone, setFormPhone] = useState('');
  const [formUrgency, setFormUrgency] = useState<'URGENT' | 'HIGH' | 'NORMAL'>('NORMAL');
  const [formDescription, setFormDescription] = useState('');

  // Add Directory Entry Form
  const [dirName, setDirName] = useState('');
  const [dirCategory, setDirCategory] = useState('ระบบสารสนเทศภายใน');
  const [dirUrl, setDirUrl] = useState('');
  const [dirUserHint, setDirUserHint] = useState('');
  const [dirPassHint, setDirPassHint] = useState('');
  const [dirAdminContact, setDirAdminContact] = useState('ศูนย์เทคโนโลยีสารสนเทศ (โทรภายใน 109)');
  const [dirNotes, setDirNotes] = useState('');

  const fetchItMisData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/college-services/it-mis', { credentials: 'include' });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'ไม่สามารถโหลดข้อมูลศูนย์เทคโนโลยีสารสนเทศได้');
      }
      setServers(json.data?.servers || []);
      setTickets(json.data?.tickets || []);
      setDirectory(json.data?.directory || []);
      setCanManage(Boolean(json.data?.can_manage));
    } catch (err: any) {
      onShowToast(err?.message || 'เกิดข้อผิดพลาดในการโหลดข้อมูลศูนย์ IT & MIS', 'error');
    } finally {
      setLoading(false);
    }
  }, [onShowToast]);

  useEffect(() => {
    fetchItMisData();
  }, [fetchItMisData]);

  const summary = useMemo(() => {
    const onlineServers = servers.filter((s) => s.status === 'ONLINE').length;
    const openTickets = tickets.filter((t) => t.status !== 'RESOLVED').length;
    const resolvedTickets = tickets.filter((t) => t.status === 'RESOLVED').length;
    return {
      onlineServers,
      totalServers: servers.length,
      openTickets,
      resolvedTickets,
      directoryCount: directory.length
    };
  }, [servers, tickets, directory]);

  const handleCopyText = useCallback(
    async (text: string, label: string) => {
      try {
        await navigator.clipboard.writeText(text);
        onShowToast(`คัดลอก${label}เรียบร้อยแล้ว`, 'success');
      } catch {
        onShowToast(`ไม่สามารถคัดลอกอัตโนมัติได้: ${text}`, 'error');
      }
    },
    [onShowToast]
  );

  const handleSubmitTicket = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      setSubmitting(true);
      try {
        const res = await fetch('/api/college-services/it-mis/tickets', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({
            category: formCategory,
            title: formTitle,
            location: formLocation,
            contact_phone: formPhone,
            urgency: formUrgency,
            description: formDescription
          })
        });
        const json = await res.json();
        if (!res.ok || !json.success) {
          throw new Error(json.error || 'ไม่สามารถส่งคำขอรับบริการไอทีได้');
        }
        onShowToast(json.message || 'ส่งคำขอรับบริการไอทีเรียบร้อยแล้ว', 'success');
        setFormTitle('');
        setFormLocation('');
        setFormDescription('');
        setShowTicketModal(false);
        setActiveSection('TICKETS');
        await fetchItMisData();
      } catch (err: any) {
        onShowToast(err?.message || 'เกิดข้อผิดพลาดในการส่งคำขอไอที', 'error');
      } finally {
        setSubmitting(false);
      }
    },
    [formCategory, formTitle, formLocation, formPhone, formUrgency, formDescription, fetchItMisData, onShowToast]
  );

  const handleUpdateTicketStatus = useCallback(
    async (ticketId: string, status: ItTicketStatus) => {
      setSubmitting(true);
      try {
        const res = await fetch(`/api/college-services/it-mis/tickets/${ticketId}/status`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ status })
        });
        const json = await res.json();
        if (!res.ok || !json.success) {
          throw new Error(json.error || 'ไม่สามารถอัปเดตสถานะงานไอทีได้');
        }
        onShowToast(json.message || 'อัปเดตสถานะเรียบร้อยแล้ว', 'success');
        await fetchItMisData();
      } catch (err: any) {
        onShowToast(err?.message || 'เกิดข้อผิดพลาดในการอัปเดตสถานะ', 'error');
      } finally {
        setSubmitting(false);
      }
    },
    [fetchItMisData, onShowToast]
  );

  const handleAddDirectoryItem = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      setSubmitting(true);
      try {
        const res = await fetch('/api/college-services/it-mis/directory', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({
            name: dirName,
            category: dirCategory,
            url: dirUrl,
            username_hint: dirUserHint,
            password_policy_or_hint: dirPassHint,
            admin_contact: dirAdminContact,
            notes: dirNotes
          })
        });
        const json = await res.json();
        if (!res.ok || !json.success) {
          throw new Error(json.error || 'ไม่สามารถเพิ่มรายการระบบได้');
        }
        onShowToast(json.message || 'เพิ่มระบบเข้าทะเบียนสารสนเทศเรียบร้อยแล้ว', 'success');
        setDirName('');
        setDirUrl('');
        setDirUserHint('');
        setDirPassHint('');
        setDirNotes('');
        setShowAddDirModal(false);
        await fetchItMisData();
      } catch (err: any) {
        onShowToast(err?.message || 'เกิดข้อผิดพลาดในการเพิ่มระบบสารสนเทศ', 'error');
      } finally {
        setSubmitting(false);
      }
    },
    [dirName, dirCategory, dirUrl, dirUserHint, dirPassHint, dirAdminContact, dirNotes, fetchItMisData, onShowToast]
  );

  const renderCategoryIcon = (cat: ItTicketCategory) => {
    if (cat === 'COMPUTER_PRINTER') return <Laptop className="w-3.5 h-3.5 text-slate-400 shrink-0" />;
    if (cat === 'INTERNET_WIFI') return <Wifi className="w-3.5 h-3.5 text-slate-400 shrink-0" />;
    if (cat === 'COLLEGE_EMAIL_PASSWORD') return <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />;
    return <Shield className="w-3.5 h-3.5 text-slate-400 shrink-0" />;
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <p className="text-xs font-medium text-slate-500">
            บริการกลางและสื่อสารองค์กร · ศูนย์เทคโนโลยีสารสนเทศและเครือข่าย
          </p>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight mt-1">
            ศูนย์เทคโนโลยีสารสนเทศ (IT &amp; MIS Center)
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            ตรวจสอบสถานะเซิร์ฟเวอร์ระบบต่างๆ ของวิทยาลัยฯ แจ้งขอรับบริการด้านไอที และสืบค้นทะเบียนลิงก์/รหัสผ่านระบบสารสนเทศภายใน
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={fetchItMisData}
            disabled={loading}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-200 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50 cursor-pointer whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            ตรวจสอบสถานะใหม่
          </button>
          <button
            type="button"
            onClick={() => setShowTicketModal(true)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            แจ้งขอรับบริการด้านไอที
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">เซิร์ฟเวอร์และบริการออนไลน์</p>
          <p className="text-2xl font-bold text-emerald-700 tabular-nums mt-1">
            {summary.onlineServers}{' '}
            <span className="text-xs font-normal text-slate-500">/ {summary.totalServers} ระบบ</span>
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">คำขอบริการไอทีที่รอดำเนินการ</p>
          <p className="text-2xl font-bold text-amber-700 tabular-nums mt-1">
            {summary.openTickets}{' '}
            <span className="text-xs font-normal text-slate-500">รายการ</span>
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">แก้ไขเสร็จสิ้นแล้ว</p>
          <p className="text-2xl font-bold text-slate-900 tabular-nums mt-1">
            {summary.resolvedTickets}{' '}
            <span className="text-xs font-normal text-slate-500">รายการ</span>
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">ทะเบียนระบบสารสนเทศภายใน</p>
          <p className="text-2xl font-bold text-blue-700 tabular-nums mt-1">
            {summary.directoryCount}{' '}
            <span className="text-xs font-normal text-slate-500">ระบบ</span>
          </p>
        </div>
      </div>

      {/* Section Switcher Tabs */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-xl w-fit">
        {(
          [
            { id: 'SERVERS', label: '1. สถานะเซิร์ฟเวอร์ระบบต่างๆ' },
            { id: 'TICKETS', label: `2. แจ้งขอรับบริการด้านไอที (${tickets.length})` },
            { id: 'DIRECTORY', label: `3. ทะเบียนรหัสผ่าน & ลิงก์ระบบภายใน (${directory.length})` }
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveSection(tab.id)}
            className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
              activeSection === tab.id
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* SECTION 1: Server Status */}
      {activeSection === 'SERVERS' && (
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100">
            <h2 className="text-sm font-bold text-slate-900">สถานะเซิร์ฟเวอร์และโครงข่ายสารสนเทศวิทยาลัยฯ</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              ตรวจสอบการเชื่อมต่อเว็บเซิร์ฟเวอร์ ฐานข้อมูล PostgreSQL ระบบ EduSmart ห้องสมุด เครือข่าย Wi-Fi และอีเมลองค์กร
            </p>
          </div>
          {loading ? (
            <div className="p-6 space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-16 bg-slate-100 rounded-lg animate-pulse" />
              ))}
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {servers.map((srv) => (
                <div
                  key={srv.id}
                  className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/60"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <Server className="w-4 h-4 text-slate-400 shrink-0" />
                      <h3 className="text-sm font-bold text-slate-900">{srv.name}</h3>
                    </div>
                    <p className="text-xs font-mono text-slate-500 mt-0.5">{srv.host}</p>
                    <p className="text-xs text-slate-600 mt-1">{srv.detail}</p>
                  </div>
                  <div className="flex sm:flex-col items-center sm:items-end justify-between gap-1 shrink-0 tabular-nums">
                    {srv.status === 'ONLINE' ? (
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 whitespace-nowrap">
                        <CheckCircle2 className="w-3.5 h-3.5" /> ปกติ (Online)
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-700 whitespace-nowrap">
                        <AlertTriangle className="w-3.5 h-3.5" /> โหมดสำรอง / ตรวจสอบ
                      </span>
                    )}
                    <span className="text-xs text-slate-500">
                      {srv.uptime_label} {srv.latency_ms > 0 ? `· ${srv.latency_ms} ms` : ''}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* SECTION 2: IT Service Requests */}
      {activeSection === 'TICKETS' && (
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900">รายการแจ้งขอรับบริการด้านไอที (IT Helpdesk)</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                ซ่อมคอมพิวเตอร์/เครื่องพิมพ์ · แก้ไขอินเทอร์เน็ต/Wi-Fi · ขอรหัสผ่านอีเมลวิทยาลัยฯ (@trct.ac.th)
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowTicketModal(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" /> เปิดคำขอใหม่
            </button>
          </div>

          {tickets.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-500">ยังไม่มีรายการแจ้งขอรับบริการด้านไอที</div>
          ) : (
            <div className="divide-y divide-slate-100">
              {tickets.map((t) => (
                <div key={t.id} className="p-5 flex flex-col lg:flex-row lg:items-start justify-between gap-4 hover:bg-slate-50/50">
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center flex-wrap gap-x-2 text-xs">
                      <span className="font-mono font-bold text-slate-800">{t.ticket_code}</span>
                      <span aria-hidden="true" className="text-slate-300">·</span>
                      <span className="inline-flex items-center gap-1 font-medium text-slate-600">
                        {renderCategoryIcon(t.category)} {t.category_label}
                      </span>
                      <span aria-hidden="true" className="text-slate-300">·</span>
                      <span className="text-slate-500 tabular-nums">{formatDateTimeShort(t.created_at)}</span>
                    </div>
                    <h3 className="text-sm font-bold text-slate-900">{t.title}</h3>
                    <p className="text-xs text-slate-600">สถานที่: {t.location}</p>
                    <p className="text-xs text-slate-600">{t.description}</p>
                    <p className="text-[11px] text-slate-500 pt-0.5">
                      ผู้แจ้ง: {t.requester_name} ({t.department_name}){t.contact_phone ? ` · โทร ${t.contact_phone}` : ''}
                    </p>
                    {t.resolution_note && (
                      <p className="text-xs text-emerald-800 bg-emerald-50/70 border border-emerald-100 rounded-lg px-3 py-2 mt-1.5">
                        ผลการดำเนินการ ({t.assigned_staff || 'ศูนย์ IT'}): {t.resolution_note}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-row lg:flex-col items-center lg:items-end justify-between gap-2 shrink-0">
                    {t.status === 'RESOLVED' ? (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 whitespace-nowrap">
                        <CheckCircle2 className="w-3.5 h-3.5" /> ดำเนินการเสร็จสิ้น
                      </span>
                    ) : t.status === 'IN_PROGRESS' ? (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 whitespace-nowrap">
                        <Clock className="w-3.5 h-3.5" /> กำลังดำเนินการ
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700 whitespace-nowrap">
                        <Clock className="w-3.5 h-3.5" /> รอรับเรื่อง
                      </span>
                    )}

                    {canManage && t.status === 'PENDING' && (
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => handleUpdateTicketStatus(t.id, 'IN_PROGRESS')}
                        className="px-3 py-1.5 rounded-lg bg-blue-700 text-white text-xs font-semibold hover:bg-blue-800 cursor-pointer whitespace-nowrap"
                      >
                        รับเรื่องดำเนินการ
                      </button>
                    )}
                    {canManage && t.status === 'IN_PROGRESS' && (
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => handleUpdateTicketStatus(t.id, 'RESOLVED')}
                        className="px-3 py-1.5 rounded-lg bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 cursor-pointer whitespace-nowrap"
                      >
                        ปิดงานเสร็จสิ้น
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* SECTION 3: Internal MIS Links & Credentials Directory */}
      {activeSection === 'DIRECTORY' && (
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900">ทะเบียนรหัสผ่านและลิงก์ระบบสารสนเทศภายในวิทยาลัยฯ</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                รวมลิงก์เข้าใช้งานระบบหลัก แนวทางชื่อผู้ใช้/รหัสผ่านตั้งต้น และช่องทางติดต่อผู้ดูแลระบบ
              </p>
            </div>
            {canManage && (
              <button
                type="button"
                onClick={() => setShowAddDirModal(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" /> เพิ่มระบบในทะเบียน
              </button>
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold text-slate-500">
                  <th className="py-3 px-4 whitespace-nowrap">รหัสระบบ</th>
                  <th className="py-3 px-4">ชื่อระบบสารสนเทศ / หมายเหตุ</th>
                  <th className="py-3 px-4">ชื่อผู้ใช้ / แนวทางรหัสผ่านตั้งต้น</th>
                  <th className="py-3 px-4 whitespace-nowrap">ผู้ดูแลระบบ</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">ลิงก์ใช้งาน</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {directory.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/60">
                    <td className="py-3.5 px-4 align-top font-mono font-bold text-slate-700 whitespace-nowrap">
                      {item.system_code}
                    </td>
                    <td className="py-3.5 px-4 align-top">
                      <div className="font-bold text-slate-900">{item.name}</div>
                      <div className="text-slate-500 mt-0.5">{item.category}</div>
                      {item.notes && <div className="text-slate-600 mt-1">{item.notes}</div>}
                    </td>
                    <td className="py-3.5 px-4 align-top space-y-1">
                      <div className="text-slate-800">
                        <span className="font-semibold">บัญชีผู้ใช้:</span> {item.username_hint}
                      </div>
                      <div className="text-slate-600 inline-flex items-start gap-1">
                        <KeyRound className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                        <span>{item.password_policy_or_hint}</span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 align-top whitespace-nowrap text-slate-600">
                      {item.admin_contact}
                    </td>
                    <td className="py-3.5 px-4 align-top text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleCopyText(item.url, `ลิงก์ ${item.system_code}`)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 text-slate-700 text-xs font-semibold hover:bg-slate-100 cursor-pointer"
                        >
                          <Copy className="w-3.5 h-3.5" /> คัดลอก
                        </button>
                        <a
                          href={item.url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800"
                        >
                          <ExternalLink className="w-3.5 h-3.5" /> เปิดระบบ
                        </a>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Create IT Ticket Modal */}
      {showTicketModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-xl max-h-[90vh] overflow-y-auto shadow-xl">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900">ฟอร์มแจ้งขอรับบริการด้านไอที</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  ซ่อมคอมพิวเตอร์/เครื่องพิมพ์ · อินเทอร์เน็ต/Wi-Fi · ขอรหัสผ่านอีเมลวิทยาลัยฯ
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowTicketModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSubmitTicket} className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">ประเภทบริการด้านไอที *</label>
                  <select
                    required
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value as ItTicketCategory)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-900"
                  >
                    <option value="COMPUTER_PRINTER">ซ่อมคอมพิวเตอร์ / เครื่องพิมพ์</option>
                    <option value="INTERNET_WIFI">อินเทอร์เน็ต / เครือข่าย Wi-Fi</option>
                    <option value="COLLEGE_EMAIL_PASSWORD">ขอรหัสผ่านอีเมลวิทยาลัยฯ (@trct.ac.th)</option>
                    <option value="MIS_ACCOUNT">สิทธิ์ใช้งานและรหัสผ่านระบบ MIS</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">ความเร่งด่วน</label>
                  <select
                    value={formUrgency}
                    onChange={(e) => setFormUrgency(e.target.value as 'URGENT' | 'HIGH' | 'NORMAL')}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-900"
                  >
                    <option value="NORMAL">ปกติ</option>
                    <option value="HIGH">เร่งด่วน</option>
                    <option value="URGENT">เร่งด่วนมาก</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">หัวข้อเรื่อง / อาการที่พบ *</label>
                  <input
                    type="text"
                    required
                    value={formTitle}
                    onChange={(e) => setFormTitle(e.target.value)}
                    placeholder="เช่น ขอรีเซ็ตรหัสผ่านอีเมล @trct.ac.th หรือ คอมพิวเตอร์เปิดไม่ติด"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">สถานที่ / อาคาร / ห้อง *</label>
                  <input
                    type="text"
                    required
                    value={formLocation}
                    onChange={(e) => setFormLocation(e.target.value)}
                    placeholder="เช่น อาคารอำนวยการ ชั้น 2 ห้องธุรการ"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">เบอร์โทรศัพท์ติดต่อ</label>
                  <input
                    type="text"
                    value={formPhone}
                    onChange={(e) => setFormPhone(e.target.value)}
                    placeholder="08x-xxx-xxxx"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-900 tabular-nums"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">รายละเอียดปัญหาหรือข้อมูลบัญชี *</label>
                  <textarea
                    rows={3}
                    required
                    value={formDescription}
                    onChange={(e) => setFormDescription(e.target.value)}
                    placeholder="ระบุชื่ออีเมลที่ต้องการรีเซ็ต หรืออาการเสียของเครื่อง/อินเทอร์เน็ต"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-900"
                  />
                </div>
              </div>
              <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowTicketModal(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-lg bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 disabled:opacity-50 cursor-pointer"
                >
                  {submitting ? 'กำลังส่งคำขอ...' : 'ส่งคำขอรับบริการไอที'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add MIS Directory Item Modal */}
      {showAddDirModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-xl shadow-xl">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">เพิ่มรายการทะเบียนระบบสารสนเทศภายใน</h2>
              <button
                type="button"
                onClick={() => setShowAddDirModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleAddDirectoryItem} className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">ชื่อระบบสารสนเทศ *</label>
                  <input
                    type="text"
                    required
                    value={dirName}
                    onChange={(e) => setDirName(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">หมวดหมู่ระบบ</label>
                  <input
                    type="text"
                    value={dirCategory}
                    onChange={(e) => setDirCategory(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">ลิงก์เข้าใช้งาน (URL) *</label>
                  <input
                    type="url"
                    required
                    value={dirUrl}
                    onChange={(e) => setDirUrl(e.target.value)}
                    placeholder="https://..."
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-900"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">แนวทางชื่อผู้ใช้ (Username Hint)</label>
                  <input
                    type="text"
                    value={dirUserHint}
                    onChange={(e) => setDirUserHint(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-900"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">แนวทางรหัสผ่าน / นโยบายการขอสิทธิ์</label>
                  <input
                    type="text"
                    value={dirPassHint}
                    onChange={(e) => setDirPassHint(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-900"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">ช่องทางติดต่อผู้ดูแลระบบ</label>
                  <input
                    type="text"
                    value={dirAdminContact}
                    onChange={(e) => setDirAdminContact(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-900"
                  />
                </div>
              </div>
              <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddDirModal(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-lg bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 disabled:opacity-50 cursor-pointer"
                >
                  บันทึกระบบในทะเบียน
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
