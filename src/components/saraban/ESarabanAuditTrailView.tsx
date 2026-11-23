/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * ระบบสารบรรณอิเล็กทรอนิกส์ (E-Saraban & Audit Trail) (กลุ่มงานบริหารทรัพยากร/ธุรการ)
 * - ระบบลงทะเบียนรับ-ส่งหนังสือราชการ แนบไฟล์ PDF/ZIP กำหนดระดับความเร่งด่วน
 * - ตัวเลือก "หนังสือกองกลาง" เพื่อเวียนแจ้งบุคลากรทุกคนอัตโนมัติ
 * - ปุ่ม "ปักหมุดหนังสือสำคัญ (Pin)" ไว้บนสุดของกล่องรับหนังสือ
 * - หน้าต่าง "ศูนย์สรุปการเปิดอ่าน" แสดงรายชื่อและเปอร์เซ็นต์ของบุคลากรที่เปิดอ่านแล้วและยังไม่อ่านพร้อมบันทึกวันเวลาที่เปิดอ่านจริง
 */

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { type EnrichedAuthUser } from '../../App.tsx';
import {
  FileText,
  Pin,
  PinOff,
  Upload,
  CheckCircle2,
  Clock,
  Eye,
  Send,
  Search,
  Plus,
  Users,
  FileArchive,
  AlertTriangle,
  RefreshCw,
  X,
  BookOpenCheck,
  Building2,
  Check
} from 'lucide-react';

type SarabanDocType = 'INBOUND' | 'OUTBOUND' | 'INTERNAL_MEMO';
type SarabanUrgencyLevel = 'NORMAL' | 'URGENT' | 'VERY_URGENT' | 'MOST_URGENT';

interface SarabanAttachment {
  id: string;
  file_name: string;
  file_type: 'PDF' | 'ZIP';
  file_size_label: string;
  data_url?: string | null;
}

interface SarabanReadReceipt {
  staff_id: string;
  staff_code: string;
  full_name: string;
  position_title: string;
  department_name: string;
  has_read: boolean;
  read_at: string | null;
  acknowledged_note?: string;
}

interface SarabanDocument {
  id: string;
  reg_number: string;
  book_number: string;
  doc_type: SarabanDocType;
  urgency: SarabanUrgencyLevel;
  urgency_label: string;
  subject: string;
  from_agency: string;
  to_recipient: string;
  issued_date: string;
  received_date: string;
  is_central_circular: boolean;
  is_pinned: boolean;
  pinned_at: string | null;
  pinned_by_name: string | null;
  summary_note: string;
  attachments: SarabanAttachment[];
  read_receipts: SarabanReadReceipt[];
  created_by_id: string;
  created_by_name: string;
  created_at: string;
  updated_at: string;
}

interface SarabanState {
  staff_directory: Array<{
    staff_id: string;
    staff_code: string;
    full_name: string;
    position_title: string;
    department_name: string;
  }>;
  documents: SarabanDocument[];
}

interface ESarabanAuditTrailViewProps {
  currentUser: EnrichedAuthUser | null;
  onShowToast?: (msg: string, type?: 'success' | 'error') => void;
}

export const ESarabanAuditTrailView: React.FC<ESarabanAuditTrailViewProps> = ({
  currentUser,
  onShowToast
}) => {
  // React Hooks strictly at top level
  const [state, setState] = useState<SarabanState | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<'inbox' | 'register' | 'audit_center'>('inbox');
  const [docTypeFilter, setDocTypeFilter] = useState<'ALL' | SarabanDocType>('ALL');
  const [urgencyFilter, setUrgencyFilter] = useState<'ALL' | SarabanUrgencyLevel>('ALL');
  const [onlyCentralCircular, setOnlyCentralCircular] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Selected document for "ศูนย์สรุปการเปิดอ่าน" modal / drawer
  const [auditModalDocId, setAuditModalDocId] = useState<string | null>(null);
  const [auditReceiptFilter, setAuditReceiptFilter] = useState<'ALL' | 'READ' | 'UNREAD'>('ALL');

  // Registration Form State
  const [formDocType, setFormDocType] = useState<SarabanDocType>('INBOUND');
  const [formUrgency, setFormUrgency] = useState<SarabanUrgencyLevel>('URGENT');
  const [formRegNumber, setFormRegNumber] = useState<string>('');
  const [formBookNumber, setFormBookNumber] = useState<string>('');
  const [formSubject, setFormSubject] = useState<string>('');
  const [formFromAgency, setFormFromAgency] = useState<string>(
    'สำนักการศึกษา ศาสนาและวัฒนธรรม องค์การบริหารส่วนจังหวัดระยอง'
  );
  const [formToRecipient, setFormToRecipient] = useState<string>(
    'ผู้อำนวยการวิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง และบุคลากรทุกกลุ่มงาน'
  );
  const [formIssuedDate, setFormIssuedDate] = useState<string>(
    new Date().toISOString().slice(0, 10)
  );
  const [formReceivedDate, setFormReceivedDate] = useState<string>(
    new Date().toISOString().slice(0, 10)
  );
  const [formIsCentralCircular, setFormIsCentralCircular] = useState<boolean>(true);
  const [formIsPinned, setFormIsPinned] = useState<boolean>(false);
  const [formSummaryNote, setFormSummaryNote] = useState<string>('');
  const [formAttachments, setFormAttachments] = useState<SarabanAttachment[]>([
    {
      id: 'att-init-1',
      file_name: 'หนังสือราชการ_ต้นฉบับสแกน.pdf',
      file_type: 'PDF',
      file_size_label: '2.1 MB'
    }
  ]);

  const notify = useCallback(
    (msg: string, type: 'success' | 'error' = 'success') => {
      if (onShowToast) onShowToast(msg, type);
    },
    [onShowToast]
  );

  const fetchState = useCallback(async () => {
    setLoading(true);
    try {
      const resp = await fetch('/api/e-saraban/state');
      const json = await resp.json();
      if (json.success && json.data) {
        setState(json.data);
      }
    } catch {
      notify('ไม่สามารถโหลดข้อมูลระบบสารบรรณอิเล็กทรอนิกส์ได้', 'error');
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    fetchState();
  }, [fetchState]);

  const documents = useMemo(() => state?.documents || [], [state]);

  const filteredDocuments = useMemo(() => {
    return documents
      .filter((doc) => {
        if (docTypeFilter !== 'ALL' && doc.doc_type !== docTypeFilter) return false;
        if (urgencyFilter !== 'ALL' && doc.urgency !== urgencyFilter) return false;
        if (onlyCentralCircular && !doc.is_central_circular) return false;
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          const hit =
            doc.reg_number.toLowerCase().includes(q) ||
            doc.book_number.toLowerCase().includes(q) ||
            doc.subject.toLowerCase().includes(q) ||
            doc.from_agency.toLowerCase().includes(q) ||
            doc.to_recipient.toLowerCase().includes(q);
          if (!hit) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (a.is_pinned !== b.is_pinned) return a.is_pinned ? -1 : 1;
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      });
  }, [documents, docTypeFilter, urgencyFilter, onlyCentralCircular, searchQuery]);

  const activeAuditDoc = useMemo(() => {
    if (!auditModalDocId) return documents[0] || null;
    return documents.find((d) => d.id === auditModalDocId) || documents[0] || null;
  }, [documents, auditModalDocId]);

  const summaryStats = useMemo(() => {
    const total = documents.length;
    const pinnedCount = documents.filter((d) => d.is_pinned).length;
    const circularCount = documents.filter((d) => d.is_central_circular).length;
    let totalTargetReads = 0;
    let totalActualReads = 0;
    for (const d of documents) {
      totalTargetReads += d.read_receipts.length;
      totalActualReads += d.read_receipts.filter((r) => r.has_read).length;
    }
    const overallReadPct =
      totalTargetReads > 0 ? Math.round((totalActualReads / totalTargetReads) * 100) : 0;
    return { total, pinnedCount, circularCount, overallReadPct };
  }, [documents]);

  const handleTogglePin = async (doc: SarabanDocument) => {
    try {
      const resp = await fetch(`/api/e-saraban/documents/${doc.id}/pin`, {
        method: 'PATCH'
      });
      const json = await resp.json();
      if (json.success && json.data) {
        setState(json.data);
        notify(json.message, 'success');
      } else {
        notify(json.error || 'เปลี่ยนสถานะปักหมุดไม่สำเร็จ', 'error');
      }
    } catch {
      notify('เกิดข้อผิดพลาดในการปักหมุดหนังสือ', 'error');
    }
  };

  const handleMarkReadForStaff = async (
    docId: string,
    staffId?: string,
    fullName?: string
  ) => {
    try {
      const resp = await fetch(`/api/e-saraban/documents/${docId}/read`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          staff_id: staffId,
          full_name: fullName || currentUser?.full_name || 'นางสาวประภารัตน์ พันธุ์พาณิชย์'
        })
      });
      const json = await resp.json();
      if (json.success && json.data) {
        setState(json.data);
        notify(json.message, 'success');
      } else {
        notify(json.error || 'บันทึกการเปิดอ่านไม่สำเร็จ', 'error');
      }
    } catch {
      notify('เกิดข้อผิดพลาดในการบันทึกเวลาเปิดอ่าน', 'error');
    }
  };

  const handleFileUploadChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    const added: SarabanAttachment[] = [];
    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      const isZip = f.name.toLowerCase().endsWith('.zip');
      const sizeMb = Math.max(0.1, f.size / (1024 * 1024)).toFixed(1);
      added.push({
        id: `att-${Date.now()}-${i}`,
        file_name: f.name,
        file_type: isZip ? 'ZIP' : 'PDF',
        file_size_label: `${sizeMb} MB`
      });
    }
    setFormAttachments((prev) => [...prev, ...added]);
    e.target.value = '';
  };

  const handleRegisterDocument = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formSubject.trim()) {
      notify('กรุณากรอกเรื่องหนังสือราชการ', 'error');
      return;
    }
    setSubmitting(true);
    try {
      const resp = await fetch('/api/e-saraban/documents', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          doc_type: formDocType,
          urgency: formUrgency,
          reg_number: formRegNumber,
          book_number: formBookNumber,
          subject: formSubject,
          from_agency: formFromAgency,
          to_recipient: formToRecipient,
          issued_date: formIssuedDate,
          received_date: formReceivedDate,
          is_central_circular: formIsCentralCircular,
          is_pinned: formIsPinned,
          summary_note: formSummaryNote,
          attachments: formAttachments
        })
      });
      const json = await resp.json();
      if (json.success && json.data) {
        setState(json.data);
        notify(json.message, 'success');
        setFormRegNumber('');
        setFormBookNumber('');
        setFormSubject('');
        setFormSummaryNote('');
        setActiveTab('inbox');
      } else {
        notify(json.error || 'ลงทะเบียนหนังสือไม่สำเร็จ', 'error');
      }
    } catch {
      notify('เกิดข้อผิดพลาดในการลงทะเบียนหนังสือราชการ', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const getUrgencyBadgeClass = (urgency: SarabanUrgencyLevel) => {
    switch (urgency) {
      case 'MOST_URGENT':
        return 'bg-rose-600 text-white border-rose-700';
      case 'VERY_URGENT':
        return 'bg-orange-500 text-white border-orange-600';
      case 'URGENT':
        return 'bg-amber-100 text-amber-900 border-amber-300';
      default:
        return 'bg-slate-100 text-slate-700 border-slate-300';
    }
  };

  const getDocTypeBadge = (dt: SarabanDocType) => {
    if (dt === 'INBOUND') {
      return { label: 'ทะเบียนหนังสือรับ', cls: 'bg-sky-50 text-sky-900 border-sky-200' };
    }
    if (dt === 'OUTBOUND') {
      return { label: 'ทะเบียนหนังสือส่ง', cls: 'bg-emerald-50 text-emerald-900 border-emerald-200' };
    }
    return { label: 'บันทึกข้อความภายใน', cls: 'bg-indigo-50 text-indigo-900 border-indigo-200' };
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-[#0F2C59] via-[#163A70] to-[#1E498A] rounded-2xl p-5 sm:p-6 text-white shadow-sm border border-slate-800/30">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-lg bg-white/10 border border-white/20 text-xs font-bold text-amber-300">
              <FileText className="w-3.5 h-3.5" />
              <span>กลุ่มงานบริหารทรัพยากร / งานธุรการและสารบรรณกลาง</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight">
              ระบบสารบรรณอิเล็กทรอนิกส์ (E-Saraban & Audit Trail)
            </h1>
            <p className="text-xs sm:text-sm text-slate-200 max-w-3xl">
              ลงทะเบียนรับ-ส่งหนังสือราชการ แนบไฟล์ PDF/ZIP กำหนดระดับความเร่งด่วน เวียนแจ้ง &ldquo;หนังสือกองกลาง&rdquo; ถึงบุคลากรทุกคนอัตโนมัติ ปักหมุดหนังสือสำคัญ และตรวจสอบศูนย์สรุปการเปิดอ่านพร้อมวันเวลาที่เปิดอ่านจริง
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setActiveTab('register')}
              className="px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-xs sm:text-sm flex items-center gap-2 transition cursor-pointer shadow-xs"
            >
              <Plus className="w-4 h-4" />
              <span>ลงทะเบียนรับ-ส่งหนังสือราชการ</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('audit_center')}
              className="px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white border border-white/25 font-bold text-xs sm:text-sm flex items-center gap-2 transition cursor-pointer"
            >
              <BookOpenCheck className="w-4 h-4 text-amber-300" />
              <span>ศูนย์สรุปการเปิดอ่าน</span>
            </button>
            <button
              type="button"
              onClick={fetchState}
              className="p-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/15 transition cursor-pointer"
              title="รีเฟรชข้อมูล"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mt-5">
          <div className="bg-white/10 border border-white/15 rounded-xl p-3.5">
            <div className="text-xs text-slate-300 font-semibold">ทะเบียนหนังสือราชการทั้งหมด</div>
            <div className="text-2xl font-extrabold mt-1 font-mono">{summaryStats.total} ฉบับ</div>
            <div className="text-[11px] text-amber-200 mt-0.5">รับเข้า / ส่งออก / บันทึกข้อความ</div>
          </div>
          <div className="bg-white/10 border border-white/15 rounded-xl p-3.5">
            <div className="text-xs text-slate-300 font-semibold">ปักหมุดหนังสือสำคัญบนสุด (Pinned)</div>
            <div className="text-2xl font-extrabold mt-1 font-mono text-amber-300">
              {summaryStats.pinnedCount} ฉบับ
            </div>
            <div className="text-[11px] text-slate-300 mt-0.5">แสดงผลบนสุดของกล่องรับหนังสือเสมอ</div>
          </div>
          <div className="bg-white/10 border border-white/15 rounded-xl p-3.5">
            <div className="text-xs text-slate-300 font-semibold">หนังสือกองกลาง (เวียนบุคลากรทุกคน)</div>
            <div className="text-2xl font-extrabold mt-1 font-mono text-emerald-300">
              {summaryStats.circularCount} ฉบับ
            </div>
            <div className="text-[11px] text-slate-300 mt-0.5">แจ้งเตือนอัตโนมัติทุกกลุ่มงาน</div>
          </div>
          <div className="bg-white/10 border border-white/15 rounded-xl p-3.5">
            <div className="text-xs text-slate-300 font-semibold">อัตราการเปิดอ่านเฉลี่ยทั้งวิทยาลัยฯ</div>
            <div className="text-2xl font-extrabold mt-1 font-mono text-sky-300">
              {summaryStats.overallReadPct}%
            </div>
            <div className="text-[11px] text-slate-300 mt-0.5">บันทึก Timestamp เวลาเปิดอ่านจริง</div>
          </div>
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="bg-white border border-slate-200 rounded-2xl p-2 flex flex-wrap items-center gap-2 shadow-2xs">
        <button
          type="button"
          onClick={() => setActiveTab('inbox')}
          className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold flex items-center gap-2 transition cursor-pointer ${
            activeTab === 'inbox'
              ? 'bg-[#0F2C59] text-white'
              : 'text-slate-700 hover:bg-slate-100'
          }`}
        >
          <FileText className="w-4 h-4" />
          <span>กล่องรับ-ส่งหนังสือราชการ & ปักหมุดหนังสือสำคัญ ({documents.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('register')}
          className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold flex items-center gap-2 transition cursor-pointer ${
            activeTab === 'register'
              ? 'bg-[#0F2C59] text-white'
              : 'text-slate-700 hover:bg-slate-100'
          }`}
        >
          <Upload className="w-4 h-4" />
          <span>ลงทะเบียนรับ-ส่งหนังสือใหม่ (แนบ PDF/ZIP & เวียนหนังสือกองกลาง)</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('audit_center')}
          className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold flex items-center gap-2 transition cursor-pointer ${
            activeTab === 'audit_center'
              ? 'bg-[#0F2C59] text-white'
              : 'text-slate-700 hover:bg-slate-100'
          }`}
        >
          <BookOpenCheck className="w-4 h-4" />
          <span>ศูนย์สรุปการเปิดอ่าน (Audit Trail & Read Receipts)</span>
        </button>
      </div>

      {/* TAB 1: INBOX & PINNED DOCUMENTS */}
      {activeTab === 'inbox' && (
        <div className="space-y-4">
          {/* Filter Bar */}
          <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-2xs flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {(['ALL', 'INBOUND', 'OUTBOUND', 'INTERNAL_MEMO'] as const).map((dt) => (
                <button
                  key={dt}
                  type="button"
                  onClick={() => setDocTypeFilter(dt)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                    docTypeFilter === dt
                      ? 'bg-[#0F2C59] text-white border-[#0F2C59]'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {dt === 'ALL'
                    ? 'ทุกประเภทหนังสือ'
                    : dt === 'INBOUND'
                      ? 'หนังสือรับ'
                      : dt === 'OUTBOUND'
                        ? 'หนังสือส่ง'
                        : 'บันทึกข้อความ'}
                </button>
              ))}

              <select
                value={urgencyFilter}
                onChange={(e) => setUrgencyFilter(e.target.value as 'ALL' | SarabanUrgencyLevel)}
                className="px-3 py-1.5 rounded-xl text-xs font-bold border border-slate-200 bg-slate-50 text-slate-800"
              >
                <option value="ALL">ทุกระดับความเร่งด่วน</option>
                <option value="MOST_URGENT">ด่วนที่สุด</option>
                <option value="VERY_URGENT">ด่วนมาก</option>
                <option value="URGENT">ด่วน</option>
                <option value="NORMAL">ปกติ</option>
              </select>

              <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-bold bg-amber-50 text-amber-900 border border-amber-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={onlyCentralCircular}
                  onChange={(e) => setOnlyCentralCircular(e.target.checked)}
                  className="rounded text-[#0F2C59]"
                />
                <span>เฉพาะหนังสือกองกลาง (เวียนทุกคน)</span>
              </label>
            </div>

            <div className="relative w-full lg:w-80">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ค้นหาเลขทะเบียนรับ-ส่ง, ที่หนังสือ, เรื่อง..."
                className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0F2C59]"
              />
            </div>
          </div>

          {/* Document Cards List (Pinned always at top) */}
          <div className="space-y-3">
            {filteredDocuments.map((doc) => {
              const totalStaff = doc.read_receipts.length;
              const readStaff = doc.read_receipts.filter((r) => r.has_read).length;
              const unreadStaff = totalStaff - readStaff;
              const readPct = totalStaff > 0 ? Math.round((readStaff / totalStaff) * 100) : 0;
              const typeBadge = getDocTypeBadge(doc.doc_type);

              return (
                <div
                  key={doc.id}
                  className={`rounded-2xl border p-4 sm:p-5 transition shadow-2xs ${
                    doc.is_pinned
                      ? 'bg-amber-50/70 border-amber-300 ring-1 ring-amber-300/60'
                      : 'bg-white border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                    <div className="space-y-2 flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        {doc.is_pinned && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-xs font-extrabold bg-amber-400 text-slate-950">
                            <Pin className="w-3.5 h-3.5" />
                            <span>ปักหมุดหนังสือสำคัญบนสุด</span>
                          </span>
                        )}
                        <span
                          className={`px-2.5 py-0.5 rounded-md text-xs font-extrabold border ${getUrgencyBadgeClass(
                            doc.urgency
                          )}`}
                        >
                          ความเร่งด่วน: {doc.urgency_label}
                        </span>
                        <span
                          className={`px-2.5 py-0.5 rounded-md text-xs font-bold border ${typeBadge.cls}`}
                        >
                          {typeBadge.label}
                        </span>
                        <span className="px-2.5 py-0.5 rounded-md text-xs font-mono font-bold bg-slate-100 text-slate-800 border border-slate-200">
                          {doc.reg_number} | ที่ {doc.book_number}
                        </span>
                        {doc.is_central_circular && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-xs font-extrabold bg-emerald-100 text-emerald-900 border border-emerald-300">
                            <Users className="w-3.5 h-3.5" />
                            <span>หนังสือกองกลาง (เวียนแจ้งบุคลากรทุกคนอัตโนมัติ)</span>
                          </span>
                        )}
                      </div>

                      <h3 className="text-base sm:text-lg font-extrabold text-slate-900 leading-snug">
                        {doc.subject}
                      </h3>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs text-slate-600">
                        <div>
                          <span className="font-bold text-slate-800">จากหน่วยงาน:</span>{' '}
                          {doc.from_agency}
                        </div>
                        <div>
                          <span className="font-bold text-slate-800">เรียน / ถึง:</span>{' '}
                          {doc.to_recipient}
                        </div>
                        <div>
                          <span className="font-bold text-slate-800">ลงวันที่:</span>{' '}
                          {doc.issued_date} |{' '}
                          <span className="font-bold text-slate-800">วันที่รับ/ส่ง:</span>{' '}
                          {doc.received_date}
                        </div>
                        <div>
                          <span className="font-bold text-slate-800">ผู้ลงทะเบียนสารบรรณ:</span>{' '}
                          {doc.created_by_name}
                        </div>
                      </div>

                      {doc.summary_note && (
                        <p className="text-xs text-slate-600 bg-slate-50 border border-slate-200/80 rounded-xl px-3 py-2">
                          <span className="font-bold text-slate-800">สรุปสาระสำคัญ/เกษียนหนังสือ:</span>{' '}
                          {doc.summary_note}
                        </p>
                      )}

                      {/* Attachments PDF/ZIP */}
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        {doc.attachments.map((att) => (
                          <span
                            key={att.id}
                            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold bg-slate-100 text-slate-800 border border-slate-200"
                          >
                            {att.file_type === 'ZIP' ? (
                              <FileArchive className="w-3.5 h-3.5 text-amber-600" />
                            ) : (
                              <FileText className="w-3.5 h-3.5 text-rose-600" />
                            )}
                            <span>{att.file_name}</span>
                            <span className="text-slate-500 font-mono">({att.file_size_label})</span>
                          </span>
                        ))}
                      </div>
                    </div>

                    {/* Right Column: Read Progress & Actions */}
                    <div className="lg:w-72 shrink-0 bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-3">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-extrabold text-slate-800">สถานะการเปิดอ่านบุคลากร</span>
                        <span className="font-mono font-extrabold text-[#0F2C59]">
                          {readPct}% ({readStaff}/{totalStaff})
                        </span>
                      </div>
                      <div className="w-full h-2.5 bg-slate-200 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-emerald-600 rounded-full transition-all"
                          style={{ width: `${readPct}%` }}
                        />
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-slate-600">
                        <span className="text-emerald-700 font-bold">
                          เปิดอ่านแล้ว {readStaff} ท่าน
                        </span>
                        <span className="text-rose-700 font-bold">
                          ยังไม่อ่าน {unreadStaff} ท่าน
                        </span>
                      </div>

                      <div className="flex flex-col gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => handleTogglePin(doc)}
                          className={`w-full px-3 py-2 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 border transition cursor-pointer ${
                            doc.is_pinned
                              ? 'bg-amber-200/80 hover:bg-amber-300 text-amber-950 border-amber-400'
                              : 'bg-white hover:bg-amber-50 text-slate-800 border-slate-300'
                          }`}
                        >
                          {doc.is_pinned ? (
                            <>
                              <PinOff className="w-3.5 h-3.5" />
                              <span>ถอนหมุดหนังสือสำคัญ</span>
                            </>
                          ) : (
                            <>
                              <Pin className="w-3.5 h-3.5 text-amber-600" />
                              <span>ปักหมุดหนังสือสำคัญ (Pin บนสุด)</span>
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setAuditModalDocId(doc.id);
                            setActiveTab('audit_center');
                          }}
                          className="w-full px-3 py-2 rounded-xl text-xs font-extrabold bg-[#0F2C59] hover:bg-[#183d78] text-white flex items-center justify-center gap-1.5 transition cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>เปิดหน้าต่างศูนย์สรุปการเปิดอ่าน</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleMarkReadForStaff(doc.id)}
                          className="w-full px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-200 flex items-center justify-center gap-1.5 transition cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
                          <span>ลงชื่อเปิดอ่านหนังสือฉบับนี้ทันที</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 2: REGISTER NEW OFFICIAL DOCUMENT */}
      {activeTab === 'register' && (
        <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-2xs">
          <div className="border-b border-slate-200 pb-4 mb-5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-extrabold text-slate-900">
                แบบฟอร์มลงทะเบียนรับ-ส่งหนังสือราชการ (E-Saraban Registration)
              </h2>
              <p className="text-xs text-slate-600">
                รองรับการแนบไฟล์ PDF หรือ ZIP กำหนดชั้นความเร็ว และตัวเลือก &ldquo;หนังสือกองกลาง&rdquo; เพื่อเวียนแจ้งบุคลากรทุกคนอัตโนมัติ
              </p>
            </div>
          </div>

          <form onSubmit={handleRegisterDocument} className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  ประเภททะเบียนหนังสือ
                </label>
                <select
                  value={formDocType}
                  onChange={(e) => setFormDocType(e.target.value as SarabanDocType)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl bg-white"
                >
                  <option value="INBOUND">ทะเบียนหนังสือรับ (ภายนอก)</option>
                  <option value="OUTBOUND">ทะเบียนหนังสือส่ง (ออกภายนอก)</option>
                  <option value="INTERNAL_MEMO">บันทึกข้อความภายในวิทยาลัยฯ</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  ระดับความเร่งด่วน
                </label>
                <select
                  value={formUrgency}
                  onChange={(e) => setFormUrgency(e.target.value as SarabanUrgencyLevel)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl bg-white font-bold"
                >
                  <option value="NORMAL">ปกติ</option>
                  <option value="URGENT">ด่วน</option>
                  <option value="VERY_URGENT">ด่วนมาก</option>
                  <option value="MOST_URGENT">ด่วนที่สุด</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  เลขทะเบียนรับ/ส่ง (เว้นว่างเพื่อรันอัตโนมัติ)
                </label>
                <input
                  type="text"
                  value={formRegNumber}
                  onChange={(e) => setFormRegNumber(e.target.value)}
                  placeholder="เช่น รับที่ 0421/2569"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  ที่หนังสือราชการ
                </label>
                <input
                  type="text"
                  value={formBookNumber}
                  onChange={(e) => setFormBookNumber(e.target.value)}
                  placeholder="เช่น รย 51009/ว 1280"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                เรื่องหนังสือราชการ <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                required
                value={formSubject}
                onChange={(e) => setFormSubject(e.target.value)}
                placeholder="ระบุหัวข้อเรื่องหนังสือราชการ..."
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  จากหน่วยงาน / ผู้ส่ง
                </label>
                <input
                  type="text"
                  value={formFromAgency}
                  onChange={(e) => setFormFromAgency(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  เรียน / ผู้รับหนังสือ
                </label>
                <input
                  type="text"
                  value={formToRecipient}
                  onChange={(e) => setFormToRecipient(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  ลงวันที่ในหนังสือ
                </label>
                <input
                  type="date"
                  value={formIssuedDate}
                  onChange={(e) => setFormIssuedDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  วันที่ลงทะเบียนรับ/ส่ง
                </label>
                <input
                  type="date"
                  value={formReceivedDate}
                  onChange={(e) => setFormReceivedDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl"
                />
              </div>
            </div>

            {/* Central Circular & Pin Toggles */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <label className="flex items-start gap-3 p-4 rounded-xl border-2 border-emerald-300 bg-emerald-50/70 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formIsCentralCircular}
                  onChange={(e) => setFormIsCentralCircular(e.target.checked)}
                  className="mt-1 w-4 h-4 rounded text-emerald-700"
                />
                <div>
                  <div className="text-sm font-extrabold text-emerald-950 flex items-center gap-1.5">
                    <Users className="w-4 h-4 text-emerald-700" />
                    <span>กำหนดเป็น &ldquo;หนังสือกองกลาง&rdquo; (เวียนแจ้งบุคลากรทุกคนอัตโนมัติ)</span>
                  </div>
                  <p className="text-xs text-emerald-800 mt-0.5">
                    เมื่อเลือกตัวเลือกนี้ ระบบจะกระจายหนังสือไปยังกล่องข้อความของบุคลากรทุกคนในวิทยาลัยฯ พร้อมสร้างรายการติดตามการเปิดอ่านรายบุคคลทันที
                  </p>
                </div>
              </label>

              <label className="flex items-start gap-3 p-4 rounded-xl border-2 border-amber-300 bg-amber-50/70 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formIsPinned}
                  onChange={(e) => setFormIsPinned(e.target.checked)}
                  className="mt-1 w-4 h-4 rounded text-amber-600"
                />
                <div>
                  <div className="text-sm font-extrabold text-amber-950 flex items-center gap-1.5">
                    <Pin className="w-4 h-4 text-amber-700" />
                    <span>ปักหมุดหนังสือสำคัญ (Pin ไว้บนสุดของกล่องรับหนังสือ)</span>
                  </div>
                  <p className="text-xs text-amber-800 mt-0.5">
                    ตรึงหนังสือราชการฉบับนี้ไว้แถวบนสุดของกล่องรับหนังสือ เพื่อให้ผู้บริหารและบุคลากรเห็นเป็นลำดับแรก
                  </p>
                </div>
              </label>
            </div>

            {/* PDF / ZIP Attachments */}
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-extrabold text-slate-800">
                    ไฟล์แนบหนังสือราชการ (รองรับไฟล์ .PDF และ .ZIP)
                  </div>
                  <div className="text-[11px] text-slate-500">
                    สามารถแนบไฟล์สแกนหนังสือราชการ (.pdf) หรือแฟ้มเอกสารแนบท้ายบีบอัด (.zip)
                  </div>
                </div>
                <label className="px-3.5 py-2 rounded-xl bg-[#0F2C59] hover:bg-[#193f7a] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>เลือกไฟล์ PDF / ZIP แนบเพิ่ม</span>
                  <input
                    type="file"
                    accept=".pdf,.zip,application/pdf,application/zip"
                    multiple
                    onChange={handleFileUploadChange}
                    className="hidden"
                  />
                </label>
              </div>

              <div className="flex flex-wrap gap-2">
                {formAttachments.map((att) => (
                  <div
                    key={att.id}
                    className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-bold text-slate-800"
                  >
                    {att.file_type === 'ZIP' ? (
                      <FileArchive className="w-4 h-4 text-amber-600" />
                    ) : (
                      <FileText className="w-4 h-4 text-rose-600" />
                    )}
                    <span>{att.file_name}</span>
                    <span className="text-slate-400 font-mono">({att.file_size_label})</span>
                    <button
                      type="button"
                      onClick={() =>
                        setFormAttachments((prev) => prev.filter((x) => x.id !== att.id))
                      }
                      className="text-rose-600 hover:text-rose-800 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                บันทึกย่อ / ความเห็นเจ้าหน้าที่สารบรรณกลาง
              </label>
              <textarea
                rows={2}
                value={formSummaryNote}
                onChange={(e) => setFormSummaryNote(e.target.value)}
                placeholder="ระบุรายละเอียดการเกษียนหนังสือ หรือข้อสั่งการเพิ่มเติม..."
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-xl"
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setActiveTab('inbox')}
                className="px-4 py-2.5 rounded-xl border border-slate-300 text-slate-700 text-xs sm:text-sm font-bold hover:bg-slate-100 cursor-pointer"
              >
                ยกเลิก
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-5 py-2.5 rounded-xl bg-[#0F2C59] hover:bg-[#193f7a] text-white text-xs sm:text-sm font-extrabold flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <Send className="w-4 h-4" />
                <span>
                  {submitting
                    ? 'กำลังลงทะเบียนและเวียนหนังสือ...'
                    : 'บันทึกทะเบียนหนังสือราชการ & เวียนแจ้งทันที'}
                </span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* TAB 3: ศูนย์สรุปการเปิดอ่าน (AUDIT TRAIL & READ RECEIPT CENTER) */}
      {activeTab === 'audit_center' && (
        <div className="space-y-4">
          {/* Document Selector Bar */}
          <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-2xs space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div>
                <h2 className="text-base sm:text-lg font-extrabold text-slate-900 flex items-center gap-2">
                  <BookOpenCheck className="w-5 h-5 text-[#0F2C59]" />
                  <span>
                    หน้าต่าง &ldquo;ศูนย์สรุปการเปิดอ่าน&rdquo; (Read Receipt & Real-Time Timestamp Audit)
                  </span>
                </h2>
                <p className="text-xs text-slate-600">
                  แสดงรายชื่อและเปอร์เซ็นต์ของบุคลากรที่เปิดอ่านแล้วและยังไม่อ่าน พร้อมบันทึกวันเวลาที่เปิดอ่านจริงรายบุคคล
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold text-slate-700">เลือกหนังสือราชการ:</span>
                <select
                  value={activeAuditDoc?.id || ''}
                  onChange={(e) => setAuditModalDocId(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm font-bold text-slate-900 bg-slate-50 max-w-md"
                >
                  {documents.map((d) => (
                    <option key={d.id} value={d.id}>
                      [{d.reg_number}] {d.book_number} — {d.subject.slice(0, 55)}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {activeAuditDoc && (() => {
              const total = activeAuditDoc.read_receipts.length;
              const readList = activeAuditDoc.read_receipts.filter((r) => r.has_read);
              const unreadList = activeAuditDoc.read_receipts.filter((r) => !r.has_read);
              const readPct = total > 0 ? Math.round((readList.length / total) * 100) : 0;
              const unreadPct = total > 0 ? 100 - readPct : 0;

              const displayedReceipts = activeAuditDoc.read_receipts.filter((r) => {
                if (auditReceiptFilter === 'READ') return r.has_read;
                if (auditReceiptFilter === 'UNREAD') return !r.has_read;
                return true;
              });

              return (
                <div className="space-y-4">
                  {/* Selected Document Summary & Progress Bars */}
                  <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="px-2.5 py-0.5 rounded-md text-xs font-mono font-bold bg-[#0F2C59] text-white">
                            {activeAuditDoc.reg_number} | {activeAuditDoc.book_number}
                          </span>
                          <span
                            className={`px-2.5 py-0.5 rounded-md text-xs font-bold border ${getUrgencyBadgeClass(
                              activeAuditDoc.urgency
                            )}`}
                          >
                            {activeAuditDoc.urgency_label}
                          </span>
                        </div>
                        <div className="text-sm sm:text-base font-extrabold text-slate-900">
                          {activeAuditDoc.subject}
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        <div className="text-right">
                          <div className="text-xs text-slate-500 font-bold">
                            เปอร์เซ็นต์เปิดอ่านแล้ว
                          </div>
                          <div className="text-2xl font-extrabold font-mono text-emerald-700">
                            {readPct}% ({readList.length}/{total} ท่าน)
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="bg-white border border-emerald-200 rounded-xl p-3 flex items-center justify-between">
                        <div>
                          <div className="text-xs font-bold text-emerald-800">
                            บุคลากรที่เปิดอ่านแล้ว
                          </div>
                          <div className="text-xl font-extrabold font-mono text-emerald-700">
                            {readList.length} ท่าน ({readPct}%)
                          </div>
                        </div>
                        <CheckCircle2 className="w-8 h-8 text-emerald-500" />
                      </div>

                      <div className="bg-white border border-rose-200 rounded-xl p-3 flex items-center justify-between">
                        <div>
                          <div className="text-xs font-bold text-rose-800">
                            บุคลากรที่ยังไม่อ่าน
                          </div>
                          <div className="text-xl font-extrabold font-mono text-rose-700">
                            {unreadList.length} ท่าน ({unreadPct}%)
                          </div>
                        </div>
                        <AlertTriangle className="w-8 h-8 text-rose-500" />
                      </div>

                      <div className="bg-white border border-slate-200 rounded-xl p-3 flex items-center justify-between">
                        <div>
                          <div className="text-xs font-bold text-slate-700">
                            ผู้รับหนังสือเวียนทั้งหมด
                          </div>
                          <div className="text-xl font-extrabold font-mono text-slate-900">
                            {total} ท่าน (100%)
                          </div>
                        </div>
                        <Building2 className="w-8 h-8 text-slate-400" />
                      </div>
                    </div>
                  </div>

                  {/* ตารางสรุปเปอร์เซ็นต์การเปิดอ่านจริงรายกลุ่มงาน (Department Read Percentage Summary Table) */}
                  {(() => {
                    const deptMap = new Map<
                      string,
                      { dept: string; total: number; read: number; unread: number }
                    >();
                    for (const r of activeAuditDoc.read_receipts) {
                      const key = r.department_name || 'กลุ่มงานส่วนกลาง';
                      const cur = deptMap.get(key) || {
                        dept: key,
                        total: 0,
                        read: 0,
                        unread: 0
                      };
                      cur.total += 1;
                      if (r.has_read) cur.read += 1;
                      else cur.unread += 1;
                      deptMap.set(key, cur);
                    }
                    const deptRows = Array.from(deptMap.values());

                    return (
                      <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
                        <div className="flex items-center justify-between">
                          <h3 className="text-xs sm:text-sm font-extrabold text-slate-900 flex items-center gap-2">
                            <Building2 className="w-4 h-4 text-[#0F2C59]" />
                            <span>
                              ตารางสรุปเปอร์เซ็นต์การเปิดอ่านจริงรายกลุ่มงาน (Department Read-Rate Breakdown)
                            </span>
                          </h3>
                          <span className="text-xs font-bold text-slate-500">
                            รวม {deptRows.length} กลุ่มงาน
                          </span>
                        </div>
                        <div className="w-full max-w-full overflow-x-auto border border-slate-200 rounded-xl">
                          <table className="w-full min-w-[680px] text-left border-collapse text-xs sm:text-sm">
                            <thead>
                              <tr className="bg-slate-100 text-slate-700 text-xs font-extrabold border-b border-slate-200">
                                <th className="py-2.5 px-4">กลุ่มงาน / ฝ่าย / แผนกวิชา</th>
                                <th className="py-2.5 px-4 text-center">บุคลากรทั้งหมด</th>
                                <th className="py-2.5 px-4 text-center">เปิดอ่านแล้ว</th>
                                <th className="py-2.5 px-4 text-center">ยังไม่อ่าน</th>
                                <th className="py-2.5 px-4">เปอร์เซ็นต์การเปิดอ่านจริงรายกลุ่มงาน</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200">
                              {deptRows.map((row) => {
                                const pct =
                                  row.total > 0
                                    ? Math.round((row.read / row.total) * 100)
                                    : 0;
                                return (
                                  <tr key={row.dept} className="hover:bg-slate-50/80">
                                    <td className="py-2.5 px-4 font-extrabold text-slate-900">
                                      {row.dept}
                                    </td>
                                    <td className="py-2.5 px-4 text-center font-mono font-bold text-slate-700">
                                      {row.total} ท่าน
                                    </td>
                                    <td className="py-2.5 px-4 text-center font-mono font-extrabold text-emerald-700">
                                      {row.read} ท่าน
                                    </td>
                                    <td className="py-2.5 px-4 text-center font-mono font-extrabold text-rose-700">
                                      {row.unread} ท่าน
                                    </td>
                                    <td className="py-2.5 px-4">
                                      <div className="flex items-center gap-2.5">
                                        <div className="flex-1 h-2 bg-slate-200 rounded-full overflow-hidden min-w-[90px]">
                                          <div
                                            className={`h-full rounded-full ${
                                              pct === 100
                                                ? 'bg-emerald-600'
                                                : pct >= 50
                                                  ? 'bg-sky-600'
                                                  : 'bg-amber-500'
                                            }`}
                                            style={{ width: `${pct}%` }}
                                          />
                                        </div>
                                        <span className="font-mono font-extrabold text-slate-900 w-12 text-right">
                                          {pct}%
                                        </span>
                                      </div>
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    );
                  })()}

                  {/* Filter Pills */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {(
                        [
                          { id: 'ALL', label: `ทั้งหมด (${total})` },
                          { id: 'READ', label: `เปิดอ่านแล้ว (${readList.length})` },
                          { id: 'UNREAD', label: `ยังไม่อ่าน (${unreadList.length})` }
                        ] as const
                      ).map((tab) => (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setAuditReceiptFilter(tab.id)}
                          className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold border transition cursor-pointer ${
                            auditReceiptFilter === tab.id
                              ? 'bg-[#0F2C59] text-white border-[#0F2C59]'
                              : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                          }`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Staff Read Receipt Table */}
                  <div className="w-full max-w-full overflow-x-auto border border-slate-200 rounded-2xl">
                    <table className="w-full min-w-[760px] text-left border-collapse">
                      <thead>
                        <tr className="bg-slate-100 text-slate-700 text-xs font-extrabold border-b border-slate-200">
                          <th className="py-3 px-4">รหัสบุคลากร</th>
                          <th className="py-3 px-4">ชื่อ-นามสกุล / ตำแหน่ง</th>
                          <th className="py-3 px-4">กลุ่มงาน / แผนกวิชา</th>
                          <th className="py-3 px-4">สถานะการเปิดอ่าน</th>
                          <th className="py-3 px-4">วัน-เวลาที่เปิดอ่านจริง (Audit Timestamp)</th>
                          <th className="py-3 px-4 text-right">การดำเนินการ</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 text-xs sm:text-sm">
                        {displayedReceipts.map((rcp) => (
                          <tr key={rcp.staff_id} className="hover:bg-slate-50/80">
                            <td className="py-3 px-4 font-mono font-bold text-slate-700">
                              {rcp.staff_code}
                            </td>
                            <td className="py-3 px-4">
                              <div className="font-extrabold text-slate-900">{rcp.full_name}</div>
                              <div className="text-xs text-slate-500">{rcp.position_title}</div>
                            </td>
                            <td className="py-3 px-4 text-slate-700 font-medium">
                              {rcp.department_name}
                            </td>
                            <td className="py-3 px-4">
                              {rcp.has_read ? (
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-extrabold bg-emerald-100 text-emerald-900 border border-emerald-300">
                                  <Check className="w-3.5 h-3.5" />
                                  <span>เปิดอ่านแล้ว</span>
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-extrabold bg-rose-100 text-rose-900 border border-rose-300">
                                  <Clock className="w-3.5 h-3.5" />
                                  <span>ยังไม่อ่าน</span>
                                </span>
                              )}
                            </td>
                            <td className="py-3 px-4 font-mono text-xs">
                              {rcp.read_at ? (
                                <span className="text-emerald-800 font-bold">
                                  {new Date(rcp.read_at).toLocaleString('th-TH', {
                                    dateStyle: 'medium',
                                    timeStyle: 'medium'
                                  })}
                                </span>
                              ) : (
                                <span className="text-slate-400">รอการเปิดอ่านหนังสือ</span>
                              )}
                            </td>
                            <td className="py-3 px-4 text-right">
                              {!rcp.has_read ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleMarkReadForStaff(
                                      activeAuditDoc.id,
                                      rcp.staff_id,
                                      rcp.full_name
                                    )
                                  }
                                  className="px-3 py-1.5 rounded-lg bg-[#0F2C59] hover:bg-[#1a4380] text-white text-xs font-bold cursor-pointer"
                                >
                                  บันทึกเปิดอ่านจริงทันที
                                </button>
                              ) : (
                                <span className="text-xs text-emerald-700 font-bold">
                                  ยืนยันเวลาเปิดอ่านแล้ว
                                </span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              );
            })()}
          </div>
        </div>
      )}
    </div>
  );
};
