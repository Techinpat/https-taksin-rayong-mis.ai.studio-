/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * โมดูล: ระบบแจ้งซ่อมออนไลน์ (Smart Maintenance)
 * กลุ่มงานบริหารทรัพยากร — ฟอร์มแจ้งซ่อมแยกตาม 4 หมวดหมู่ (พัสดุครุภัณฑ์, ยานพาหนะ, ห้องเรียน/อาคารสถานที่, เครื่องจักร/อุปกรณ์ 10 แผนกวิชา)
 * รองรับการแนบรูปภาพจุดชำรุด และติดตามสถานะงานซ่อม 3 ขั้นตอน (รอรับเรื่อง -> กำลังซ่อม -> ซ่อมเสร็จสิ้น)
 */

import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  Wrench,
  Plus,
  RefreshCw,
  Clock,
  CheckCircle2,
  Hammer,
  Upload,
  Image as ImageIcon,
  Search,
  AlertTriangle,
  Building2,
  Car,
  Package,
  Cog,
  X
} from 'lucide-react';
import type { EnrichedAuthUser } from '../../App.tsx';

type MaintenanceCategory =
  | 'ASSET_EQUIPMENT'
  | 'VEHICLE'
  | 'ROOM_BUILDING'
  | 'MAJOR_MACHINERY';

type MaintenanceWorkflowStatus = 'PENDING' | 'IN_PROGRESS' | 'COMPLETED';

interface MajorOption {
  code: string;
  name_th: string;
}

interface MaintenanceTicket {
  id: string;
  ticket_code: string;
  category: MaintenanceCategory;
  category_label: string;
  major_code?: string | null;
  major_name?: string | null;
  title: string;
  asset_or_location: string;
  description: string;
  urgency: 'URGENT' | 'HIGH' | 'NORMAL';
  photo_data_url?: string | null;
  photo_name?: string | null;
  reporter_id: string;
  reporter_name: string;
  department_name: string;
  status: MaintenanceWorkflowStatus;
  assigned_technician?: string | null;
  repair_note?: string | null;
  received_at?: string | null;
  completed_at?: string | null;
  created_at: string;
  updated_at: string;
}

interface SmartMaintenanceViewProps {
  currentUser: EnrichedAuthUser;
  onShowToast: (msg: string, type?: 'success' | 'error') => void;
}

const DEFAULT_TEN_MAJORS: MajorOption[] = [
  { code: '20101', name_th: 'แผนกวิชาช่างยนต์' },
  { code: '20102', name_th: 'แผนกวิชาช่างกลโรงงาน / เทคนิคการผลิต' },
  { code: '20103', name_th: 'แผนกวิชาช่างเชื่อมโลหะ' },
  { code: '20104', name_th: 'แผนกวิชาช่างไฟฟ้ากำลัง / ไฟฟ้า' },
  { code: '20105', name_th: 'แผนกวิชาช่างอิเล็กทรอนิกส์' },
  { code: '20127', name_th: 'แผนกวิชาเมคคาทรอนิกส์และหุ่นยนต์' },
  { code: 'EV01', name_th: 'แผนกวิชาเทคนิคยานยนต์ไฟฟ้า (EV)' },
  { code: '20901', name_th: 'แผนกวิชาเทคโนโลยีสารสนเทศ / ธุรกิจดิจิทัล' },
  { code: '20211', name_th: 'แผนกวิชาการจัดการธุรกิจค้าปลีก / การบัญชี' },
  { code: '20701', name_th: 'แผนกวิชาการท่องเที่ยว / การโรงแรม' }
];

const CATEGORY_TABS: { id: 'ALL' | MaintenanceCategory; label: string }[] = [
  { id: 'ALL', label: 'ทุกหมวดหมู่' },
  { id: 'ASSET_EQUIPMENT', label: 'พัสดุครุภัณฑ์' },
  { id: 'VEHICLE', label: 'ยานพาหนะ' },
  { id: 'ROOM_BUILDING', label: 'ห้องเรียน / อาคารสถานที่' },
  { id: 'MAJOR_MACHINERY', label: 'เครื่องจักร 10 แผนกวิชา' }
];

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

export const SmartMaintenanceView: React.FC<SmartMaintenanceViewProps> = ({
  currentUser,
  onShowToast
}) => {
  // ===== React Hooks strictly at top level =====
  const [tickets, setTickets] = useState<MaintenanceTicket[]>([]);
  const [majors, setMajors] = useState<MajorOption[]>(DEFAULT_TEN_MAJORS);
  const [canManage, setCanManage] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [actionId, setActionId] = useState<string | null>(null);

  const [categoryFilter, setCategoryFilter] = useState<'ALL' | MaintenanceCategory>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | MaintenanceWorkflowStatus>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [previewPhotoUrl, setPreviewPhotoUrl] = useState<string | null>(null);

  // Technician update modal state
  const [updateTarget, setUpdateTarget] = useState<MaintenanceTicket | null>(null);
  const [updateNextStatus, setUpdateNextStatus] = useState<MaintenanceWorkflowStatus>('IN_PROGRESS');
  const [updateTechnician, setUpdateTechnician] = useState('');
  const [updateRepairNote, setUpdateRepairNote] = useState('');

  // Create form state
  const [formCategory, setFormCategory] = useState<MaintenanceCategory>('ROOM_BUILDING');
  const [formMajorCode, setFormMajorCode] = useState<string>('20101');
  const [formTitle, setFormTitle] = useState('');
  const [formAssetOrLocation, setFormAssetOrLocation] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formUrgency, setFormUrgency] = useState<'URGENT' | 'HIGH' | 'NORMAL'>('NORMAL');
  const [formPhotoDataUrl, setFormPhotoDataUrl] = useState<string | null>(null);
  const [formPhotoName, setFormPhotoName] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const fetchMaintenance = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/resource-services/maintenance', { credentials: 'include' });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'ไม่สามารถโหลดข้อมูลแจ้งซ่อมออนไลน์ได้');
      }
      setTickets(json.data?.tickets || []);
      if (Array.isArray(json.data?.majors) && json.data.majors.length > 0) {
        setMajors(json.data.majors);
      }
      setCanManage(Boolean(json.data?.can_manage));
    } catch (err: any) {
      onShowToast(err?.message || 'เกิดข้อผิดพลาดในการโหลดข้อมูลแจ้งซ่อม', 'error');
    } finally {
      setLoading(false);
    }
  }, [onShowToast]);

  useEffect(() => {
    fetchMaintenance();
  }, [fetchMaintenance]);

  const counts = useMemo(() => {
    return {
      total: tickets.length,
      pending: tickets.filter((t) => t.status === 'PENDING').length,
      inProgress: tickets.filter((t) => t.status === 'IN_PROGRESS').length,
      completed: tickets.filter((t) => t.status === 'COMPLETED').length
    };
  }, [tickets]);

  const filteredTickets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tickets.filter((t) => {
      if (categoryFilter !== 'ALL' && t.category !== categoryFilter) return false;
      if (statusFilter !== 'ALL' && t.status !== statusFilter) return false;
      if (!q) return true;
      return (
        t.title.toLowerCase().includes(q) ||
        t.ticket_code.toLowerCase().includes(q) ||
        t.asset_or_location.toLowerCase().includes(q) ||
        (t.major_name || '').toLowerCase().includes(q) ||
        t.reporter_name.toLowerCase().includes(q)
      );
    });
  }, [tickets, categoryFilter, statusFilter, searchQuery]);

  const handlePhotoSelect = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;
      if (!file.type.startsWith('image/')) {
        onShowToast('กรุณาเลือกไฟล์รูปภาพ (JPG, PNG, WebP) เท่านั้น', 'error');
        return;
      }
      if (file.size > 3 * 1024 * 1024) {
        onShowToast('ขนาดรูปภาพต้องไม่เกิน 3 MB', 'error');
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setFormPhotoDataUrl(reader.result);
          setFormPhotoName(file.name);
        }
      };
      reader.readAsDataURL(file);
    },
    [onShowToast]
  );

  const handleSubmitTicket = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      setSubmitting(true);
      try {
        const res = await fetch('/api/resource-services/maintenance/tickets', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({
            category: formCategory,
            major_code: formCategory === 'MAJOR_MACHINERY' ? formMajorCode : null,
            title: formTitle,
            asset_or_location: formAssetOrLocation,
            description: formDescription,
            urgency: formUrgency,
            photo_data_url: formPhotoDataUrl,
            photo_name: formPhotoName
          })
        });
        const json = await res.json();
        if (!res.ok || !json.success) {
          throw new Error(json.error || 'ไม่สามารถเปิดใบแจ้งซ่อมได้');
        }
        onShowToast(json.message || 'เปิดใบแจ้งซ่อมออนไลน์เรียบร้อยแล้ว', 'success');
        setFormTitle('');
        setFormAssetOrLocation('');
        setFormDescription('');
        setFormPhotoDataUrl(null);
        setFormPhotoName(null);
        setShowCreateModal(false);
        await fetchMaintenance();
      } catch (err: any) {
        onShowToast(err?.message || 'เกิดข้อผิดพลาดในการแจ้งซ่อม', 'error');
      } finally {
        setSubmitting(false);
      }
    },
    [
      formCategory,
      formMajorCode,
      formTitle,
      formAssetOrLocation,
      formDescription,
      formUrgency,
      formPhotoDataUrl,
      formPhotoName,
      fetchMaintenance,
      onShowToast
    ]
  );

  const handleOpenUpdateModal = useCallback(
    (ticket: MaintenanceTicket, targetStatus: MaintenanceWorkflowStatus) => {
      setUpdateTarget(ticket);
      setUpdateNextStatus(targetStatus);
      setUpdateTechnician(ticket.assigned_technician || `${currentUser.full_name} (งานซ่อมบำรุง)`);
      setUpdateRepairNote(
        targetStatus === 'IN_PROGRESS'
          ? ticket.repair_note || 'รับเรื่องแจ้งซ่อมและส่งช่างเข้าตรวจเช็คหน้างานแล้ว'
          : 'ซ่อมแซมและทดสอบการทำงานเรียบร้อย พร้อมส่งมอบคืนใช้งานปกติ'
      );
    },
    [currentUser.full_name]
  );

  const handleConfirmUpdateStatus = useCallback(async () => {
    if (!updateTarget) return;
    setActionId(updateTarget.id);
    try {
      const res = await fetch(`/api/resource-services/maintenance/tickets/${updateTarget.id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          status: updateNextStatus,
          assigned_technician: updateTechnician,
          repair_note: updateRepairNote
        })
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'ไม่สามารถอัปเดตสถานะงานซ่อมได้');
      }
      onShowToast(json.message || 'อัปเดตสถานะงานซ่อมเรียบร้อยแล้ว', 'success');
      setUpdateTarget(null);
      await fetchMaintenance();
    } catch (err: any) {
      onShowToast(err?.message || 'เกิดข้อผิดพลาดในการอัปเดตสถานะ', 'error');
    } finally {
      setActionId(null);
    }
  }, [updateTarget, updateNextStatus, updateTechnician, updateRepairNote, fetchMaintenance, onShowToast]);

  const renderCategoryIcon = (cat: MaintenanceCategory) => {
    if (cat === 'ASSET_EQUIPMENT') return <Package className="w-3.5 h-3.5 text-slate-400 shrink-0" />;
    if (cat === 'VEHICLE') return <Car className="w-3.5 h-3.5 text-slate-400 shrink-0" />;
    if (cat === 'ROOM_BUILDING') return <Building2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />;
    return <Cog className="w-3.5 h-3.5 text-slate-400 shrink-0" />;
  };

  const renderWorkflowProgress = (status: MaintenanceWorkflowStatus) => {
    const stepIndex = status === 'PENDING' ? 1 : status === 'IN_PROGRESS' ? 2 : 3;
    const steps = [
      { n: 1, label: 'รอรับเรื่อง' },
      { n: 2, label: 'กำลังซ่อม' },
      { n: 3, label: 'ซ่อมเสร็จสิ้น' }
    ];
    return (
      <div className="flex items-center gap-1.5 text-[11px] whitespace-nowrap">
        {steps.map((step, i) => {
          const active = stepIndex >= step.n;
          const isCurrent = stepIndex === step.n;
          const colorClass =
            step.n === 3 && active
              ? 'text-emerald-700 font-bold'
              : step.n === 2 && isCurrent
              ? 'text-blue-700 font-bold'
              : step.n === 1 && isCurrent
              ? 'text-amber-700 font-bold'
              : active
              ? 'text-slate-700 font-medium'
              : 'text-slate-400';
          return (
            <React.Fragment key={step.n}>
              <span className={colorClass}>{step.label}</span>
              {i < steps.length - 1 && <span className="text-slate-300">→</span>}
            </React.Fragment>
          );
        })}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <p className="text-xs font-medium text-slate-500">
            กลุ่มงานบริหารทรัพยากร · ศูนย์ซ่อมบำรุงอาคารสถานที่ พัสดุ ยานพาหนะ และเครื่องจักร 10 แผนกวิชา
          </p>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight mt-1">
            ระบบแจ้งซ่อมออนไลน์ (Smart Maintenance)
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            แจ้งซ่อมแยกตามหมวดหมู่ แนบรูปภาพจุดชำรุด และติดตามสถานะงานซ่อมแบบเรียลไทม์ (รอรับเรื่อง → กำลังซ่อม → ซ่อมเสร็จสิ้น)
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={fetchMaintenance}
            disabled={loading}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-200 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50 cursor-pointer whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            รีเฟรช
          </button>
          <button
            type="button"
            onClick={() => setShowCreateModal(true)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            แจ้งซ่อมออนไลน์ใหม่
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">ใบแจ้งซ่อมทั้งหมด</p>
          <p className="text-2xl font-bold text-slate-900 tabular-nums mt-1">
            {counts.total}{' '}
            <span className="text-xs font-normal text-slate-500">รายการ</span>
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">1. รอรับเรื่อง</p>
          <p className="text-2xl font-bold text-amber-700 tabular-nums mt-1">
            {counts.pending}{' '}
            <span className="text-xs font-normal text-slate-500">รายการ</span>
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">2. กำลังดำเนินการซ่อม</p>
          <p className="text-2xl font-bold text-blue-700 tabular-nums mt-1">
            {counts.inProgress}{' '}
            <span className="text-xs font-normal text-slate-500">รายการ</span>
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">3. ซ่อมเสร็จสิ้นแล้ว</p>
          <p className="text-2xl font-bold text-emerald-700 tabular-nums mt-1">
            {counts.completed}{' '}
            <span className="text-xs font-normal text-slate-500">รายการ</span>
          </p>
        </div>
      </div>

      {/* Filter Bar & Ticket List */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 space-y-3">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {CATEGORY_TABS.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setCategoryFilter(tab.id)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    categoryFilter === tab.id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="ค้นหาเลขใบซ่อม, อาการ, แผนก..."
                  className="pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 text-xs text-slate-800 w-56 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
                />
              </div>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as 'ALL' | MaintenanceWorkflowStatus)}
                className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
              >
                <option value="ALL">สถานะ: ทั้งหมด</option>
                <option value="PENDING">รอรับเรื่อง</option>
                <option value="IN_PROGRESS">กำลังซ่อม</option>
                <option value="COMPLETED">ซ่อมเสร็จสิ้น</option>
              </select>
            </div>
          </div>
        </div>

        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-20 bg-slate-100 rounded-lg animate-pulse" />
            ))}
          </div>
        ) : filteredTickets.length === 0 ? (
          <div className="py-12 text-center">
            <Wrench className="w-8 h-8 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-semibold text-slate-700">ยังไม่มีรายการแจ้งซ่อมในหมวดที่เลือก</p>
            <p className="text-xs text-slate-500 mt-1">คลิก "แจ้งซ่อมออนไลน์ใหม่" เพื่อบันทึกจุดชำรุดพร้อมรูปภาพ</p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filteredTickets.map((t) => {
              const busy = actionId === t.id;
              return (
                <div key={t.id} className="p-5 hover:bg-slate-50/60 transition-colors">
                  <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex items-center flex-wrap gap-x-2 gap-y-1 text-xs">
                        <span className="font-mono font-bold text-slate-800">{t.ticket_code}</span>
                        <span aria-hidden="true" className="text-slate-300">·</span>
                        <span className="inline-flex items-center gap-1 font-medium text-slate-600">
                          {renderCategoryIcon(t.category)}
                          {t.category_label}
                        </span>
                        {t.major_name && (
                          <>
                            <span aria-hidden="true" className="text-slate-300">·</span>
                            <span className="font-semibold text-emerald-800">{t.major_name}</span>
                          </>
                        )}
                        <span aria-hidden="true" className="text-slate-300">·</span>
                        {t.urgency === 'URGENT' ? (
                          <span className="inline-flex items-center gap-1 font-bold text-rose-700">
                            <AlertTriangle className="w-3.5 h-3.5" /> เร่งด่วนมาก
                          </span>
                        ) : t.urgency === 'HIGH' ? (
                          <span className="font-semibold text-amber-700">เร่งด่วน</span>
                        ) : (
                          <span className="text-slate-500">ปกติ</span>
                        )}
                      </div>

                      <h3 className="text-sm font-bold text-slate-900">{t.title}</h3>
                      <p className="text-xs text-slate-600">
                        ตำแหน่ง / ครุภัณฑ์: <span className="font-semibold text-slate-800">{t.asset_or_location}</span>
                      </p>
                      <p className="text-xs text-slate-600 leading-relaxed">{t.description}</p>

                      <div className="flex items-center flex-wrap gap-x-3 gap-y-1 text-[11px] text-slate-500 pt-1">
                        <span>ผู้แจ้ง: {t.reporter_name} ({t.department_name})</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">แจ้งเมื่อ: {formatDateTimeShort(t.created_at)}</span>
                        {t.assigned_technician && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-slate-700 font-medium">ช่างผู้รับผิดชอบ: {t.assigned_technician}</span>
                          </>
                        )}
                      </div>

                      {t.repair_note && (
                        <p className="text-xs text-emerald-800 bg-emerald-50/70 border border-emerald-100 rounded-lg px-3 py-2 mt-2">
                          บันทึกการดำเนินการซ่อม: {t.repair_note}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-col items-start lg:items-end gap-3 shrink-0">
                      {/* 3-Step Status Tracker */}
                      <div className="px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200">
                        {renderWorkflowProgress(t.status)}
                      </div>

                      {/* Photo Thumbnail if attached */}
                      {t.photo_data_url && (
                        <button
                          type="button"
                          onClick={() => setPreviewPhotoUrl(t.photo_data_url!)}
                          className="group relative w-28 h-20 rounded-lg overflow-hidden border border-slate-200 cursor-pointer"
                          title="คลิกดูภาพจุดชำรุดขนาดเต็ม"
                        >
                          <img
                            src={t.photo_data_url}
                            alt={t.title}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                          />
                        </button>
                      )}

                      {/* Technician Action Buttons */}
                      <div className="flex items-center gap-2">
                        {canManage && t.status === 'PENDING' && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleOpenUpdateModal(t, 'IN_PROGRESS')}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-700 text-white text-xs font-semibold hover:bg-blue-800 disabled:opacity-50 cursor-pointer whitespace-nowrap"
                          >
                            <Hammer className="w-3.5 h-3.5" /> รับเรื่อง / กำลังซ่อม
                          </button>
                        )}
                        {canManage && t.status === 'IN_PROGRESS' && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleOpenUpdateModal(t, 'COMPLETED')}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 disabled:opacity-50 cursor-pointer whitespace-nowrap"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" /> บันทึกซ่อมเสร็จสิ้น
                          </button>
                        )}
                        {t.status === 'COMPLETED' && (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 tabular-nums">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            เสร็จสิ้น {formatDateTimeShort(t.completed_at)}
                          </span>
                        )}
                        {!canManage && t.status !== 'COMPLETED' && (
                          <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                            <Clock className="w-3.5 h-3.5" /> อยู่ระหว่างติดตามงานช่าง
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Create Ticket Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-xl">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between sticky top-0 bg-white">
              <div>
                <h2 className="text-base font-bold text-slate-900">ฟอร์มแจ้งซ่อมออนไลน์ (Smart Maintenance)</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  เลือกหมวดหมู่ที่ชำรุด ระบุสถานที่/เครื่องจักร และแนบรูปภาพประกอบเพื่อให้ช่างเข้าตรวจสอบได้รวดเร็ว
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                aria-label="ปิดหน้าต่าง"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitTicket} className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    หมวดหมู่การแจ้งซ่อม <span className="text-rose-600">*</span>
                  </label>
                  <select
                    required
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value as MaintenanceCategory)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
                  >
                    <option value="ASSET_EQUIPMENT">1. พัสดุและครุภัณฑ์</option>
                    <option value="VEHICLE">2. ยานพาหนะส่วนกลาง</option>
                    <option value="ROOM_BUILDING">3. ห้องเรียน / อาคารสถานที่</option>
                    <option value="MAJOR_MACHINERY">4. เครื่องจักร / อุปกรณ์ตามแผนกวิชา (10 สาขา)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    ระดับความเร่งด่วน <span className="text-rose-600">*</span>
                  </label>
                  <select
                    value={formUrgency}
                    onChange={(e) => setFormUrgency(e.target.value as 'URGENT' | 'HIGH' | 'NORMAL')}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
                  >
                    <option value="NORMAL">ปกติ (ดำเนินการตามคิว)</option>
                    <option value="HIGH">เร่งด่วน (กระทบการเรียนการสอน)</option>
                    <option value="URGENT">เร่งด่วนมาก (ความปลอดภัย / ใช้งานไม่ได้ทันที)</option>
                  </select>
                </div>

                {formCategory === 'MAJOR_MACHINERY' && (
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      เลือกแผนกวิชาที่เกี่ยวข้อง (ทั้ง 10 สาขาวิชา) <span className="text-rose-600">*</span>
                    </label>
                    <select
                      required
                      value={formMajorCode}
                      onChange={(e) => setFormMajorCode(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
                    >
                      {majors.map((m) => (
                        <option key={m.code} value={m.code}>
                          [{m.code}] {m.name_th}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    หัวข้ออาการชำรุด <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={formTitle}
                    onChange={(e) => setFormTitle(e.target.value)}
                    placeholder="เช่น เครื่องเชื่อมไฟฟ้า MIG กระแสไฟตก หรือ โปรเจคเตอร์ห้อง 205 เปิดไม่ติด"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    สถานที่ / ห้องเรียน / ทะเบียนรถ / รหัสครุภัณฑ์ <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={formAssetOrLocation}
                    onChange={(e) => setFormAssetOrLocation(e.target.value)}
                    placeholder="เช่น โรงฝึกงานช่างเชื่อม อาคาร 5 เครื่องที่ 2 หรือ ทะเบียน นข 4821 ระยอง"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    รายละเอียดอาการชำรุดและสาเหตุเบื้องต้น <span className="text-rose-600">*</span>
                  </label>
                  <textarea
                    rows={3}
                    required
                    value={formDescription}
                    onChange={(e) => setFormDescription(e.target.value)}
                    placeholder="อธิบายอาการที่พบเพื่อให้ช่างเตรียมเครื่องมือและอะไหล่ได้ถูกต้อง"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
                  />
                </div>

                {/* Photo Upload */}
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    แนบรูปภาพจุดชำรุด (ไม่บังคับ · รองรับ JPG/PNG สูงสุด 3 MB)
                  </label>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoSelect}
                    className="hidden"
                  />
                  {formPhotoDataUrl ? (
                    <div className="flex items-center gap-4 p-3 rounded-lg border border-slate-200 bg-slate-50">
                      <img
                        src={formPhotoDataUrl}
                        alt="ตัวอย่างภาพจุดชำรุด"
                        referrerPolicy="no-referrer"
                        className="w-24 h-16 object-cover rounded-md border border-slate-200"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-slate-800 truncate">{formPhotoName}</p>
                        <p className="text-[11px] text-emerald-700 mt-0.5">แนบรูปภาพพร้อมส่งแล้ว</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setFormPhotoDataUrl(null);
                          setFormPhotoName(null);
                          if (fileInputRef.current) fileInputRef.current.value = '';
                        }}
                        className="px-2.5 py-1.5 rounded-lg border border-rose-200 text-rose-700 text-xs font-semibold hover:bg-rose-50 cursor-pointer"
                      >
                        ลบรูป
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="w-full flex items-center justify-center gap-2 px-4 py-4 rounded-lg border border-dashed border-slate-300 bg-slate-50/70 text-xs font-semibold text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
                    >
                      <Upload className="w-4 h-4 text-slate-500" />
                      คลิกเพื่อเลือกรูปภาพจุดชำรุดจากเครื่องหรือมือถือ
                    </button>
                  )}
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-lg bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 disabled:opacity-50 cursor-pointer"
                >
                  {submitting ? 'กำลังส่งใบแจ้งซ่อม...' : 'ยืนยันส่งใบแจ้งซ่อมออนไลน์'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Technician Status Update Modal */}
      {updateTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md shadow-xl">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                อัปเดตสถานะงานซ่อม ({updateTarget.ticket_code})
              </h3>
              <button
                type="button"
                onClick={() => setUpdateTarget(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div className="text-xs text-slate-600">
                <p className="font-bold text-slate-900">{updateTarget.title}</p>
                <p className="mt-1">
                  เปลี่ยนสถานะเป็น:{' '}
                  <span className="font-bold text-emerald-700">
                    {updateNextStatus === 'IN_PROGRESS' ? 'กำลังซ่อม (IN_PROGRESS)' : 'ซ่อมเสร็จสิ้น (COMPLETED)'}
                  </span>
                </p>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  ช่างผู้รับผิดชอบดำเนินการ
                </label>
                <input
                  type="text"
                  value={updateTechnician}
                  onChange={(e) => setUpdateTechnician(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  บันทึกการซ่อม / รายการอะไหล่ / ผลการทดสอบ
                </label>
                <textarea
                  rows={3}
                  value={updateRepairNote}
                  onChange={(e) => setUpdateRepairNote(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
                />
              </div>
              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setUpdateTarget(null)}
                  className="px-3.5 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="button"
                  disabled={actionId === updateTarget.id}
                  onClick={handleConfirmUpdateStatus}
                  className="px-4 py-2 rounded-lg bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 disabled:opacity-50 cursor-pointer"
                >
                  บันทึกสถานะงานซ่อม
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Full Image Lightbox */}
      {previewPhotoUrl && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/80 flex items-center justify-center p-4"
          onClick={() => setPreviewPhotoUrl(null)}
        >
          <div className="relative max-w-3xl max-h-[85vh]" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setPreviewPhotoUrl(null)}
              className="absolute -top-10 right-0 inline-flex items-center gap-1 text-white text-xs font-semibold hover:underline cursor-pointer"
            >
              <ImageIcon className="w-3.5 h-3.5" /> ปิดภาพตัวอย่าง
            </button>
            <img
              src={previewPhotoUrl}
              alt="ภาพจุดชำรุดขนาดเต็ม"
              referrerPolicy="no-referrer"
              className="max-w-full max-h-[80vh] rounded-xl border border-white/20 shadow-2xl"
            />
          </div>
        </div>
      )}
    </div>
  );
};
