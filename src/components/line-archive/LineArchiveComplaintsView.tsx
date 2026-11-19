/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * คลังประวัติการสนทนาและข้อร้องเรียน LINE (LINE Archive & Complaints)
 * 1. Chat & Media Vault: แยก 2 แท็บ (กลุ่มไลน์สำคัญของวิทยาลัยฯ / ผู้ปกครองและบุคคลภายนอกผ่าน LINE OA) + ค้นหา + ส่งออกหลักฐานราชการ
 * 2. Parent Complaint Tracker: จัดการเรื่องร้องเรียนจากผู้ปกครอง (รับเรื่องแล้ว -> กำลังตรวจสอบ -> เสร็จสิ้น) + มอบหมายกลุ่มงาน + ตอบกลับผู้ปกครอง
 */

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  MessageSquare,
  Users,
  AlertTriangle,
  Search,
  Download,
  RefreshCw,
  FileText,
  Image as ImageIcon,
  Send,
  Plus,
  CheckCircle2,
  Clock,
  ShieldCheck,
  X,
  FileUp
} from 'lucide-react';
import type { EnrichedAuthUser } from '../AuthLoginView.tsx';

type LineVaultChannel = 'COLLEGE_GROUP' | 'PARENT_LINE_OA';
type ParentComplaintStatus = 'RECEIVED' | 'INVESTIGATING' | 'RESOLVED';

interface LineArchiveMessage {
  id: string;
  msg_code: string;
  channel: LineVaultChannel;
  room_name: string;
  sender_name: string;
  sender_role: string;
  message_type: 'TEXT' | 'IMAGE' | 'FILE';
  content: string;
  media_file_name?: string | null;
  media_size_label?: string | null;
  media_data_url?: string | null;
  is_flagged_complaint: boolean;
  sent_at: string;
}

interface ComplaintReplyEntry {
  id: string;
  replied_by: string;
  department_name: string;
  reply_text: string;
  sent_via: 'LINE_OA_PUSH';
  sent_at: string;
}

interface ParentComplaintItem {
  id: string;
  ticket_code: string;
  source_line_msg_id?: string | null;
  parent_name: string;
  student_ref: string;
  line_display_name: string;
  category: string;
  subject: string;
  detail: string;
  priority: 'NORMAL' | 'URGENT';
  status: ParentComplaintStatus;
  assigned_department: string;
  assigned_officer?: string | null;
  replies: ComplaintReplyEntry[];
  created_at: string;
  updated_at: string;
}

interface LineArchiveComplaintsViewProps {
  currentUser: EnrichedAuthUser;
  onShowToast: (msg: string, type?: 'success' | 'error') => void;
}

const FIVE_DEPARTMENTS = [
  'กลุ่มงานบริหารทรัพยากร',
  'กลุ่มงานแผนงานและงบประมาณ',
  'กลุ่มงานวิชาการ',
  'กลุ่มงานพัฒนานักเรียน นักศึกษา',
  'กลุ่มงานกลยุทธ์และความร่วมมือ'
];

const COMPLAINT_STATUS_META: Record<
  ParentComplaintStatus,
  { label: string; badgeClass: string; icon: React.ComponentType<{ className?: string }> }
> = {
  RECEIVED: {
    label: 'รับเรื่องแล้ว',
    badgeClass: 'bg-sky-50 text-sky-800 border-sky-200',
    icon: Clock
  },
  INVESTIGATING: {
    label: 'กำลังตรวจสอบ',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
    icon: AlertTriangle
  },
  RESOLVED: {
    label: 'ดำเนินการแก้ไขเสร็จสิ้น',
    badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    icon: CheckCircle2
  }
};

function formatDateTimeTh(iso: string): string {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleString('th-TH', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  } catch {
    return iso;
  }
}

export const LineArchiveComplaintsView: React.FC<LineArchiveComplaintsViewProps> = ({
  onShowToast
}) => {
  // All React Hooks strictly at top level
  const [activeSection, setActiveSection] = useState<'vault' | 'complaints'>('vault');
  const [vaultChannel, setVaultChannel] = useState<LineVaultChannel>('COLLEGE_GROUP');
  const [messages, setMessages] = useState<LineArchiveMessage[]>([]);
  const [complaints, setComplaints] = useState<ParentComplaintItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Search & Date filter
  const [searchQuery, setSearchQuery] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [complaintStatusFilter, setComplaintStatusFilter] = useState<'ALL' | ParentComplaintStatus>('ALL');

  // Archive New Message Modal
  const [isArchiveModalOpen, setIsArchiveModalOpen] = useState(false);
  const [newChannel, setNewChannel] = useState<LineVaultChannel>('COLLEGE_GROUP');
  const [newRoomName, setNewRoomName] = useState('กลุ่มผู้บริหารและหัวหน้ากลุ่มงาน TRCT');
  const [newSenderName, setNewSenderName] = useState('');
  const [newMsgType, setNewMsgType] = useState<'TEXT' | 'IMAGE' | 'FILE'>('TEXT');
  const [newContent, setNewContent] = useState('');
  const [newMediaName, setNewMediaName] = useState('');
  const [newMediaSize, setNewMediaSize] = useState('');
  const [newMediaUrl, setNewMediaUrl] = useState<string | null>(null);
  const [isSavingMsg, setIsSavingMsg] = useState(false);

  // Manage Complaint Modal
  const [selectedComplaint, setSelectedComplaint] = useState<ParentComplaintItem | null>(null);
  const [editStatus, setEditStatus] = useState<ParentComplaintStatus>('INVESTIGATING');
  const [editDept, setEditDept] = useState(FIVE_DEPARTMENTS[3]);
  const [editOfficer, setEditOfficer] = useState('');
  const [replyText, setReplyText] = useState('');
  const [isSavingComplaint, setIsSavingComplaint] = useState(false);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetch('/api/line-archive/state');
      const json = await res.json();
      if (json?.success && json.data) {
        setMessages(Array.isArray(json.data.messages) ? json.data.messages : []);
        setComplaints(Array.isArray(json.data.complaints) ? json.data.complaints : []);
      } else {
        onShowToast(json?.error || 'ไม่สามารถโหลดคลังประวัติ LINE ได้', 'error');
      }
    } catch {
      onShowToast('เชื่อมต่อคลังประวัติ LINE ไม่สำเร็จ', 'error');
    } finally {
      setIsLoading(false);
    }
  }, [onShowToast]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const filteredVaultMessages = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return messages.filter((m) => {
      if (m.channel !== vaultChannel) return false;
      if (dateFilter && !m.sent_at.startsWith(dateFilter)) return false;
      if (!q) return true;
      return (
        m.content.toLowerCase().includes(q) ||
        m.sender_name.toLowerCase().includes(q) ||
        m.room_name.toLowerCase().includes(q) ||
        m.msg_code.toLowerCase().includes(q)
      );
    });
  }, [messages, vaultChannel, searchQuery, dateFilter]);

  const filteredComplaints = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return complaints.filter((c) => {
      if (complaintStatusFilter !== 'ALL' && c.status !== complaintStatusFilter) return false;
      if (!q) return true;
      return (
        c.ticket_code.toLowerCase().includes(q) ||
        c.parent_name.toLowerCase().includes(q) ||
        c.subject.toLowerCase().includes(q) ||
        c.detail.toLowerCase().includes(q) ||
        c.assigned_department.toLowerCase().includes(q)
      );
    });
  }, [complaints, complaintStatusFilter, searchQuery]);

  const handleExportEvidenceCsv = () => {
    if (filteredVaultMessages.length === 0) {
      onShowToast('ไม่พบข้อความสำหรับส่งออกหลักฐาน', 'error');
      return;
    }
    const headers = ['รหัสอ้างอิง', 'ช่องทาง', 'ชื่อกลุ่ม/LINE OA', 'ผู้ส่ง', 'ประเภท', 'เนื้อหาข้อความ', 'ไฟล์/รูปภาพแนบ', 'วันเวลาส่ง'];
    const rows = filteredVaultMessages.map((m) => [
      m.msg_code,
      m.channel === 'COLLEGE_GROUP' ? 'กลุ่มไลน์สำคัญของวิทยาลัยฯ' : 'LINE OA ผู้ปกครอง/บุคคลภายนอก',
      m.room_name,
      m.sender_name,
      m.message_type,
      m.content,
      m.media_file_name || '-',
      formatDateTimeTh(m.sent_at)
    ]);
    const csv =
      '\uFEFF' +
      [headers, ...rows]
        .map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
        .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `TRCT_LINE_Official_Evidence_${vaultChannel}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    onShowToast('ส่งออกประวัติการสนทนา LINE เป็นหลักฐานราชการ (.csv) เรียบร้อยแล้ว', 'success');
  };

  const handleUploadArchiveMedia = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      onShowToast('ขนาดไฟล์ต้องไม่เกิน 4 MB', 'error');
      return;
    }
    setNewMediaName(file.name);
    setNewMediaSize(`${Math.round(file.size / 1024)} KB`);
    setNewMsgType(file.type.startsWith('image/') ? 'IMAGE' : 'FILE');
    const reader = new FileReader();
    reader.onload = () => {
      setNewMediaUrl(typeof reader.result === 'string' ? reader.result : null);
    };
    reader.readAsDataURL(file);
  };

  const handleSaveArchiveMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRoomName.trim() || !newSenderName.trim() || !newContent.trim()) {
      onShowToast('กรุณากรอกชื่อห้อง ผู้ส่ง และข้อความ', 'error');
      return;
    }
    setIsSavingMsg(true);
    try {
      const res = await fetch('/api/line-archive/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          channel: newChannel,
          room_name: newRoomName.trim(),
          sender_name: newSenderName.trim(),
          message_type: newMsgType,
          content: newContent.trim(),
          media_file_name: newMediaName || null,
          media_size_label: newMediaSize || null,
          media_data_url: newMediaUrl
        })
      });
      const json = await res.json();
      if (json?.success && json.data) {
        setMessages((prev) => [json.data, ...prev]);
        setVaultChannel(newChannel);
        setIsArchiveModalOpen(false);
        setNewSenderName('');
        setNewContent('');
        setNewMediaName('');
        setNewMediaSize('');
        setNewMediaUrl(null);
        onShowToast('บันทึกประวัติข้อความ/สื่อ LINE ลงคลังหลักฐานเรียบร้อยแล้ว', 'success');
      } else {
        onShowToast(json?.error || 'ไม่สามารถบันทึกข้อความได้', 'error');
      }
    } catch {
      onShowToast('เกิดข้อผิดพลาดในการบันทึกข้อมูล', 'error');
    } finally {
      setIsSavingMsg(false);
    }
  };

  const handleEscalateToComplaint = async (msg: LineArchiveMessage) => {
    try {
      const res = await fetch('/api/line-archive/complaints', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          source_line_msg_id: msg.id,
          parent_name: msg.sender_name,
          line_display_name: msg.sender_name,
          category: 'ข้อร้องเรียนจาก LINE OA',
          subject: msg.content.slice(0, 80),
          detail: msg.content,
          priority: 'URGENT',
          assigned_department: 'กลุ่มงานพัฒนานักเรียน นักศึกษา'
        })
      });
      const json = await res.json();
      if (json?.success && json.data) {
        setComplaints((prev) => [json.data, ...prev]);
        setActiveSection('complaints');
        onShowToast(`เปิดเรื่องร้องเรียน ${json.data.ticket_code} เรียบร้อยแล้ว`, 'success');
      } else {
        onShowToast(json?.error || 'ไม่สามารถสร้างเรื่องร้องเรียนได้', 'error');
      }
    } catch {
      onShowToast('เกิดข้อผิดพลาดในการสร้างเรื่องร้องเรียน', 'error');
    }
  };

  const openComplaintManager = (c: ParentComplaintItem) => {
    setSelectedComplaint(c);
    setEditStatus(c.status);
    setEditDept(c.assigned_department);
    setEditOfficer(c.assigned_officer || '');
    setReplyText('');
  };

  const handleUpdateComplaint = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedComplaint) return;
    setIsSavingComplaint(true);
    try {
      const res = await fetch(`/api/line-archive/complaints/${selectedComplaint.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: editStatus,
          assigned_department: editDept,
          assigned_officer: editOfficer.trim(),
          reply_text: replyText.trim()
        })
      });
      const json = await res.json();
      if (json?.success && json.data) {
        setComplaints((prev) => prev.map((c) => (c.id === selectedComplaint.id ? json.data : c)));
        onShowToast(
          replyText.trim()
            ? `อัปเดตสถานะและส่งข้อความตอบกลับผู้ปกครองผ่าน LINE OA เรียบร้อย (${selectedComplaint.ticket_code})`
            : `อัปเดตสถานะเรื่องร้องเรียน ${selectedComplaint.ticket_code} เรียบร้อยแล้ว`,
          'success'
        );
        setSelectedComplaint(null);
      } else {
        onShowToast(json?.error || 'ไม่สามารถอัปเดตเรื่องร้องเรียนได้', 'error');
      }
    } catch {
      onShowToast('เกิดข้อผิดพลาดในการบันทึกเรื่องร้องเรียน', 'error');
    } finally {
      setIsSavingComplaint(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-12 h-12 rounded-xl bg-emerald-700 text-white flex items-center justify-center shrink-0">
              <MessageSquare className="w-6 h-6" />
            </div>
            <div>
              <div className="text-xs font-semibold text-slate-500">
                กลุ่มงานสื่อสารองค์กร / บริหารทั่วไป • สิทธิ์แอดมินและผู้ที่ได้รับมอบหมาย
              </div>
              <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 mt-0.5">
                คลังประวัติการสนทนาและข้อร้องเรียน LINE (LINE Archive &amp; Complaints)
              </h1>
              <p className="text-sm text-slate-600 mt-1">
                จัดเก็บประวัติแชท รูปภาพ และเอกสารจากกลุ่มไลน์สำคัญของวิทยาลัยฯ และ LINE OA ผู้ปกครอง พร้อมระบบติดตามและตอบกลับเรื่องร้องเรียน
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => setIsArchiveModalOpen(true)}
              className="px-4 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>บันทึกหลักฐานแชท/รูปภาพ</span>
            </button>
            <button
              type="button"
              onClick={handleExportEvidenceCsv}
              className="px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-sm font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Download className="w-4 h-4" />
              <span>ส่งออกหลักฐานราชการ</span>
            </button>
            <button
              type="button"
              onClick={() => void loadData()}
              disabled={isLoading}
              className="p-2.5 rounded-xl border border-slate-200 bg-white text-slate-600 cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {/* Main 2-Module Switcher */}
        <div className="flex flex-wrap items-center gap-2 pt-4 border-t border-slate-100">
          <button
            type="button"
            onClick={() => setActiveSection('vault')}
            className={`px-4 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1.5 cursor-pointer transition ${
              activeSection === 'vault'
                ? 'bg-[#0F2C59] text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>1. คลังประวัติแชทและรูปภาพ LINE (Chat &amp; Media Vault: {messages.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSection('complaints')}
            className={`px-4 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1.5 cursor-pointer transition ${
              activeSection === 'complaints'
                ? 'bg-amber-600 text-white'
                : 'bg-amber-50 text-amber-900 hover:bg-amber-100 border border-amber-200'
            }`}
          >
            <AlertTriangle className="w-4 h-4" />
            <span>2. ระบบจัดการเรื่องร้องเรียนผู้ปกครอง (Parent Complaints: {complaints.length})</span>
          </button>
        </div>
      </div>

      {/* SECTION 1: CHAT & MEDIA VAULT */}
      {activeSection === 'vault' && (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="p-5 border-b border-slate-100 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex items-center p-1 rounded-xl bg-slate-100 border border-slate-200">
                <button
                  type="button"
                  onClick={() => setVaultChannel('COLLEGE_GROUP')}
                  className={`px-4 py-2 rounded-lg text-xs font-extrabold cursor-pointer transition ${
                    vaultChannel === 'COLLEGE_GROUP'
                      ? 'bg-emerald-700 text-white'
                      : 'text-slate-700 hover:text-slate-950'
                  }`}
                >
                  กลุ่มไลน์สำคัญของวิทยาลัยฯ ({messages.filter((m) => m.channel === 'COLLEGE_GROUP').length})
                </button>
                <button
                  type="button"
                  onClick={() => setVaultChannel('PARENT_LINE_OA')}
                  className={`px-4 py-2 rounded-lg text-xs font-extrabold cursor-pointer transition ${
                    vaultChannel === 'PARENT_LINE_OA'
                      ? 'bg-[#0F2C59] text-white'
                      : 'text-slate-700 hover:text-slate-950'
                  }`}
                >
                  ผู้ปกครองและบุคคลภายนอกผ่าน LINE OA ({messages.filter((m) => m.channel === 'PARENT_LINE_OA').length})
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="ค้นหาคำสำคัญ ชื่อผู้ส่ง หรือชื่อกลุ่ม..."
                    className="pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-xs w-60"
                  />
                </div>
                <input
                  type="date"
                  value={dateFilter}
                  onChange={(e) => setDateFilter(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-slate-200 text-xs tabular-nums"
                />
                {dateFilter && (
                  <button
                    type="button"
                    onClick={() => setDateFilter('')}
                    className="text-xs font-bold text-slate-500 hover:text-rose-600 cursor-pointer"
                  >
                    ล้างวันที่
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="divide-y divide-slate-100">
            {filteredVaultMessages.length === 0 ? (
              <div className="p-12 text-center text-sm text-slate-500">
                ไม่พบประวัติการสนทนาหรือรูปภาพที่ตรงกับเงื่อนไขการค้นหา
              </div>
            ) : (
              filteredVaultMessages.map((msg) => (
                <div key={msg.id} className="p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4 text-xs">
                  <div className="space-y-2 flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-bold text-[#0F2C59] tabular-nums">{msg.msg_code}</span>
                      <span className="text-slate-300">·</span>
                      <span className="font-extrabold text-slate-900">{msg.room_name}</span>
                      <span className="text-slate-300">·</span>
                      <span className="text-slate-500 tabular-nums">{formatDateTimeTh(msg.sent_at)}</span>
                    </div>

                    <div className="font-bold text-emerald-800">
                      {msg.sender_name}{' '}
                      <span className="font-normal text-slate-500">({msg.sender_role})</span>
                    </div>

                    <p className="text-sm text-slate-800 leading-relaxed">{msg.content}</p>

                    {msg.media_file_name && (
                      <div className="inline-flex items-center gap-2.5 px-3 py-2 rounded-xl border border-slate-200 bg-slate-50">
                        {msg.message_type === 'IMAGE' ? (
                          <ImageIcon className="w-4 h-4 text-emerald-700" />
                        ) : (
                          <FileText className="w-4 h-4 text-[#0F2C59]" />
                        )}
                        <span className="font-bold text-slate-800">{msg.media_file_name}</span>
                        {msg.media_size_label && (
                          <span className="text-slate-500">({msg.media_size_label})</span>
                        )}
                        {msg.media_data_url && (
                          <a
                            href={msg.media_data_url}
                            download={msg.media_file_name}
                            className="font-bold text-[#0F2C59] underline ml-1"
                          >
                            ดาวน์โหลด
                          </a>
                        )}
                      </div>
                    )}
                  </div>

                  {msg.channel === 'PARENT_LINE_OA' && (
                    <div className="shrink-0">
                      <button
                        type="button"
                        onClick={() => void handleEscalateToComplaint(msg)}
                        className="px-3 py-1.5 rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 font-bold cursor-pointer whitespace-nowrap"
                      >
                        ส่งเข้าคิวเรื่องร้องเรียน
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* SECTION 2: PARENT COMPLAINT TRACKER */}
      {activeSection === 'complaints' && (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="p-5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-extrabold text-slate-900">
                ติดตามและตอบกลับเรื่องร้องเรียน / ขอความช่วยเหลือจากผู้ปกครองผ่าน LINE OA
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                กำหนดสถานะการดำเนินการ มอบหมายกลุ่มงานที่รับผิดชอบ และส่งข้อความตอบกลับผลการดำเนินการไปยังผู้ปกครองได้ทันที
              </p>
            </div>

            <select
              value={complaintStatusFilter}
              onChange={(e) => setComplaintStatusFilter(e.target.value as 'ALL' | ParentComplaintStatus)}
              className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold bg-white"
            >
              <option value="ALL">ทุกสถานะ ({complaints.length})</option>
              <option value="RECEIVED">รับเรื่องแล้ว</option>
              <option value="INVESTIGATING">กำลังตรวจสอบ</option>
              <option value="RESOLVED">ดำเนินการแก้ไขเสร็จสิ้น</option>
            </select>
          </div>

          <div className="divide-y divide-slate-100">
            {filteredComplaints.map((c) => {
              const meta = COMPLAINT_STATUS_META[c.status];
              const StatusIcon = meta.icon;
              return (
                <div key={c.id} className="p-5 space-y-3 text-xs">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono font-extrabold text-[#0F2C59] tabular-nums">
                          {c.ticket_code}
                        </span>
                        <span className="text-slate-300">·</span>
                        <span className="font-bold text-slate-700">{c.category}</span>
                        {c.priority === 'URGENT' && (
                          <span className="text-rose-700 font-extrabold">· เร่งด่วน</span>
                        )}
                      </div>
                      <h3 className="text-sm font-extrabold text-slate-900">{c.subject}</h3>
                      <div className="text-slate-500">
                        ผู้แจ้ง: <strong className="text-slate-800">{c.parent_name}</strong> ({c.student_ref}) ·
                        LINE: {c.line_display_name} · {formatDateTimeTh(c.created_at)}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border font-bold ${meta.badgeClass}`}
                      >
                        <StatusIcon className="w-3.5 h-3.5" />
                        <span>{meta.label}</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => openComplaintManager(c)}
                        className="px-3 py-1.5 rounded-lg bg-[#0F2C59] hover:bg-[#163B75] text-white font-bold cursor-pointer whitespace-nowrap"
                      >
                        มอบหมายงาน / ตอบกลับผู้ปกครอง
                      </button>
                    </div>
                  </div>

                  <p className="text-slate-700 leading-relaxed bg-slate-50 rounded-xl p-3.5 border border-slate-100">
                    {c.detail}
                  </p>

                  <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-600">
                    <span className="inline-flex items-center gap-1 font-bold text-[#0F2C59]">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      ผู้รับผิดชอบ: {c.assigned_department}
                      {c.assigned_officer ? ` (${c.assigned_officer})` : ''}
                    </span>
                  </div>

                  {c.replies.length > 0 && (
                    <div className="space-y-2 pt-2 border-t border-slate-100">
                      <div className="font-bold text-emerald-800">
                        ประวัติการตอบกลับผู้ปกครองผ่าน LINE OA ({c.replies.length} ครั้ง):
                      </div>
                      {c.replies.map((rep) => (
                        <div
                          key={rep.id}
                          className="rounded-xl bg-emerald-50/70 border border-emerald-200 p-3 space-y-1"
                        >
                          <div className="flex items-center justify-between text-[11px] text-emerald-900 font-bold">
                            <span>
                              {rep.replied_by} ({rep.department_name})
                            </span>
                            <span className="tabular-nums">{formatDateTimeTh(rep.sent_at)}</span>
                          </div>
                          <p className="text-emerald-950">{rep.reply_text}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ARCHIVE MESSAGE MODAL */}
      {isArchiveModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveArchiveMessage}
            className="bg-white rounded-2xl border border-slate-200 w-full max-w-lg shadow-xl overflow-hidden"
          >
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-base font-extrabold text-slate-900">บันทึกข้อความ / รูปภาพลงคลัง LINE</h3>
              <button
                type="button"
                onClick={() => setIsArchiveModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-3.5 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">หมวดหมู่คลังจัดเก็บ</label>
                <select
                  value={newChannel}
                  onChange={(e) => setNewChannel(e.target.value as LineVaultChannel)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-white"
                >
                  <option value="COLLEGE_GROUP">กลุ่มไลน์สำคัญของวิทยาลัยฯ</option>
                  <option value="PARENT_LINE_OA">ผู้ปกครองและบุคคลภายนอกผ่าน LINE OA</option>
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">ชื่อกลุ่มไลน์ / ห้องสนทนา *</label>
                <input
                  type="text"
                  required
                  value={newRoomName}
                  onChange={(e) => setNewRoomName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">ชื่อผู้ส่งข้อความ *</label>
                <input
                  type="text"
                  required
                  value={newSenderName}
                  onChange={(e) => setNewSenderName(e.target.value)}
                  placeholder="เช่น ครูเวรประจำวัน / ผู้ปกครอง ปวช.1"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">ข้อความสนทนา *</label>
                <textarea
                  rows={3}
                  required
                  value={newContent}
                  onChange={(e) => setNewContent(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div>
                <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 font-bold text-slate-700 cursor-pointer">
                  <FileUp className="w-4 h-4" />
                  <span>แนบรูปภาพหรือไฟล์หลักฐานจาก LINE (ถ้ามี)</span>
                  <input type="file" onChange={handleUploadArchiveMedia} className="hidden" />
                </label>
                {newMediaName && (
                  <div className="text-emerald-800 font-bold mt-1">
                    แนบไฟล์แล้ว: {newMediaName} ({newMediaSize})
                  </div>
                )}
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsArchiveModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 font-bold text-slate-700 cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={isSavingMsg}
                  className="px-5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-extrabold cursor-pointer"
                >
                  {isSavingMsg ? 'กำลังบันทึก...' : 'บันทึกลงคลังหลักฐาน'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* MANAGE COMPLAINT & REPLY MODAL */}
      {selectedComplaint && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleUpdateComplaint}
            className="bg-white rounded-2xl border border-slate-200 w-full max-w-lg shadow-xl overflow-hidden"
          >
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <div className="text-xs font-bold text-[#0F2C59] tabular-nums">
                  {selectedComplaint.ticket_code}
                </div>
                <h3 className="text-base font-extrabold text-slate-900">
                  จัดการเรื่องร้องเรียน: {selectedComplaint.parent_name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedComplaint(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-3.5 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">สถานะการดำเนินการ</label>
                <select
                  value={editStatus}
                  onChange={(e) => setEditStatus(e.target.value as ParentComplaintStatus)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-white"
                >
                  <option value="RECEIVED">รับเรื่องแล้ว</option>
                  <option value="INVESTIGATING">กำลังตรวจสอบ</option>
                  <option value="RESOLVED">ดำเนินการแก้ไขเสร็จสิ้น</option>
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">มอบหมายกลุ่มงานที่รับผิดชอบ</label>
                <select
                  value={editDept}
                  onChange={(e) => setEditDept(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-white"
                >
                  {FIVE_DEPARTMENTS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">เจ้าหน้าที่ผู้รับผิดชอบเรื่อง</label>
                <input
                  type="text"
                  value={editOfficer}
                  onChange={(e) => setEditOfficer(e.target.value)}
                  placeholder="ระบุชื่อเจ้าหน้าที่หรือหัวหน้างาน"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  ข้อความตอบกลับผลการดำเนินการไปยังผู้ปกครอง (ผ่าน LINE OA)
                </label>
                <textarea
                  rows={4}
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder="พิมพ์ข้อความแจ้งความคืบหน้าหรือผลการแก้ไขเพื่อส่งไปยังผู้ปกครอง..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSelectedComplaint(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 font-bold text-slate-700 cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={isSavingComplaint}
                  className="px-5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{isSavingComplaint ? 'กำลังบันทึก...' : 'บันทึกและส่งตอบกลับผู้ปกครอง'}</span>
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
