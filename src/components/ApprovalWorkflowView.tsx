/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * Taksin Rayong College of Technology and Vocational Education, Rayong PAO
 * MIS & ERP System - Dynamic Approval Workflow Engine & Tracking (Prompt 8)
 */

import React, { useState, useEffect, useRef } from 'react';
import {
  FileCheck2,
  Clock,
  CheckCircle2,
  XCircle,
  RotateCcw,
  AlertTriangle,
  Signature,
  Lock,
  Search,
  Filter,
  PlusCircle,
  Building2,
  Paperclip,
  Radio,
  Send,
  Bell,
  Eye,
  Check,
  Calendar,
  ExternalLink,
  ChevronRight,
  Sparkles,
  Smartphone
} from 'lucide-react';
import {
  ApprovalWorkflowInstance,
  ApprovalStep,
  User,
  SystemModule,
  Department,
  WebhookConfig
} from '../types/schema';

interface ApprovalWorkflowViewProps {
  currentUser: User;
  modules: SystemModule[];
  departments: Department[];
  preselectedModuleId?: string | null;
  onRefreshData?: () => void;
}

export const ApprovalWorkflowView: React.FC<ApprovalWorkflowViewProps> = ({
  currentUser,
  modules,
  departments,
  preselectedModuleId,
  onRefreshData
}) => {
  const [workflows, setWorkflows] = useState<ApprovalWorkflowInstance[]>([]);
  const [webhookConfig, setWebhookConfig] = useState<WebhookConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'IN_PROGRESS' | 'APPROVED' | 'REJECTED' | 'RETURNED_FOR_REVISION'>('ALL');

  // Decision Modal State
  const [selectedWfForDecision, setSelectedWfForDecision] = useState<ApprovalWorkflowInstance | null>(null);
  const [decisionType, setDecisionType] = useState<'APPROVE' | 'REJECT' | 'RETURN_FOR_REVISION'>('APPROVE');
  const [pin, setPin] = useState('');
  const [comments, setComments] = useState('');
  const [signatureText, setSignatureText] = useState(currentUser.full_name);
  const [submittingDecision, setSubmittingDecision] = useState(false);

  // New Request Modal State
  const [showNewRequestModal, setShowNewRequestModal] = useState(Boolean(preselectedModuleId));
  const [newReqModuleId, setNewReqModuleId] = useState(preselectedModuleId || modules[0]?.id || '');
  const [newReqTitle, setNewReqTitle] = useState('');
  const [newReqDescription, setNewReqDescription] = useState('');
  const [newReqAmount, setNewReqAmount] = useState('');
  const [creatingRequest, setCreatingRequest] = useState(false);

  // Webhook Test State
  const [testWebhookMessage, setTestWebhookMessage] = useState('เอกสารคำขออนุมัติใหม่: ขอจัดซื้อชุดฝึกหุ่นยนต์ EEC (450,000 บาท) รอการพิจารณา');
  const [testingWebhook, setTestingWebhook] = useState(false);

  // Toast
  const [toast, setToast] = useState<{ type: 'success' | 'error' | 'info'; message: string } | null>(null);

  const showToast = (message: string, type: 'success' | 'error' | 'info' = 'success') => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 4500);
  };

  const fetchWorkflowsAndWebhooks = async () => {
    setLoading(true);
    try {
      const [wfRes, whRes] = await Promise.all([
        fetch('/api/workflows'),
        fetch('/api/webhooks/config')
      ]);
      const wfData = await wfRes.json();
      const whData = await whRes.json();

      if (wfData.success) setWorkflows(wfData.data);
      if (whData.success) setWebhookConfig(whData.data);
    } catch (err) {
      console.error('Failed to load workflows', err);
      showToast('เกิดข้อผิดพลาดในการโหลดข้อมูลสายอนุมัติ', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchWorkflowsAndWebhooks();
  }, []);

  // Handle Decision Submit (E-Signature & PIN)
  const handleSubmitDecision = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedWfForDecision) return;

    if (pin !== '123456') {
      showToast('รหัส PIN ไม่ถูกต้อง (รหัสทดสอบสาธิต: 123456)', 'error');
      return;
    }

    setSubmittingDecision(true);
    try {
      const res = await fetch(`/api/workflows/${selectedWfForDecision.id}/decision`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-user-id': currentUser.id
        },
        body: JSON.stringify({
          decision: decisionType,
          pin,
          comments,
          signature_data: `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="120" height="40"><text x="10" y="25" fill="%2310b981" font-family="cursive" font-size="16">${signatureText}</text></svg>`
        })
      });

      const data = await res.json();
      if (data.success) {
        showToast(data.message, 'success');
        setSelectedWfForDecision(null);
        setPin('');
        setComments('');
        fetchWorkflowsAndWebhooks();
        if (onRefreshData) onRefreshData();
      } else {
        showToast(data.error || 'การดำเนินการล้มเหลว', 'error');
      }
    } catch {
      showToast('เชื่อมต่อเซิร์ฟเวอร์ล้มเหลว', 'error');
    } finally {
      setSubmittingDecision(false);
    }
  };

  // Handle Create Request
  const handleCreateRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingRequest(true);
    try {
      const res = await fetch('/api/workflows', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-user-id': currentUser.id
        },
        body: JSON.stringify({
          module_id: newReqModuleId,
          title: newReqTitle,
          description: newReqDescription,
          amount: newReqAmount ? Number(newReqAmount) : undefined,
          attachments: ['เอกสารประกอบคำขออนุมัติ_2567.pdf']
        })
      });

      const data = await res.json();
      if (data.success) {
        showToast(`สร้างเอกสารคำขอ ${data.data.document_code} สำเร็จ`, 'success');
        setShowNewRequestModal(false);
        setNewReqTitle('');
        setNewReqDescription('');
        setNewReqAmount('');
        fetchWorkflowsAndWebhooks();
        if (onRefreshData) onRefreshData();
      } else {
        showToast(data.error || 'สร้างคำขอล้มเหลว', 'error');
      }
    } catch {
      showToast('การส่งข้อมูลล้มเหลว', 'error');
    } finally {
      setCreatingRequest(false);
    }
  };

  // Handle Webhook Test Push
  const handleTestWebhook = async () => {
    setTestingWebhook(true);
    try {
      const res = await fetch('/api/webhooks/test-push', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: testWebhookMessage })
      });
      const data = await res.json();
      if (data.success) {
        showToast(data.message, 'info');
        fetchWorkflowsAndWebhooks();
      }
    } catch {
      showToast('การส่งแจ้งเตือนล้มเหลว', 'error');
    } finally {
      setTestingWebhook(false);
    }
  };

  // Filtered workflows
  const filteredWorkflows = workflows.filter((w) => {
    const matchesSearch =
      w.document_code.toLowerCase().includes(searchTerm.toLowerCase()) ||
      w.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      w.creator_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      w.module_name.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = statusFilter === 'ALL' || w.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      {toast && (
        <div
          className={`p-4 rounded-xl border flex items-center justify-between text-sm shadow-md transition-all ${
            toast.type === 'success'
              ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
              : toast.type === 'error'
              ? 'bg-rose-50 border-rose-300 text-rose-900'
              : 'bg-sky-50 border-sky-300 text-sky-900'
          }`}
        >
          <div className="flex items-center gap-3">
            {toast.type === 'success' ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            ) : toast.type === 'error' ? (
              <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0" />
            ) : (
              <Sparkles className="w-5 h-5 text-sky-600 shrink-0" />
            )}
            <span className="font-semibold">{toast.message}</span>
          </div>
          <button onClick={() => setToast(null)} className="text-slate-500 hover:text-slate-900 ml-4 text-xs font-semibold">
            ปิด
          </button>
        </div>
      )}

      {/* Top Hero & Real-time Alignment Info */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
        <div className="space-y-2 max-w-3xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 bg-emerald-50 border border-emerald-200 rounded-md text-emerald-800 text-xs font-bold">
            <FileCheck2 className="w-4 h-4 text-emerald-600" />
            <span>ระบบสายอนุมัติเอกสารอัตโนมัติ (Dynamic Approval Engine &amp; Notifications)</span>
          </div>
          <h2 className="text-xl font-bold text-slate-900 tracking-tight">
            ศูนย์ติดตามและลงนามอนุมัติเอกสารออนไลน์ (E-Signature &amp; Real-time Tracking)
          </h2>
          <p className="text-xs text-slate-600 leading-relaxed">
            สายการอนุมัติเอกสารจะผูกกับตำแหน่งและโครงสร้าง Bubble โมดูลล่าสุดโดยอัตโนมัติ:
            <strong className="text-slate-900"> ผู้ปฏิบัติงาน → หัวหน้างาน (Module Lead) → หัวหน้ากลุ่มงานปัจจุบัน (ตาม Bubble สังกัดล่าสุด) → ผู้อำนวยการวิทยาลัยฯ</strong> เมื่อมีการลากย้าย Bubble ข้ามกลุ่มงาน สายอนุมัติจะเปลี่ยนไปหาหัวหน้ากลุ่มงานใหม่ทันทีโดยข้อมูลไม่สูญหาย
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            onClick={() => setShowNewRequestModal(true)}
            className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-xl shadow-sm flex items-center gap-2 transition-all"
          >
            <PlusCircle className="w-4 h-4" />
            <span>ยื่นคำขออนุมัติใหม่</span>
          </button>
        </div>
      </div>

      {/* Search & Filter Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="ค้นหาเลขที่เอกสาร, ชื่อเรื่อง, ผู้ขอ, โมดูล..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-4 py-2 bg-white border border-slate-200 rounded-xl text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-sky-500 transition-colors"
          />
        </div>

        <div className="flex items-center gap-2">
          <Filter className="w-4 h-4 text-slate-500" />
          <div className="flex bg-white border border-slate-200 p-1 rounded-xl text-xs shadow-xs flex-wrap">
            {(['ALL', 'IN_PROGRESS', 'APPROVED', 'REJECTED', 'RETURNED_FOR_REVISION'] as const).map((s) => (
              <button
                key={s}
                onClick={() => setStatusFilter(s)}
                className={`px-3 py-1 rounded-lg font-semibold transition-colors ${
                  statusFilter === s
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                }`}
              >
                {s === 'ALL'
                  ? 'ทั้งหมด'
                  : s === 'IN_PROGRESS'
                  ? 'กำลังดำเนินการ'
                  : s === 'APPROVED'
                  ? 'อนุมัติแล้ว'
                  : s === 'REJECTED'
                  ? 'ไม่อนุมัติ'
                  : 'ตีกลับแก้ไข'}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Workflows Tracking Cards */}
      <div className="space-y-4">
        {filteredWorkflows.length === 0 ? (
          <div className="p-12 text-center bg-white border border-slate-200 rounded-2xl text-slate-500 text-xs">
            ไม่พบเอกสารคำขออนุมัติตามเงื่อนไข
          </div>
        ) : (
          filteredWorkflows.map((wf) => {
            const currentStepObj = wf.steps.find((s) => s.step_number === wf.current_step);
            const isUserApproverForThisStep =
              currentStepObj &&
              (currentStepObj.approver_user_id === currentUser.id ||
                (currentUser.role_code === 'SUPER_ADMIN' && currentStepObj.approver_role === 'COLLEGE_DIRECTOR'));

            return (
              <div
                key={wf.id}
                className="bg-white border border-slate-200 hover:border-sky-300 rounded-2xl p-6 shadow-sm transition-all space-y-5"
              >
                {/* Header row */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-3 flex-wrap">
                    <span className="font-mono font-bold text-slate-900 text-sm bg-slate-100 px-2.5 py-1 rounded-lg border border-slate-200">
                      {wf.document_code}
                    </span>
                    <span className="px-2.5 py-1 bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold rounded-md">
                      {wf.module_name}
                    </span>
                    {wf.amount && (
                      <span className="text-amber-700 font-bold text-xs">
                        ฿{wf.amount.toLocaleString()} บาท
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <span
                      className={`px-3 py-1 text-xs font-bold rounded-full border ${
                        wf.status === 'APPROVED'
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : wf.status === 'REJECTED'
                          ? 'bg-rose-50 text-rose-700 border-rose-200'
                          : wf.status === 'RETURNED_FOR_REVISION'
                          ? 'bg-amber-50 text-amber-800 border-amber-200'
                          : 'bg-sky-50 text-sky-700 border-sky-200'
                      }`}
                    >
                      {wf.status === 'APPROVED'
                        ? 'อนุมัติเรียบร้อย'
                        : wf.status === 'REJECTED'
                        ? 'ไม่อนุมัติ'
                        : wf.status === 'RETURNED_FOR_REVISION'
                        ? 'ส่งกลับเพื่อแก้ไข'
                        : `รอการอนุมัติ (ขั้นตอนที่ ${wf.current_step}/${wf.steps.length})`}
                    </span>
                  </div>
                </div>

                {/* Title & Description */}
                <div>
                  <h3 className="text-base font-bold text-slate-900">{wf.title}</h3>
                  <p className="text-xs text-slate-600 leading-relaxed mt-1">{wf.description}</p>
                  <div className="flex items-center gap-4 text-xs text-slate-500 mt-2 flex-wrap">
                    <span>ผู้ยื่นคำขอ: <strong className="text-slate-800">{wf.creator_name}</strong></span>
                    <span>•</span>
                    <span>วันที่ยื่น: {new Date(wf.created_at).toLocaleDateString('th-TH')}</span>
                    {wf.current_department_info && (
                      <>
                        <span>•</span>
                        <span className="text-indigo-700 font-medium">
                          สายสังกัดปัจจุบัน: <strong>{wf.current_department_info.name_th}</strong>
                        </span>
                      </>
                    )}
                  </div>
                </div>

                {/* Tracking Stepper */}
                <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
                  <span className="text-xs font-bold text-slate-600 block">
                    เส้นทางการติดตามการอนุมัติ (Tracking Timeline):
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {wf.steps.map((stepItem, idx) => {
                      const isPast = stepItem.status === 'APPROVED';
                      const isCurrent = wf.current_step === stepItem.step_number && wf.status === 'IN_PROGRESS';

                      return (
                        <div
                          key={idx}
                          className={`p-3 rounded-xl border text-xs space-y-1.5 transition-all ${
                            isPast
                              ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
                              : isCurrent
                              ? 'bg-sky-50 border-sky-300 text-sky-900 shadow-xs ring-1 ring-sky-200'
                              : 'bg-white border-slate-200 text-slate-600'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-bold flex items-center gap-1.5">
                              <span
                                className={`w-5 h-5 rounded-full flex items-center justify-center text-[11px] font-mono ${
                                  isPast
                                    ? 'bg-emerald-600 text-white'
                                    : isCurrent
                                    ? 'bg-sky-600 text-white'
                                    : 'bg-slate-200 text-slate-700'
                                }`}
                              >
                                {stepItem.step_number}
                              </span>
                              <span>{stepItem.approver_name || stepItem.title}</span>
                            </span>
                            {isPast && <CheckCircle2 className="w-4 h-4 text-emerald-600" />}
                            {isCurrent && <Clock className="w-4 h-4 text-sky-600" />}
                          </div>

                          <div className="text-xs text-slate-500 leading-tight">
                            {stepItem.approver_position || stepItem.title}
                          </div>

                          {stepItem.decision_timestamp && (
                            <div className="text-[11px] text-emerald-700 font-semibold font-mono">
                              อนุมัติเมื่อ {new Date(stepItem.decision_timestamp).toLocaleTimeString('th-TH')}
                            </div>
                          )}

                          {stepItem.comments && (
                            <div className="text-[11px] text-slate-700 italic pt-1 border-t border-slate-200">
                              "{stepItem.comments}"
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Action Bar */}
                <div className="flex items-center justify-between pt-2">
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <Paperclip className="w-3.5 h-3.5" />
                    <span>เอกสารแนบ {wf.attachments?.length || 1} ฉบับ</span>
                  </div>

                  {isUserApproverForThisStep && wf.status === 'IN_PROGRESS' && (
                    <button
                      onClick={() => {
                        setSelectedWfForDecision(wf);
                        setPin('');
                        setComments('');
                        setDecisionType('APPROVE');
                      }}
                      className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-xl shadow-sm flex items-center gap-1.5 transition-all"
                    >
                      <Signature className="w-4 h-4" />
                      <span>ลงนาม / พิจารณาเอกสารนี้</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Webhook & Notification Simulator Panel */}
      {webhookConfig && (
        <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4 shadow-sm">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2.5">
              <div className="p-2 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-600">
                <Smartphone className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  ระบบแจ้งเตือนภายนอกและ Webhook (LINE Notify &amp; Telegram Integration)
                </h3>
                <p className="text-xs text-slate-500">
                  ส่งข้อความแจ้งเตือนเอกสารรออนุมัติหรือเหตุการณ์ย้ายโมดูลเข้ากลุ่มแชตเจ้าหน้าที่
                </p>
              </div>
            </div>
            <span className="px-2.5 py-1 text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-md">
              LINE Notify Active
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="space-y-1.5">
              <label className="font-semibold text-slate-700">ข้อความทดสอบส่งแจ้งเตือน:</label>
              <input
                type="text"
                value={testWebhookMessage}
                onChange={(e) => setTestWebhookMessage(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-900 text-xs focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div className="flex items-end">
              <button
                type="button"
                onClick={handleTestWebhook}
                disabled={testingWebhook}
                className="w-full px-4 py-2 bg-sky-600 hover:bg-sky-700 text-white font-semibold rounded-lg flex items-center justify-center gap-2 transition-colors shadow-xs"
              >
                <Send className={`w-4 h-4 ${testingWebhook ? 'animate-spin' : ''}`} />
                <span>{testingWebhook ? 'กำลังส่งข้อมูล...' : 'ส่งทดสอบเข้ากลุ่ม LINE เจ้าหน้าที่'}</span>
              </button>
            </div>
          </div>

          {webhookConfig.last_response_summary && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800 font-mono">
              <strong>ผลการส่งล่าสุด:</strong> {webhookConfig.last_response_summary}
            </div>
          )}
        </div>
      )}

      {/* Decision Modal (E-Signature & PIN Verification) */}
      {selectedWfForDecision && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs animate-fade-in">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-lg w-full shadow-2xl overflow-hidden">
            <div className="p-5 border-b border-slate-200 flex items-center justify-between bg-sky-50/70">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-600">
                  <Signature className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    ลงนามอนุมัติเอกสาร: {selectedWfForDecision.document_code}
                  </h3>
                  <p className="text-xs text-slate-600">
                    ผู้ลงนาม: {currentUser.full_name} ({currentUser.position_title})
                  </p>
                </div>
              </div>
              <button
                onClick={() => setSelectedWfForDecision(null)}
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 transition-colors"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSubmitDecision} className="p-6 space-y-4 text-xs">
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1">
                <div className="font-bold text-slate-900">{selectedWfForDecision.title}</div>
                <div className="text-slate-600 text-xs">
                  งบประมาณ: ฿{selectedWfForDecision.amount?.toLocaleString() || '-'} บาท • โมดูล: {selectedWfForDecision.module_name}
                </div>
              </div>

              {/* Decision Radio Choice */}
              <div className="space-y-1.5">
                <label className="font-semibold text-slate-700">ผลการพิจารณา:</label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setDecisionType('APPROVE')}
                    className={`py-2 px-3 rounded-lg border font-semibold text-xs flex items-center justify-center gap-1.5 transition-all ${
                      decisionType === 'APPROVE'
                        ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>อนุมัติ</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDecisionType('RETURN_FOR_REVISION')}
                    className={`py-2 px-3 rounded-lg border font-semibold text-xs flex items-center justify-center gap-1.5 transition-all ${
                      decisionType === 'RETURN_FOR_REVISION'
                        ? 'bg-amber-600 text-white border-amber-600 shadow-sm'
                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>ตีกลับแก้ไข</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDecisionType('REJECT')}
                    className={`py-2 px-3 rounded-lg border font-semibold text-xs flex items-center justify-center gap-1.5 transition-all ${
                      decisionType === 'REJECT'
                        ? 'bg-rose-600 text-white border-rose-600 shadow-sm'
                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <XCircle className="w-4 h-4" />
                    <span>ไม่อนุมัติ</span>
                  </button>
                </div>
              </div>

              {/* Signature Stamp Preview */}
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1.5">
                <label className="font-semibold text-slate-700 block">ลายมือชื่ออิเล็กทรอนิกส์ (E-Signature):</label>
                <input
                  type="text"
                  value={signatureText}
                  onChange={(e) => setSignatureText(e.target.value)}
                  className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded text-emerald-700 font-bold text-sm italic"
                  placeholder="พิมพ์ชื่อสำหรับลายเซ็น"
                />
              </div>

              {/* 6-Digit PIN Verification */}
              <div className="space-y-1.5">
                <label className="font-semibold text-slate-700 flex items-center justify-between">
                  <span>รหัส PIN 6 หลักเพื่อยืนยันตัวตน *</span>
                  <span className="text-xs text-slate-500 font-mono">(รหัสทดสอบสาธิต: 123456)</span>
                </label>
                <input
                  type="password"
                  required
                  maxLength={6}
                  value={pin}
                  onChange={(e) => setPin(e.target.value)}
                  placeholder="123456"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-900 font-mono text-center tracking-widest text-sm focus:outline-none focus:border-emerald-500"
                />
              </div>

              {/* Comments */}
              <div className="space-y-1.5">
                <label className="font-semibold text-slate-700">ข้อคิดเห็นหรือคำสั่งการเพิ่มเติม:</label>
                <textarea
                  rows={2}
                  value={comments}
                  onChange={(e) => setComments(e.target.value)}
                  placeholder="เช่น เห็นชอบตามเสนอ ให้ดำเนินงานตามระเบียบพัสดุ อบจ.ระยอง อย่างเคร่งครัด"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-900 text-xs focus:outline-none focus:border-emerald-500 resize-none leading-relaxed"
                />
              </div>

              {/* Submit Buttons */}
              <div className="pt-2 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setSelectedWfForDecision(null)}
                  className="px-4 py-2 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 text-xs font-semibold rounded-lg transition-colors"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={submittingDecision || pin.length < 6}
                  className="px-6 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-200 disabled:text-slate-400 text-white text-xs font-semibold rounded-lg shadow-sm transition-all"
                >
                  {submittingDecision ? 'กำลังบันทึกลงนาม...' : 'ยืนยันการลงนามอนุมัติ (Sign & Confirm)'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* New Request Modal */}
      {showNewRequestModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs animate-fade-in">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-lg w-full shadow-2xl overflow-hidden">
            <div className="p-5 border-b border-slate-200 flex items-center justify-between bg-sky-50/70">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-600">
                  <PlusCircle className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">ยื่นคำขออนุมัติเอกสารใหม่</h3>
                  <p className="text-xs text-slate-600">ระบบสายการอนุมัติตามผังโครงสร้าง Bubble อัตโนมัติ</p>
                </div>
              </div>
              <button
                onClick={() => setShowNewRequestModal(false)}
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 transition-colors"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateRequest} className="p-6 space-y-4 text-xs">
              <div className="space-y-1.5">
                <label className="font-semibold text-slate-700">เลือกโมดูลงานที่เกี่ยวข้อง *</label>
                <select
                  value={newReqModuleId}
                  onChange={(e) => setNewReqModuleId(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-900 text-xs focus:outline-none focus:border-emerald-500 font-medium"
                >
                  {modules.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name_th} ({m.code})
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="font-semibold text-slate-700">ชื่อเรื่อง / โครงการที่ขออนุมัติ *</label>
                <input
                  type="text"
                  required
                  placeholder="เช่น ขออนุมัติจัดตั้งศูนย์สอบเทียบมาตรฐานฝีมือแรงงาน EEC"
                  value={newReqTitle}
                  onChange={(e) => setNewReqTitle(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-900 text-xs focus:outline-none focus:border-emerald-500 font-medium"
                />
              </div>

              <div className="space-y-1.5">
                <label className="font-semibold text-slate-700">งบประมาณที่ขอจัดสรร (บาท) - ถ้ามี</label>
                <input
                  type="number"
                  placeholder="เช่น 150000"
                  value={newReqAmount}
                  onChange={(e) => setNewReqAmount(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-900 font-mono text-xs focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="space-y-1.5">
                <label className="font-semibold text-slate-700">รายละเอียดเหตุผลความจำเป็น *</label>
                <textarea
                  rows={3}
                  required
                  placeholder="ระบุวัตถุประสงค์ ผลลัพธ์ที่คาดหวัง และรายละเอียดโครงการ..."
                  value={newReqDescription}
                  onChange={(e) => setNewReqDescription(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-900 text-xs focus:outline-none focus:border-emerald-500 resize-none leading-relaxed"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowNewRequestModal(false)}
                  className="px-4 py-2 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 text-xs font-semibold rounded-lg transition-colors"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={creatingRequest || !newReqTitle}
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-200 disabled:text-slate-400 text-white text-xs font-semibold rounded-lg shadow-sm transition-all"
                >
                  {creatingRequest ? 'กำลังส่งคำขอ...' : 'ยื่นคำขออนุมัติ'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
