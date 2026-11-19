/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * ระบบ E-Office & ศูนย์รวมอีเมล (Multi-Email Hub)
 * 1. เชื่อมต่อและสลับบัญชีอีเมลหลายแอคเคาน์ในหน้าเดียว (info@trct.ac.th, trctrayong2570@gmail.com, อีเมลกลุ่มงาน)
 * 2. จัดการรับ-ส่ง ค้นหา ตอบกลับ ส่งต่อ แนบไฟล์เอกสารราชการ และติดป้ายกำกับหมวดหมู่
 * 3. ถังขยะจัดเก็บอีเมลที่ถูกลบและเรียกคืนประวัติ (Email Trash & Audit Restore) ป้องกันข้อมูลราชการสูญหาย
 */

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Mail,
  Inbox,
  Send,
  Trash2,
  RotateCcw,
  Plus,
  Search,
  Paperclip,
  Reply,
  Forward,
  Star,
  Tag,
  RefreshCw,
  X,
  CheckCircle2,
  ShieldAlert,
  FileText
} from 'lucide-react';
import type { EnrichedAuthUser } from '../AuthLoginView.tsx';

interface EmailAccount {
  id: string;
  email: string;
  display_name: string;
  department_label: string;
  provider: 'GOOGLE_WORKSPACE' | 'GMAIL' | 'COLLEGE_MAIL_SERVER';
  color_hex: string;
  status: 'CONNECTED' | 'SYNCING';
  last_sync_at: string;
}

interface EmailAttachment {
  file_name: string;
  size_label: string;
  mime_type?: string;
  data_url?: string | null;
}

interface EmailMessage {
  id: string;
  message_code: string;
  account_id: string;
  folder: 'INBOX' | 'SENT' | 'TRASH';
  original_folder: 'INBOX' | 'SENT';
  from_name: string;
  from_email: string;
  to_emails: string[];
  cc_emails: string[];
  subject: string;
  body_text: string;
  labels: string[];
  attachments: EmailAttachment[];
  is_read: boolean;
  is_starred: boolean;
  received_at: string;
  deleted_by_name?: string | null;
  deleted_by_role?: string | null;
  deleted_at?: string | null;
  delete_reason?: string | null;
  restored_by_name?: string | null;
  restored_at?: string | null;
}

interface MultiEmailHubViewProps {
  currentUser: EnrichedAuthUser;
  onShowToast: (msg: string, type?: 'success' | 'error') => void;
}

const PRESET_LABELS = [
  'หนังสือราชการด่วน',
  'อบจ.ระยอง',
  'งานวิชาการ',
  'พัสดุและการเงิน',
  'ทวิภาคี / MOU',
  'ประชาสัมพันธ์',
  'ศธ.02'
];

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

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const MultiEmailHubView: React.FC<MultiEmailHubViewProps> = ({
  onShowToast
}) => {
  // All React Hooks strictly at top level
  const [accounts, setAccounts] = useState<EmailAccount[]>([]);
  const [messages, setMessages] = useState<EmailMessage[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const [selectedAccountId, setSelectedAccountId] = useState<string>('ALL');
  const [activeFolder, setActiveFolder] = useState<'INBOX' | 'SENT' | 'TRASH'>('INBOX');
  const [selectedLabel, setSelectedLabel] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedMessageId, setSelectedMessageId] = useState<string | null>(null);

  // Compose / Reply / Forward Modal
  const [isComposeOpen, setIsComposeOpen] = useState(false);
  const [composeAccountId, setComposeAccountId] = useState('');
  const [composeTo, setComposeTo] = useState('');
  const [composeCc, setComposeCc] = useState('');
  const [composeSubject, setComposeSubject] = useState('');
  const [composeBody, setComposeBody] = useState('');
  const [composeLabels, setComposeLabels] = useState<string[]>(['หนังสือราชการด่วน']);
  const [composeAttachments, setComposeAttachments] = useState<EmailAttachment[]>([]);
  const [isSending, setIsSending] = useState(false);

  // Connect Account Modal
  const [isAddAccountOpen, setIsAddAccountOpen] = useState(false);
  const [newAccEmail, setNewAccEmail] = useState('');
  const [newAccName, setNewAccName] = useState('');
  const [newAccDept, setNewAccDept] = useState('');
  const [newAccProvider, setNewAccProvider] = useState<EmailAccount['provider']>('GOOGLE_WORKSPACE');
  const [isAddingAcc, setIsAddingAcc] = useState(false);

  // Trash Reason Modal
  const [trashTargetMsg, setTrashTargetMsg] = useState<EmailMessage | null>(null);
  const [trashReason, setTrashReason] = useState('');

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetch('/api/eoffice-email/state');
      const json = await res.json();
      if (json?.success && json.data) {
        const accs: EmailAccount[] = Array.isArray(json.data.accounts) ? json.data.accounts : [];
        const msgs: EmailMessage[] = Array.isArray(json.data.messages) ? json.data.messages : [];
        setAccounts(accs);
        setMessages(msgs);
        if (accs.length > 0 && !composeAccountId) {
          setComposeAccountId(accs[0].id);
        }
      } else {
        onShowToast(json?.error || 'ไม่สามารถโหลดข้อมูลศูนย์รวมอีเมลได้', 'error');
      }
    } catch {
      onShowToast('เชื่อมต่อระบบ E-Office Email Hub ไม่สำเร็จ', 'error');
    } finally {
      setIsLoading(false);
    }
  }, [composeAccountId, onShowToast]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const accountMap = useMemo(() => {
    const map: Record<string, EmailAccount> = {};
    accounts.forEach((a) => {
      map[a.id] = a;
    });
    return map;
  }, [accounts]);

  const filteredMessages = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return messages.filter((m) => {
      if (m.folder !== activeFolder) return false;
      if (selectedAccountId !== 'ALL' && m.account_id !== selectedAccountId) return false;
      if (selectedLabel !== 'ALL' && !m.labels.includes(selectedLabel)) return false;
      if (!q) return true;
      return (
        m.subject.toLowerCase().includes(q) ||
        m.from_name.toLowerCase().includes(q) ||
        m.from_email.toLowerCase().includes(q) ||
        m.body_text.toLowerCase().includes(q) ||
        m.message_code.toLowerCase().includes(q)
      );
    });
  }, [messages, activeFolder, selectedAccountId, selectedLabel, searchQuery]);

  const selectedMessage = useMemo(
    () => messages.find((m) => m.id === selectedMessageId) || filteredMessages[0] || null,
    [messages, selectedMessageId, filteredMessages]
  );

  const folderCounts = useMemo(() => {
    const scope =
      selectedAccountId === 'ALL' ? messages : messages.filter((m) => m.account_id === selectedAccountId);
    return {
      inbox: scope.filter((m) => m.folder === 'INBOX').length,
      unread: scope.filter((m) => m.folder === 'INBOX' && !m.is_read).length,
      sent: scope.filter((m) => m.folder === 'SENT').length,
      trash: scope.filter((m) => m.folder === 'TRASH').length
    };
  }, [messages, selectedAccountId]);

  const openCompose = (mode: 'NEW' | 'REPLY' | 'FORWARD', msg?: EmailMessage) => {
    const defaultAccId =
      selectedAccountId !== 'ALL'
        ? selectedAccountId
        : msg?.account_id || accounts[0]?.id || '';
    setComposeAccountId(defaultAccId);
    if (mode === 'REPLY' && msg) {
      setComposeTo(msg.from_email);
      setComposeCc('');
      setComposeSubject(msg.subject.startsWith('Re:') ? msg.subject : `Re: ${msg.subject}`);
      setComposeBody(`\n\n--- ข้อความเดิมจาก ${msg.from_name} (${formatDateTimeTh(msg.received_at)}) ---\n${msg.body_text}`);
      setComposeLabels(msg.labels.length > 0 ? msg.labels : ['หนังสือราชการด่วน']);
      setComposeAttachments([]);
    } else if (mode === 'FORWARD' && msg) {
      setComposeTo('');
      setComposeCc('');
      setComposeSubject(msg.subject.startsWith('Fwd:') ? msg.subject : `Fwd: ${msg.subject}`);
      setComposeBody(`\n\n--- ส่งต่อจาก ${msg.from_name} <${msg.from_email}> ---\n${msg.body_text}`);
      setComposeLabels(msg.labels);
      setComposeAttachments(msg.attachments);
    } else {
      setComposeTo('');
      setComposeCc('');
      setComposeSubject('');
      setComposeBody('');
      setComposeLabels(['หนังสือราชการด่วน']);
      setComposeAttachments([]);
    }
    setIsComposeOpen(true);
  };

  const handleAttachFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      onShowToast('ขนาดไฟล์แนบต้องไม่เกิน 4 MB', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setComposeAttachments((prev) => [
        ...prev,
        {
          file_name: file.name,
          size_label: formatFileSize(file.size),
          mime_type: file.type,
          data_url: typeof reader.result === 'string' ? reader.result : null
        }
      ]);
    };
    reader.readAsDataURL(file);
  };

  const handleSendEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!composeTo.trim() || !composeSubject.trim()) {
      onShowToast('กรุณากรอกอีเมลผู้รับและหัวข้อเรื่อง', 'error');
      return;
    }
    setIsSending(true);
    try {
      const res = await fetch('/api/eoffice-email/messages/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          account_id: composeAccountId || accounts[0]?.id,
          to_emails: composeTo,
          cc_emails: composeCc,
          subject: composeSubject,
          body_text: composeBody,
          labels: composeLabels,
          attachments: composeAttachments
        })
      });
      const json = await res.json();
      if (json?.success && json.data) {
        setMessages((prev) => [json.data, ...prev]);
        setIsComposeOpen(false);
        setActiveFolder('SENT');
        setSelectedMessageId(json.data.id);
        onShowToast(`ส่งอีเมลราชการเรียบร้อย (${json.data.message_code})`, 'success');
      } else {
        onShowToast(json?.error || 'ส่งอีเมลไม่สำเร็จ', 'error');
      }
    } catch {
      onShowToast('เกิดข้อผิดพลาดในการส่งอีเมล', 'error');
    } finally {
      setIsSending(false);
    }
  };

  const handleConnectAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAccEmail.trim() || !newAccName.trim()) {
      onShowToast('กรุณากรอกอีเมลและชื่อบัญชี', 'error');
      return;
    }
    setIsAddingAcc(true);
    try {
      const res = await fetch('/api/eoffice-email/accounts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: newAccEmail.trim(),
          display_name: newAccName.trim(),
          department_label: newAccDept.trim() || 'กลุ่มงานภายในวิทยาลัยฯ',
          provider: newAccProvider
        })
      });
      const json = await res.json();
      if (json?.success && json.data) {
        setAccounts((prev) => [...prev, json.data]);
        setSelectedAccountId(json.data.id);
        setIsAddAccountOpen(false);
        setNewAccEmail('');
        setNewAccName('');
        setNewAccDept('');
        onShowToast(`เชื่อมต่อบัญชี ${json.data.email} สำเร็จ`, 'success');
      } else {
        onShowToast(json?.error || 'ไม่สามารถเชื่อมต่อบัญชีอีเมลได้', 'error');
      }
    } catch {
      onShowToast('เกิดข้อผิดพลาดในการเพิ่มบัญชีอีเมล', 'error');
    } finally {
      setIsAddingAcc(false);
    }
  };

  const handleUpdateMeta = async (msg: EmailMessage, patch: Partial<Pick<EmailMessage, 'is_read' | 'is_starred' | 'labels'>>) => {
    try {
      const res = await fetch(`/api/eoffice-email/messages/${msg.id}/meta`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch)
      });
      const json = await res.json();
      if (json?.success && json.data) {
        setMessages((prev) => prev.map((m) => (m.id === msg.id ? json.data : m)));
      }
    } catch {
      // silent
    }
  };

  const handleConfirmMoveToTrash = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!trashTargetMsg) return;
    try {
      const res = await fetch(`/api/eoffice-email/messages/${trashTargetMsg.id}/trash`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          delete_reason: trashReason.trim() || 'ย้ายจัดเก็บในคลังสำรองถังขยะราชการ'
        })
      });
      const json = await res.json();
      if (json?.success && json.data) {
        setMessages((prev) => prev.map((m) => (m.id === trashTargetMsg.id ? json.data : m)));
        onShowToast(
          `ย้ายอีเมล ${trashTargetMsg.message_code} ไปยังถังขยะสำรองแล้ว (สามารถเรียกคืนได้ตลอดเวลา)`,
          'success'
        );
        setTrashTargetMsg(null);
        setTrashReason('');
      } else {
        onShowToast(json?.error || 'ไม่สามารถย้ายลงถังขยะได้', 'error');
      }
    } catch {
      onShowToast('เกิดข้อผิดพลาดในการย้ายอีเมลลงถังขยะ', 'error');
    }
  };

  const handleRestoreEmail = async (msg: EmailMessage) => {
    try {
      const res = await fetch(`/api/eoffice-email/messages/${msg.id}/restore`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });
      const json = await res.json();
      if (json?.success && json.data) {
        setMessages((prev) => prev.map((m) => (m.id === msg.id ? json.data : m)));
        onShowToast(`เรียกคืนอีเมล ${msg.message_code} กลับเข้ากล่องจดหมายเรียบร้อยแล้ว`, 'success');
      } else {
        onShowToast(json?.error || 'ไม่สามารถเรียกคืนอีเมลได้', 'error');
      }
    } catch {
      onShowToast('เกิดข้อผิดพลาดในการเรียกคืนอีเมล', 'error');
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-12 h-12 rounded-xl bg-[#0F2C59] text-white flex items-center justify-center shrink-0">
              <Mail className="w-6 h-6" />
            </div>
            <div>
              <div className="text-xs font-semibold text-slate-500">
                E-Office &amp; ศูนย์สารบรรณอิเล็กทรอนิกส์ • สิทธิ์แอดมินและเจ้าหน้าที่ที่ได้รับมอบหมาย
              </div>
              <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 mt-0.5">
                ระบบ E-Office &amp; ศูนย์รวมอีเมล (Multi-Email Hub)
              </h1>
              <p className="text-sm text-slate-600 mt-1">
                รวมและสลับกล่องจดหมายของวิทยาลัยฯ และกลุ่มงานหลายบัญชีในหน้าเดียว พร้อมระบบถังขยะสำรอง (Audit Restore) ป้องกันหนังสือราชการสูญหาย
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => openCompose('NEW')}
              className="px-4 py-2.5 rounded-xl bg-[#0F2C59] hover:bg-[#163B75] text-white text-sm font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Send className="w-4 h-4" />
              <span>เขียนอีเมลใหม่</span>
            </button>
            <button
              type="button"
              onClick={() => setIsAddAccountOpen(true)}
              className="px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-sm font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>เชื่อมต่อบัญชีอีเมล</span>
            </button>
            <button
              type="button"
              onClick={() => void loadData()}
              disabled={isLoading}
              className="p-2.5 rounded-xl border border-slate-200 bg-white text-slate-600 hover:text-[#0F2C59] cursor-pointer"
              title="ซิงค์กล่องจดหมาย"
            >
              <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {/* Multi-Account Switcher Strip */}
        <div className="mt-5 pt-4 border-t border-slate-100">
          <div className="text-xs font-bold text-slate-500 mb-2">
            สลับบัญชีอีเมลที่เชื่อมต่อ ({accounts.length} บัญชี):
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedAccountId('ALL')}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                selectedAccountId === 'ALL'
                  ? 'bg-[#0F2C59] text-white border-[#0F2C59]'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              รวมทุกบัญชี ({messages.filter((m) => m.folder === 'INBOX').length} ขาเข้า)
            </button>
            {accounts.map((acc) => {
              const active = selectedAccountId === acc.id;
              const unreadCount = messages.filter(
                (m) => m.account_id === acc.id && m.folder === 'INBOX' && !m.is_read
              ).length;
              return (
                <button
                  key={acc.id}
                  type="button"
                  onClick={() => setSelectedAccountId(acc.id)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition cursor-pointer flex items-center gap-2 ${
                    active
                      ? 'bg-emerald-800 text-white border-emerald-800'
                      : 'bg-white text-slate-800 border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <span className="font-mono">{acc.email}</span>
                  {unreadCount > 0 && (
                    <span
                      className={`px-1.5 py-0.5 rounded-md text-[10px] tabular-nums ${
                        active ? 'bg-white/20 text-white' : 'bg-rose-100 text-rose-800'
                      }`}
                    >
                      {unreadCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Main 3-Pane Email Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left Navigation & Labels */}
        <div className="lg:col-span-3 bg-white border border-slate-200 rounded-2xl p-4 space-y-4">
          <div className="space-y-1">
            <button
              type="button"
              onClick={() => setActiveFolder('INBOX')}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-bold cursor-pointer transition ${
                activeFolder === 'INBOX'
                  ? 'bg-[#0F2C59] text-white'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <span className="flex items-center gap-2">
                <Inbox className="w-4 h-4" />
                <span>กล่องจดหมาย (Inbox)</span>
              </span>
              <span className="tabular-nums">{folderCounts.inbox}</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveFolder('SENT')}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-bold cursor-pointer transition ${
                activeFolder === 'SENT'
                  ? 'bg-[#0F2C59] text-white'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <span className="flex items-center gap-2">
                <Send className="w-4 h-4" />
                <span>รายการที่ส่งแล้ว (Sent)</span>
              </span>
              <span className="tabular-nums">{folderCounts.sent}</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveFolder('TRASH')}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-bold cursor-pointer transition ${
                activeFolder === 'TRASH'
                  ? 'bg-rose-700 text-white'
                  : 'text-rose-800 bg-rose-50/70 hover:bg-rose-100'
              }`}
            >
              <span className="flex items-center gap-2">
                <Trash2 className="w-4 h-4" />
                <span>ถังขยะ &amp; เรียกคืนประวัติ</span>
              </span>
              <span className="tabular-nums">{folderCounts.trash}</span>
            </button>
          </div>

          <div className="pt-3 border-t border-slate-100 space-y-1.5">
            <div className="text-[11px] font-bold text-slate-400 uppercase px-2 flex items-center gap-1.5">
              <Tag className="w-3.5 h-3.5" />
              <span>ป้ายกำกับหมวดหมู่งาน</span>
            </div>
            <button
              type="button"
              onClick={() => setSelectedLabel('ALL')}
              className={`w-full text-left px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                selectedLabel === 'ALL' ? 'bg-slate-200 text-slate-900 font-bold' : 'text-slate-600 hover:bg-slate-50'
              }`}
            >
              แสดงทุกหมวดหมู่
            </button>
            {PRESET_LABELS.map((lbl) => (
              <button
                key={lbl}
                type="button"
                onClick={() => setSelectedLabel(lbl)}
                className={`w-full text-left px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                  selectedLabel === lbl ? 'bg-emerald-50 text-emerald-900 font-bold' : 'text-slate-600 hover:bg-slate-50'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
        </div>

        {/* Middle Message List */}
        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col">
          <div className="p-3.5 border-b border-slate-100">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ค้นหาหัวข้อ ผู้ส่ง หรือรหัสอีเมล..."
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:border-[#0F2C59]"
              />
            </div>
          </div>

          <div className="divide-y divide-slate-100 max-h-[620px] overflow-y-auto">
            {filteredMessages.length === 0 ? (
              <div className="p-10 text-center text-xs text-slate-500">
                ไม่มีรายการอีเมลในโฟลเดอร์นี้
              </div>
            ) : (
              filteredMessages.map((msg) => {
                const isSelected = selectedMessage?.id === msg.id;
                const acc = accountMap[msg.account_id];
                return (
                  <button
                    key={msg.id}
                    type="button"
                    onClick={() => {
                      setSelectedMessageId(msg.id);
                      if (!msg.is_read) {
                        void handleUpdateMeta(msg, { is_read: true });
                      }
                    }}
                    className={`w-full text-left p-4 transition cursor-pointer ${
                      isSelected ? 'bg-[#0F2C59]/5' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-mono text-slate-500 truncate">
                        {acc?.email || msg.from_email}
                      </span>
                      <span className="text-slate-400 tabular-nums shrink-0">
                        {formatDateTimeTh(msg.received_at)}
                      </span>
                    </div>
                    <div
                      className={`text-xs mt-1 line-clamp-1 ${
                        msg.is_read ? 'font-bold text-slate-800' : 'font-extrabold text-slate-950'
                      }`}
                    >
                      {msg.subject}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5 line-clamp-2">{msg.body_text}</div>
                    <div className="flex items-center justify-between gap-2 mt-2 text-[11px] text-slate-500">
                      <span className="truncate">{msg.labels.join(' · ')}</span>
                      {msg.attachments.length > 0 && (
                        <span className="inline-flex items-center gap-1 text-[#0F2C59] font-semibold shrink-0 tabular-nums">
                          <Paperclip className="w-3 h-3" />
                          {msg.attachments.length}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right Reader Pane */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-5 flex flex-col justify-between min-h-[520px]">
          {!selectedMessage ? (
            <div className="flex-1 flex items-center justify-center text-sm text-slate-400">
              เลือกรายการอีเมลจากรายการด้านซ้ายเพื่ออ่านรายละเอียด
            </div>
          ) : (
            <div className="space-y-4">
              {/* Trash Audit Banner */}
              {selectedMessage.folder === 'TRASH' && (
                <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="font-extrabold text-amber-900 flex items-center gap-1.5">
                      <ShieldAlert className="w-4 h-4" />
                      <span>อีเมลนี้จัดเก็บในถังขยะสำรอง (Audit Archive)</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleRestoreEmail(selectedMessage)}
                      className="px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>เรียกคืนอีเมล (Restore)</span>
                    </button>
                  </div>
                  <div className="text-amber-900 space-y-0.5 tabular-nums">
                    <div>
                      <span className="font-bold">ผู้ลบ:</span> {selectedMessage.deleted_by_name || '-'} (
                      {selectedMessage.deleted_by_role || '-'})
                    </div>
                    <div>
                      <span className="font-bold">วันเวลาที่ลบ:</span>{' '}
                      {selectedMessage.deleted_at ? formatDateTimeTh(selectedMessage.deleted_at) : '-'}
                    </div>
                    {selectedMessage.delete_reason && (
                      <div>
                        <span className="font-bold">เหตุผล:</span> {selectedMessage.delete_reason}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {selectedMessage.restored_at && selectedMessage.folder !== 'TRASH' && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2 text-[11px] text-emerald-900 flex items-center gap-1.5 tabular-nums">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    เรียกคืนจากถังขยะโดย {selectedMessage.restored_by_name} เมื่อ{' '}
                    {formatDateTimeTh(selectedMessage.restored_at)}
                  </span>
                </div>
              )}

              {/* Subject & Actions */}
              <div className="border-b border-slate-100 pb-4 space-y-2">
                <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                  <span className="font-mono font-bold text-[#0F2C59]">{selectedMessage.message_code}</span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        void handleUpdateMeta(selectedMessage, { is_starred: !selectedMessage.is_starred })
                      }
                      className={`p-1.5 rounded-lg border cursor-pointer ${
                        selectedMessage.is_starred
                          ? 'border-amber-300 bg-amber-50 text-amber-600'
                          : 'border-slate-200 text-slate-400 hover:text-amber-600'
                      }`}
                      title="ติดดาวสำคัญ"
                    >
                      <Star className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => openCompose('REPLY', selectedMessage)}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Reply className="w-3.5 h-3.5" />
                      <span>ตอบกลับ</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openCompose('FORWARD', selectedMessage)}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Forward className="w-3.5 h-3.5" />
                      <span>ส่งต่อ</span>
                    </button>
                    {selectedMessage.folder !== 'TRASH' && (
                      <button
                        type="button"
                        onClick={() => setTrashTargetMsg(selectedMessage)}
                        className="px-2.5 py-1.5 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>ลบ</span>
                      </button>
                    )}
                  </div>
                </div>

                <h2 className="text-base font-extrabold text-slate-900 leading-snug">
                  {selectedMessage.subject}
                </h2>

                <div className="text-xs text-slate-600 space-y-0.5">
                  <div>
                    <span className="font-bold text-slate-800">จาก:</span> {selectedMessage.from_name}{' '}
                    <span className="font-mono text-slate-500">&lt;{selectedMessage.from_email}&gt;</span>
                  </div>
                  <div>
                    <span className="font-bold text-slate-800">ถึง:</span>{' '}
                    <span className="font-mono">{selectedMessage.to_emails.join(', ')}</span>
                  </div>
                  {selectedMessage.cc_emails.length > 0 && (
                    <div>
                      <span className="font-bold text-slate-800">สำเนา (CC):</span>{' '}
                      <span className="font-mono">{selectedMessage.cc_emails.join(', ')}</span>
                    </div>
                  )}
                  <div className="text-[11px] text-slate-400 tabular-nums">
                    วันเวลา: {formatDateTimeTh(selectedMessage.received_at)} · หมวดหมู่:{' '}
                    {selectedMessage.labels.join(' / ')}
                  </div>
                </div>
              </div>

              {/* Message Body */}
              <div className="text-sm text-slate-800 whitespace-pre-line leading-relaxed min-h-[160px]">
                {selectedMessage.body_text}
              </div>

              {/* Attachments */}
              {selectedMessage.attachments.length > 0 && (
                <div className="pt-4 border-t border-slate-100 space-y-2">
                  <div className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                    <Paperclip className="w-3.5 h-3.5 text-[#0F2C59]" />
                    <span>ไฟล์เอกสารราชการแนบ ({selectedMessage.attachments.length})</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {selectedMessage.attachments.map((att, idx) => (
                      <div
                        key={idx}
                        className="flex items-center justify-between gap-2 p-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <FileText className="w-4 h-4 text-[#0F2C59] shrink-0" />
                          <div className="min-w-0">
                            <div className="font-bold text-slate-800 truncate">{att.file_name}</div>
                            <div className="text-[11px] text-slate-500">{att.size_label}</div>
                          </div>
                        </div>
                        {att.data_url && (
                          <a
                            href={att.data_url}
                            download={att.file_name}
                            className="text-[11px] font-bold text-[#0F2C59] underline shrink-0"
                          >
                            ดาวน์โหลด
                          </a>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* COMPOSE MODAL */}
      {isComposeOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSendEmail}
            className="bg-white rounded-2xl border border-slate-200 w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-xl"
          >
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-base font-extrabold text-slate-900">เขียนและส่งอีเมลราชการ (E-Office)</h3>
              <button
                type="button"
                onClick={() => setIsComposeOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-3.5 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">ส่งจากบัญชีอีเมล</label>
                <select
                  value={composeAccountId}
                  onChange={(e) => setComposeAccountId(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-white"
                >
                  {accounts.map((acc) => (
                    <option key={acc.id} value={acc.id}>
                      {acc.email} — {acc.display_name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    ถึง (To) <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={composeTo}
                    onChange={(e) => setComposeTo(e.target.value)}
                    placeholder="recipient@rayongpao.go.th"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">สำเนาถึง (CC)</label>
                  <input
                    type="text"
                    value={composeCc}
                    onChange={(e) => setComposeCc(e.target.value)}
                    placeholder="info@trct.ac.th"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  หัวข้อเรื่อง <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={composeSubject}
                  onChange={(e) => setComposeSubject(e.target.value)}
                  placeholder="ระบุชื่อเรื่องหนังสือราชการ / ประสานงาน"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">ป้ายกำกับหมวดหมู่งาน</label>
                <div className="flex flex-wrap gap-1.5">
                  {PRESET_LABELS.map((lbl) => {
                    const active = composeLabels.includes(lbl);
                    return (
                      <button
                        key={lbl}
                        type="button"
                        onClick={() =>
                          setComposeLabels((prev) =>
                            prev.includes(lbl) ? prev.filter((x) => x !== lbl) : [...prev, lbl]
                          )
                        }
                        className={`px-2.5 py-1 rounded-lg border text-xs font-bold cursor-pointer ${
                          active
                            ? 'bg-[#0F2C59] text-white border-[#0F2C59]'
                            : 'bg-white text-slate-600 border-slate-200'
                        }`}
                      >
                        {lbl}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">เนื้อหาข้อความ</label>
                <textarea
                  rows={6}
                  value={composeBody}
                  onChange={(e) => setComposeBody(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div className="space-y-2">
                <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 font-bold text-slate-700 cursor-pointer">
                  <Paperclip className="w-4 h-4" />
                  <span>แนบไฟล์เอกสารราชการ (PDF / DOCX / รูปภาพ ≤ 4 MB)</span>
                  <input type="file" onChange={handleAttachFile} className="hidden" />
                </label>
                {composeAttachments.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {composeAttachments.map((att, i) => (
                      <span
                        key={i}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 font-semibold"
                      >
                        <span>{att.file_name}</span>
                        <button
                          type="button"
                          onClick={() =>
                            setComposeAttachments((prev) => prev.filter((_, idx) => idx !== i))
                          }
                          className="text-slate-500 hover:text-rose-600 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsComposeOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 font-bold text-slate-700 cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={isSending}
                  className="px-5 py-2 rounded-xl bg-[#0F2C59] hover:bg-[#163B75] text-white font-extrabold disabled:opacity-50 cursor-pointer"
                >
                  {isSending ? 'กำลังส่ง...' : 'ส่งอีเมลทันที'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* ADD ACCOUNT MODAL */}
      {isAddAccountOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleConnectAccount}
            className="bg-white rounded-2xl border border-slate-200 w-full max-w-md shadow-xl overflow-hidden"
          >
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-base font-extrabold text-slate-900">เชื่อมต่อบัญชีอีเมลกลุ่มงาน</h3>
              <button
                type="button"
                onClick={() => setIsAddAccountOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-3.5 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">ที่อยู่อีเมล *</label>
                <input
                  type="email"
                  required
                  value={newAccEmail}
                  onChange={(e) => setNewAccEmail(e.target.value)}
                  placeholder="student.affairs@trct.ac.th"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">ชื่อแสดงผลบัญชี *</label>
                <input
                  type="text"
                  required
                  value={newAccName}
                  onChange={(e) => setNewAccName(e.target.value)}
                  placeholder="เช่น กลุ่มงานพัฒนานักเรียน นักศึกษา"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">กลุ่มงาน / หน่วยงาน</label>
                <input
                  type="text"
                  value={newAccDept}
                  onChange={(e) => setNewAccDept(e.target.value)}
                  placeholder="ระบุกลุ่มงานที่รับผิดชอบ"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">ผู้ให้บริการเมล</label>
                <select
                  value={newAccProvider}
                  onChange={(e) => setNewAccProvider(e.target.value as EmailAccount['provider'])}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-white"
                >
                  <option value="GOOGLE_WORKSPACE">Google Workspace (@trct.ac.th)</option>
                  <option value="GMAIL">Gmail (@gmail.com)</option>
                  <option value="COLLEGE_MAIL_SERVER">College Mail Server (IMAP/SMTP)</option>
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsAddAccountOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 font-bold text-slate-700 cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={isAddingAcc}
                  className="px-5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-extrabold cursor-pointer"
                >
                  {isAddingAcc ? 'กำลังเชื่อมต่อ...' : 'เชื่อมต่อบัญชี'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* MOVE TO AUDIT TRASH MODAL */}
      {trashTargetMsg && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleConfirmMoveToTrash}
            className="bg-white rounded-2xl border border-slate-200 w-full max-w-md shadow-xl overflow-hidden"
          >
            <div className="px-6 py-4 border-b border-slate-100">
              <h3 className="text-base font-extrabold text-slate-900">ย้ายอีเมลไปยังถังขยะสำรอง (Audit Archive)</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                ระบบจะบันทึกชื่อผู้ลบและวันเวลาไว้ในประวัติ และสามารถกดเรียกคืน (Restore) ได้ตลอดเวลา
              </p>
            </div>
            <div className="p-6 space-y-3.5 text-xs">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 font-bold text-slate-800">
                {trashTargetMsg.subject}
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">เหตุผลในการลบ / จัดเก็บสำรอง</label>
                <input
                  type="text"
                  value={trashReason}
                  onChange={(e) => setTrashReason(e.target.value)}
                  placeholder="เช่น ดำเนินการเสร็จสิ้นแล้ว ย้ายเก็บคลังสำรอง"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setTrashTargetMsg(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 font-bold text-slate-700 cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-rose-700 hover:bg-rose-800 text-white font-extrabold cursor-pointer"
                >
                  ยืนยันย้ายลงถังขยะสำรอง
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
