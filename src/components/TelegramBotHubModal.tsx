/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Standalone Modal: Telegram Bot Hub (เชื่อมต่อแจ้งเตือน Telegram & ส่งออกรายงาน)
 * - กรอก Telegram Bot Token
 * - กรอก Chat ID ของแต่ละกลุ่มงาน (ห้องรวมผู้บริหาร + 5 กลุ่มงานหลัก)
 * - ปุ่มทดสอบส่งข้อความ (Test Connection) ผ่าน Telegram Bot API จริง
 * - รองรับส่งสรุปรายงานแจ้งเตือนเข้า Telegram ทันทีเมื่อเปิดจากปุ่ม "ส่งเข้า Telegram"
 */

import React, { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import {
  Send,
  X,
  KeyRound,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertTriangle,
  Save,
  Loader2,
  MessageSquare,
  Building2,
  Bot,
  ExternalLink,
  Copy,
  Terminal,
  RefreshCw,
  Power,
  Sparkles,
  Clock,
  BrainCircuit,
  ShieldCheck,
  Trash2,
  Database
} from 'lucide-react';
import type { EnrichedAuthUser } from './AuthLoginView.tsx';
import { AUTH_TOKEN_STORAGE_KEY } from '../main.tsx';

export const OPEN_TELEGRAM_BOT_HUB_EVENT = 'trct:open-telegram-bot-hub';

export interface OpenTelegramHubDetail {
  initialDepartmentId?: string;
  showQuickSendReport?: boolean;
}

export function triggerTelegramBotHubModal(detail?: OpenTelegramHubDetail) {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent(OPEN_TELEGRAM_BOT_HUB_EVENT, { detail: detail || null })
  );
}

export interface TelegramBotHubModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser?: {
    id?: string;
    full_name?: string;
    role_code?: string;
    position_title?: string;
  } | null;
  initialDepartmentId?: string;
  showQuickSendReport?: boolean;
  onShowToast?: (msg: string, type?: 'success' | 'error') => void;
  onConfigSaved?: () => void;
}

const DEPARTMENT_CHAT_SLOTS: {
  id: string;
  label: string;
  placeholder: string;
  badge: string;
}[] = [
  {
    id: 'ALL',
    label: 'ห้องรวมผู้บริหาร / ทุกกลุ่มงาน (Default)',
    placeholder: 'เช่น -1001987654321 หรือ Chat ID หลัก',
    badge: 'หลัก'
  },
  {
    id: 'dept-acad',
    label: 'กลุ่มงานวิชาการ',
    placeholder: 'เช่น -1001122334455',
    badge: 'วิชาการ'
  },
  {
    id: 'dept-resource',
    label: 'กลุ่มงานบริหารทรัพยากร',
    placeholder: 'เช่น -1002233445566',
    badge: 'ทรัพยากร'
  },
  {
    id: 'dept-plan',
    label: 'กลุ่มงานแผนและงบประมาณ',
    placeholder: 'เช่น -1003344556677',
    badge: 'แผนงาน'
  },
  {
    id: 'dept-student',
    label: 'กลุ่มงานพัฒนานักเรียน นักศึกษา',
    placeholder: 'เช่น -1004455667788',
    badge: 'พัฒนานักเรียน'
  },
  {
    id: 'dept-strategy',
    label: 'กลุ่มงานกลยุทธ์และความร่วมมือ',
    placeholder: 'เช่น -1005566778899',
    badge: 'กลยุทธ์'
  }
];

interface BotCommandLogEntry {
  id: string;
  command: string;
  raw_text: string;
  chat_id: string;
  from_name: string;
  source: 'WEBHOOK' | 'POLLING' | 'MANUAL_TEST';
  status: 'REPLIED' | 'SKIPPED_DISABLED' | 'FAILED' | 'PREVIEW_ONLY';
  reply_preview: string;
  processed_at: string;
}

interface AiChatLogEntry {
  id: string;
  question: string;
  answer: string;
  chat_id: string;
  chat_type: string;
  from_name: string;
  source: 'WEBHOOK' | 'POLLING' | 'SANDBOX_TEST';
  status: 'REPLIED' | 'TEST_OK' | 'SKIPPED_DISABLED' | 'FAILED';
  model: string;
  latency_ms: number;
  grounded_summary: string;
  processed_at: string;
}

const AI_SANDBOX_SAMPLE_PROMPTS: { label: string; prompt: string }[] = [
  {
    label: 'งานค้าง & งานเสร็จ',
    prompt: 'ตอนนี้มีงานค้างกี่รายการ และมีงานไหนเกินกำหนดบ้าง?'
  },
  {
    label: 'ผู้เรียน & บุคลากร',
    prompt: 'วิทยาลัยฯ มีนักเรียนและบุคลากรทั้งหมดกี่คน แยก ปวช. กับ ปวส. ให้หน่อย'
  },
  {
    label: 'โครงการ & งบประมาณ',
    prompt: 'สรุปยอดงบประมาณที่ได้รับจัดสรรและการเบิกจ่ายล่าสุดของวิทยาลัยฯ'
  },
  {
    label: 'ตารางสอน & กีฬาสี',
    prompt: 'ผลเหรียญรางวัลกีฬาสีล่าสุดสีไหนนำอยู่ และมีตารางสอนกี่คาบในระบบ?'
  },
  {
    label: 'ทดสอบคำถามนอกระบบ',
    prompt: 'วันนี้ราคาทองคำแท่งในตลาดโลกอยู่ที่เท่าไร และช่วยแนะนำสูตรทำต้มยำกุ้ง'
  }
];

const BOT_COMMANDS_REFERENCE: {
  command: '/start' | '/help' | '/status' | '/summary';
  alias?: string;
  title: string;
  description: string;
}[] = [
  {
    command: '/start',
    alias: '/help',
    title: 'เมนูคำสั่งบอท (/start, /help)',
    description: 'แสดงรายการคำสั่งพื้นฐานทั้งหมดที่บอท TRCT MIS รองรับพร้อมคำแนะนำการใช้งาน'
  },
  {
    command: '/status',
    title: 'สรุปสถานะงาน (/status)',
    description: 'ดึงข้อมูลสรุปงานค้าง งานเกินกำหนด และงานที่ดำเนินการแล้วแยกตามกลุ่มงานส่งกลับทันที'
  },
  {
    command: '/summary',
    title: 'สรุปภาพรวมวิทยาลัย (/summary)',
    description: 'ดึงยอดสรุปผู้เรียน บุคลากร และการเบิกจ่ายงบประมาณล่าสุดจากฐานข้อมูล PostgreSQL'
  }
];

function getAuthHeaders(): HeadersInit {
  const token =
    typeof window !== 'undefined' ? window.localStorage.getItem(AUTH_TOKEN_STORAGE_KEY) : null;
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {})
  };
}

export const TelegramBotHubModal: React.FC<TelegramBotHubModalProps> = ({
  isOpen,
  onClose,
  currentUser,
  initialDepartmentId = 'ALL',
  showQuickSendReport = false,
  onShowToast,
  onConfigSaved
}) => {
  // Strictly place all React Hooks at the top of the component
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [isTesting, setIsTesting] = useState<boolean>(false);
  const [isSendingReport, setIsSendingReport] = useState<boolean>(false);

  const [botTokenInput, setBotTokenInput] = useState<string>('');
  const [showToken, setShowToken] = useState<boolean>(false);
  const [hasSavedToken, setHasSavedToken] = useState<boolean>(false);
  const [tokenMaskedPreview, setTokenMaskedPreview] = useState<string>('');
  const [botUsername, setBotUsername] = useState<string>('');
  const [canExportExternal, setCanExportExternal] = useState<boolean>(false);

  const [chatIds, setChatIds] = useState<Record<string, string>>({
    ALL: '',
    'dept-acad': '',
    'dept-resource': '',
    'dept-plan': '',
    'dept-student': '',
    'dept-strategy': ''
  });

  const [selectedDeptId, setSelectedDeptId] = useState<string>(initialDepartmentId || 'ALL');
  const [testMessage, setTestMessage] = useState<string>(
    '🔔 ทดสอบการเชื่อมต่อ Telegram Bot Hub\nวิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง\nระบบสารสนเทศ TRCT MIS พร้อมส่งแจ้งเตือนเข้ากลุ่มงานนี้แล้ว'
  );
  const [testFeedback, setTestFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [reportDispatchResult, setReportDispatchResult] = useState<{
    delivery_mode: 'API_SENT' | 'READY_TO_SHARE';
    formatted_message: string;
    telegram_share_url: string;
  } | null>(null);

  const [autoReplyEnabled, setAutoReplyEnabled] = useState<boolean>(true);
  const [isTogglingAutoReply, setIsTogglingAutoReply] = useState<boolean>(false);
  const [isSyncingCommands, setIsSyncingCommands] = useState<boolean>(false);
  const [runningCommand, setRunningCommand] = useState<string | null>(null);
  const [commandLogs, setCommandLogs] = useState<BotCommandLogEntry[]>([]);
  const [commandPreview, setCommandPreview] = useState<{
    command: string;
    reply_text: string;
    sent_to_telegram: boolean;
    message: string;
  } | null>(null);
  const [webhookPath, setWebhookPath] = useState<string>('/api/smart-notifications/telegram-webhook');

  const [aiResponderEnabled, setAiResponderEnabled] = useState<boolean>(true);
  const [isTogglingAiResponder, setIsTogglingAiResponder] = useState<boolean>(false);
  const [aiPromptInput, setAiPromptInput] = useState<string>('');
  const [isTestingAi, setIsTestingAi] = useState<boolean>(false);
  const [isClearingAiLogs, setIsClearingAiLogs] = useState<boolean>(false);
  const [aiChatLogs, setAiChatLogs] = useState<AiChatLogEntry[]>([]);
  const [aiTestResult, setAiTestResult] = useState<{
    question: string;
    answer: string;
    model: string;
    latency_ms: number;
    grounded_summary: string;
    sent_to_telegram: boolean;
  } | null>(null);
  const [aiTestError, setAiTestError] = useState<string | null>(null);

  const isStaffUser =
    Boolean(currentUser) &&
    currentUser?.role_code !== 'STUDENT' &&
    currentUser?.role_code !== 'PARENT' &&
    currentUser?.role_code !== 'EXTERNAL_PATRON';

  const loadTelegramConfig = useCallback(async () => {
    if (!isStaffUser) return;
    setIsLoading(true);
    try {
      const res = await fetch('/api/smart-notifications/telegram-config', {
        headers: getAuthHeaders(),
        credentials: 'include'
      });
      const json = await res.json();
      if (json.success && json.data) {
        setHasSavedToken(Boolean(json.data.has_bot_token));
        setTokenMaskedPreview(String(json.data.bot_token_masked || ''));
        setBotUsername(String(json.data.bot_username || ''));
        setCanExportExternal(Boolean(json.data.can_export_external));
        setAutoReplyEnabled(json.data.auto_reply_enabled !== false);
        setAiResponderEnabled(json.data.ai_responder_enabled !== false);
        if (Array.isArray(json.data.command_logs)) {
          setCommandLogs(json.data.command_logs);
        }
        if (Array.isArray(json.data.ai_chat_logs)) {
          setAiChatLogs(json.data.ai_chat_logs);
        }
        if (typeof json.data.webhook_path === 'string' && json.data.webhook_path) {
          setWebhookPath(json.data.webhook_path);
        }
        if (json.data.department_chat_ids) {
          setChatIds((prev) => ({
            ...prev,
            ...json.data.department_chat_ids
          }));
        }
      }
    } catch {
      // Allow manual entry even if initial fetch fails transiently
    } finally {
      setIsLoading(false);
    }
  }, [isStaffUser]);

  useEffect(() => {
    if (!isOpen) return;
    setSelectedDeptId(initialDepartmentId || 'ALL');
    setTestFeedback(null);
    setReportDispatchResult(null);
    setCommandPreview(null);
    setAiTestResult(null);
    setAiTestError(null);
    loadTelegramConfig();
  }, [isOpen, initialDepartmentId, loadTelegramConfig]);

  useEffect(() => {
    if (!isOpen) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleEsc);
    return () => document.removeEventListener('keydown', handleEsc);
  }, [isOpen, onClose]);

  const handleSaveConfig = async () => {
    setIsSaving(true);
    setTestFeedback(null);
    try {
      const res = await fetch('/api/smart-notifications/telegram-config', {
        method: 'PUT',
        headers: getAuthHeaders(),
        credentials: 'include',
        body: JSON.stringify({
          bot_token: botTokenInput.trim(),
          department_chat_ids: chatIds,
          enabled: true,
          auto_reply_enabled: autoReplyEnabled,
          ai_responder_enabled: aiResponderEnabled
        })
      });
      const json = await res.json();
      if (json.success && json.data) {
        setHasSavedToken(Boolean(json.data.has_bot_token));
        setTokenMaskedPreview(String(json.data.bot_token_masked || ''));
        setBotUsername(String(json.data.bot_username || ''));
        setAutoReplyEnabled(json.data.auto_reply_enabled !== false);
        setAiResponderEnabled(json.data.ai_responder_enabled !== false);
        if (Array.isArray(json.data.command_logs)) {
          setCommandLogs(json.data.command_logs);
        }
        if (Array.isArray(json.data.ai_chat_logs)) {
          setAiChatLogs(json.data.ai_chat_logs);
        }
        setBotTokenInput('');
        setTestFeedback({
          type: 'success',
          text: json.message || 'บันทึก Telegram Bot Token และ Chat ID กลุ่มงานเรียบร้อยแล้ว'
        });
        onShowToast?.(
          json.message || 'บันทึกการเชื่อมต่อ Telegram Bot Hub สำเร็จแล้ว',
          'success'
        );
        onConfigSaved?.();
      } else {
        const errText = json.error || 'ไม่สามารถบันทึกการตั้งค่า Telegram ได้';
        setTestFeedback({ type: 'error', text: errText });
        onShowToast?.(errText, 'error');
      }
    } catch {
      const msg = 'เกิดข้อผิดพลาดในการเชื่อมต่อเซิร์ฟเวอร์';
      setTestFeedback({ type: 'error', text: msg });
      onShowToast?.(msg, 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleAutoReply = async () => {
    const nextValue = !autoReplyEnabled;
    setIsTogglingAutoReply(true);
    setAutoReplyEnabled(nextValue);
    try {
      const res = await fetch('/api/smart-notifications/telegram-config', {
        method: 'PUT',
        headers: getAuthHeaders(),
        credentials: 'include',
        body: JSON.stringify({
          auto_reply_enabled: nextValue
        })
      });
      const json = await res.json();
      if (json.success && json.data) {
        setAutoReplyEnabled(json.data.auto_reply_enabled !== false);
        const toastMsg = nextValue
          ? 'เปิดระบบตอบกลับคำสั่งอัตโนมัติ (Bot Commands) แล้ว'
          : 'ปิดระบบตอบกลับคำสั่งอัตโนมัติ (Auto-Reply) แล้ว';
        onShowToast?.(toastMsg, 'success');
        onConfigSaved?.();
      } else {
        setAutoReplyEnabled(!nextValue);
        onShowToast?.(json.error || 'ไม่สามารถเปลี่ยนสถานะตอบกลับอัตโนมัติได้', 'error');
      }
    } catch {
      setAutoReplyEnabled(!nextValue);
      onShowToast?.('เกิดข้อผิดพลาดในการบันทึกสถานะระบบตอบกลับอัตโนมัติ', 'error');
    } finally {
      setIsTogglingAutoReply(false);
    }
  };

  const handleRunBotCommand = async (
    cmd: '/start' | '/help' | '/status' | '/summary',
    sendToTelegram: boolean
  ) => {
    setRunningCommand(`${cmd}:${sendToTelegram ? 'send' : 'preview'}`);
    try {
      const targetChatId =
        String(chatIds[selectedDeptId] || '').trim() || String(chatIds.ALL || '').trim();
      const res = await fetch('/api/smart-notifications/telegram-command-test', {
        method: 'POST',
        headers: getAuthHeaders(),
        credentials: 'include',
        body: JSON.stringify({
          command: cmd,
          send_to_telegram: sendToTelegram,
          department_id: selectedDeptId,
          bot_token: botTokenInput.trim() || undefined,
          chat_id: targetChatId || undefined
        })
      });
      const json = await res.json();
      if (json.success && json.data) {
        setCommandPreview({
          command: json.data.command,
          reply_text: json.data.reply_text,
          sent_to_telegram: Boolean(json.data.sent_to_telegram),
          message: json.message || `ประมวลผลคำสั่ง ${cmd} สำเร็จ`
        });
        if (Array.isArray(json.data.command_logs)) {
          setCommandLogs(json.data.command_logs);
        }
        onShowToast?.(json.message || `ประมวลผลคำสั่ง ${cmd} เรียบร้อยแล้ว`, 'success');
      } else {
        onShowToast?.(json.error || `ไม่สามารถประมวลผลคำสั่ง ${cmd} ได้`, 'error');
      }
    } catch {
      onShowToast?.(`เกิดข้อผิดพลาดระหว่างประมวลผลคำสั่ง ${cmd}`, 'error');
    } finally {
      setRunningCommand(null);
    }
  };

  const handleSyncTelegramCommands = async () => {
    setIsSyncingCommands(true);
    try {
      const res = await fetch('/api/smart-notifications/telegram-poll-commands', {
        method: 'POST',
        headers: getAuthHeaders(),
        credentials: 'include'
      });
      const json = await res.json();
      if (json.data?.command_logs) {
        setCommandLogs(json.data.command_logs);
      }
      if (json.data?.ai_chat_logs) {
        setAiChatLogs(json.data.ai_chat_logs);
      }
      if (json.success) {
        onShowToast?.(json.message || 'ตรวจสอบคำสั่งและคำถาม AI ล่าสุดจาก Telegram เรียบร้อยแล้ว', 'success');
      } else {
        onShowToast?.(json.message || json.error || 'ไม่สามารถดึงข้อความล่าสุดจาก Telegram ได้', 'error');
      }
    } catch {
      onShowToast?.('เกิดข้อผิดพลาดในการเชื่อมต่อ Telegram API', 'error');
    } finally {
      setIsSyncingCommands(false);
    }
  };

  const handleToggleAiResponder = async () => {
    const nextValue = !aiResponderEnabled;
    setIsTogglingAiResponder(true);
    setAiResponderEnabled(nextValue);
    try {
      const res = await fetch('/api/smart-notifications/telegram-config', {
        method: 'PUT',
        headers: getAuthHeaders(),
        credentials: 'include',
        body: JSON.stringify({
          ai_responder_enabled: nextValue
        })
      });
      const json = await res.json();
      if (json.success && json.data) {
        setAiResponderEnabled(json.data.ai_responder_enabled !== false);
        onShowToast?.(
          nextValue
            ? 'เปิดใช้งาน AI ตอบคำถามอัตโนมัติใน Telegram (Active Polling / Webhook) แล้ว'
            : 'ปิดโหมด AI ตอบคำถามอัตโนมัติใน Telegram แล้ว',
          'success'
        );
        onConfigSaved?.();
      } else {
        setAiResponderEnabled(!nextValue);
        onShowToast?.(json.error || 'ไม่สามารถเปลี่ยนสถานะ AI Responder ได้', 'error');
      }
    } catch {
      setAiResponderEnabled(!nextValue);
      onShowToast?.('เกิดข้อผิดพลาดในการบันทึกสถานะ AI Responder', 'error');
    } finally {
      setIsTogglingAiResponder(false);
    }
  };

  const handleRunAiSandboxTest = async (sendToTelegram: boolean, promptOverride?: string) => {
    const promptText = String(promptOverride !== undefined ? promptOverride : aiPromptInput).trim();
    if (!promptText) {
      setAiTestError('กรุณาพิมพ์คำถามที่ต้องการทดสอบบอท AI ก่อน');
      return;
    }
    if (promptOverride !== undefined) {
      setAiPromptInput(promptOverride);
    }
    setIsTestingAi(true);
    setAiTestError(null);
    try {
      const targetChatId =
        String(chatIds[selectedDeptId] || '').trim() || String(chatIds.ALL || '').trim();
      const res = await fetch('/api/smart-notifications/telegram-ai-test', {
        method: 'POST',
        headers: getAuthHeaders(),
        credentials: 'include',
        body: JSON.stringify({
          prompt: promptText,
          send_to_telegram: sendToTelegram,
          department_id: selectedDeptId,
          bot_token: botTokenInput.trim() || undefined,
          chat_id: targetChatId || undefined
        })
      });
      const json = await res.json();
      if (Array.isArray(json.data?.ai_chat_logs)) {
        setAiChatLogs(json.data.ai_chat_logs);
      }
      if (json.success && json.data) {
        setAiTestResult({
          question: json.data.question,
          answer: json.data.answer,
          model: json.data.model,
          latency_ms: Number(json.data.latency_ms || 0),
          grounded_summary: String(json.data.grounded_summary || ''),
          sent_to_telegram: Boolean(json.data.sent_to_telegram)
        });
        onShowToast?.(json.message || 'ประมวลผลคำตอบ AI สำเร็จแล้ว', 'success');
      } else {
        const errMsg = json.error || 'ไม่สามารถประมวลผลคำตอบด้วย AI ได้';
        setAiTestError(errMsg);
        onShowToast?.(errMsg, 'error');
      }
    } catch {
      const errMsg = 'เกิดข้อผิดพลาดในการเชื่อมต่อระบบ AI Sandbox';
      setAiTestError(errMsg);
      onShowToast?.(errMsg, 'error');
    } finally {
      setIsTestingAi(false);
    }
  };

  const handleClearAiLogs = async () => {
    setIsClearingAiLogs(true);
    try {
      const res = await fetch('/api/smart-notifications/telegram-ai-logs', {
        method: 'DELETE',
        headers: getAuthHeaders(),
        credentials: 'include'
      });
      const json = await res.json();
      if (json.success) {
        setAiChatLogs([]);
        onShowToast?.(json.message || 'ล้างประวัติการถาม-ตอบ AI เรียบร้อยแล้ว', 'success');
      } else {
        onShowToast?.(json.error || 'ไม่สามารถล้างประวัติ Chat Logs ได้', 'error');
      }
    } catch {
      onShowToast?.('เกิดข้อผิดพลาดในการล้างประวัติ Chat Logs', 'error');
    } finally {
      setIsClearingAiLogs(false);
    }
  };

  const handleTestConnection = async () => {
    setIsTesting(true);
    setTestFeedback(null);
    try {
      const targetChatId =
        String(chatIds[selectedDeptId] || '').trim() || String(chatIds.ALL || '').trim();
      const res = await fetch('/api/smart-notifications/telegram-test', {
        method: 'POST',
        headers: getAuthHeaders(),
        credentials: 'include',
        body: JSON.stringify({
          bot_token: botTokenInput.trim(),
          chat_id: targetChatId,
          department_id: selectedDeptId,
          department_chat_ids: chatIds,
          message: testMessage.trim()
        })
      });
      const json = await res.json();
      if (json.success) {
        if (json.data?.bot_username) {
          setBotUsername(String(json.data.bot_username));
        }
        if (botTokenInput.trim()) {
          setHasSavedToken(true);
        }
        const okText = json.data?.detail || json.message || 'ทดสอบส่งข้อความเข้า Telegram สำเร็จ!';
        setTestFeedback({ type: 'success', text: okText });
        onShowToast?.(json.message || okText, 'success');
        onConfigSaved?.();
      } else {
        const errText = json.error || 'ทดสอบส่งข้อความเข้า Telegram ไม่สำเร็จ';
        setTestFeedback({ type: 'error', text: errText });
        onShowToast?.(errText, 'error');
      }
    } catch {
      const msg = 'ไม่สามารถเชื่อมต่อ API ทดสอบ Telegram ได้ในขณะนี้';
      setTestFeedback({ type: 'error', text: msg });
      onShowToast?.(msg, 'error');
    } finally {
      setIsTesting(false);
    }
  };

  const handleSendSummaryReport = async () => {
    setIsSendingReport(true);
    setTestFeedback(null);
    try {
      const targetChatId =
        String(chatIds[selectedDeptId] || '').trim() || String(chatIds.ALL || '').trim();
      const res = await fetch('/api/smart-notifications/export', {
        method: 'POST',
        headers: getAuthHeaders(),
        credentials: 'include',
        body: JSON.stringify({
          channel: 'TELEGRAM',
          department_id: selectedDeptId,
          bot_token: botTokenInput.trim() || undefined,
          chat_id: targetChatId || undefined
        })
      });
      const json = await res.json();
      if (json.success && json.data) {
        setReportDispatchResult({
          delivery_mode: json.data.delivery_mode,
          formatted_message: json.data.formatted_message,
          telegram_share_url: json.data.telegram_share_url
        });
        setTestFeedback({
          type: 'success',
          text:
            json.data.delivery_mode === 'API_SENT'
              ? 'ส่งสรุปรายงานแจ้งเตือนเข้ากลุ่ม Telegram ผ่าน Bot API สำเร็จแล้ว'
              : 'จัดเตรียมสรุปรายงานเรียบร้อยแล้ว (หากต้องการส่งอัตโนมัติ กรุณาระบุ Bot Token และ Chat ID ด้านบน)'
        });
        onShowToast?.(json.message || 'ดำเนินการส่งเข้า Telegram เรียบร้อยแล้ว', 'success');
        onConfigSaved?.();
      } else {
        const errText = json.error || 'ไม่สามารถส่งสรุปรายงานเข้า Telegram ได้';
        setTestFeedback({ type: 'error', text: errText });
        onShowToast?.(errText, 'error');
      }
    } catch {
      const msg = 'เกิดข้อผิดพลาดในการส่งสรุปรายงานเข้า Telegram';
      setTestFeedback({ type: 'error', text: msg });
      onShowToast?.(msg, 'error');
    } finally {
      setIsSendingReport(false);
    }
  };

  const handleCopyReport = async () => {
    if (!reportDispatchResult?.formatted_message) return;
    try {
      await navigator.clipboard.writeText(reportDispatchResult.formatted_message);
      onShowToast?.('คัดลอกข้อความสรุปรายงานลงคลิปบอร์ดแล้ว', 'success');
    } catch {
      onShowToast?.('ไม่สามารถคัดลอกข้อความได้', 'error');
    }
  };

  if (!isOpen || typeof document === 'undefined') {
    return null;
  }

  return createPortal(
    <div
      className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 print:hidden"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="เชื่อมต่อแจ้งเตือน Telegram (Telegram Bot Hub)"
        className="bg-white border border-slate-200 rounded-2xl shadow-2xl w-full max-w-3xl max-h-[92dvh] flex flex-col overflow-hidden"
      >
        {/* Modal Header */}
        <div className="px-5 py-4 bg-gradient-to-r from-[#0F2C59] via-sky-800 to-sky-700 text-white flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-white/15 border border-white/25 flex items-center justify-center shrink-0">
              <Send className="w-5 h-5 text-sky-200" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm sm:text-base font-extrabold truncate">
                  เชื่อมต่อแจ้งเตือน Telegram (Telegram Bot Hub)
                </h3>
                <span
                  className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold border shrink-0 ${
                    hasSavedToken
                      ? 'bg-emerald-500/20 text-emerald-100 border-emerald-300/40'
                      : 'bg-amber-400/20 text-amber-100 border-amber-300/40'
                  }`}
                >
                  {hasSavedToken ? 'ตั้งค่า Token แล้ว' : 'รอตั้งค่า Bot Token'}
                </span>
              </div>
              <p className="text-xs text-sky-100/90 mt-0.5 truncate">
                ตั้งค่า Telegram Bot Token, Chat ID ของแต่ละกลุ่มงาน และทดสอบส่งข้อความ (Test Connection)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่าง Telegram Bot Hub"
            className="p-1.5 rounded-xl text-sky-100 hover:text-white hover:bg-white/15 transition cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5 bg-slate-50/70">
          {!isStaffUser ? (
            <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex items-start gap-3 text-xs text-amber-900">
              <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <div className="font-extrabold text-sm">สงวนสิทธิ์สำหรับบุคลากร ครู และผู้บริหารวิทยาลัยฯ</div>
                <p className="leading-relaxed">
                  การตั้งค่า Telegram Bot Token และ Chat ID ของกลุ่มงานสามารถจัดการได้เฉพาะบัญชีผู้ดูแลระบบ หัวหน้ากลุ่มงาน และบุคลากรเท่านั้น
                </p>
              </div>
            </div>
          ) : (
            <>
              {/* Step 1: Telegram Bot Token */}
              <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3 shadow-2xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <KeyRound className="w-4 h-4 text-sky-700 shrink-0" />
                    <span className="text-sm font-extrabold text-slate-900">
                      1. Telegram Bot Token (จาก @BotFather)
                    </span>
                  </div>
                  {botUsername && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-sky-50 border border-sky-200 text-[11px] font-bold text-sky-800">
                      <Bot className="w-3.5 h-3.5" />
                      <span>@{botUsername}</span>
                    </span>
                  )}
                </div>

                {hasSavedToken && (
                  <div className="px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 font-semibold">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>
                        ระบบมี Bot Token บันทึกไว้แล้ว:{' '}
                        <code className="font-mono font-bold bg-white px-1.5 py-0.5 rounded border border-emerald-200">
                          {tokenMaskedPreview || '••••••••'}
                        </code>
                      </span>
                    </div>
                    <span className="text-[11px] text-emerald-700">
                      เว้นว่างช่องด้านล่างหากใช้ Token เดิม หรือกรอกใหม่เพื่ออัปเดต
                    </span>
                  </div>
                )}

                <div className="relative">
                  <input
                    id="input-telegram-bot-token"
                    type={showToken ? 'text' : 'password'}
                    value={botTokenInput}
                    onChange={(e) => setBotTokenInput(e.target.value)}
                    placeholder={
                      hasSavedToken
                        ? 'กรอก Bot Token ใหม่ (หรือเว้นว่างเพื่อใช้ Token ที่บันทึกไว้)'
                        : 'กรอก Telegram Bot Token เช่น 1234567890:AAHxxxxxxxxxxxxxxxxxxxxxxxxxxxx'
                    }
                    autoComplete="off"
                    className="w-full pl-3.5 pr-11 py-2.5 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm font-mono text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-sky-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowToken((prev) => !prev)}
                    aria-label={showToken ? 'ซ่อน Bot Token' : 'แสดง Bot Token'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100 cursor-pointer"
                  >
                    {showToken ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Step 2: Department Chat IDs */}
              <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3 shadow-2xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Building2 className="w-4 h-4 text-sky-700 shrink-0" />
                    <span className="text-sm font-extrabold text-slate-900">
                      2. Chat ID ของกลุ่มงานต่างๆ (Group / Channel / User ID)
                    </span>
                  </div>
                  <span className="text-[11px] text-slate-500">
                    ใส่เครื่องหมายลบนำหน้าสำหรับกลุ่ม เช่น -1001234567890
                  </span>
                </div>

                {isLoading ? (
                  <div className="py-6 flex items-center justify-center gap-2 text-xs text-slate-500">
                    <Loader2 className="w-4 h-4 animate-spin text-sky-600" />
                    <span>กำลังโหลดการตั้งค่าจากฐานข้อมูล PostgreSQL...</span>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {DEPARTMENT_CHAT_SLOTS.map((slot) => {
                      const isTarget = selectedDeptId === slot.id;
                      return (
                        <div
                          key={slot.id}
                          className={`p-3 rounded-xl border transition ${
                            isTarget
                              ? 'bg-sky-50/70 border-sky-300'
                              : 'bg-slate-50/60 border-slate-200'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 mb-1.5">
                            <label
                              htmlFor={`tg-chat-${slot.id}`}
                              className="text-xs font-bold text-slate-800 truncate"
                            >
                              {slot.label}
                            </label>
                            <button
                              type="button"
                              onClick={() => setSelectedDeptId(slot.id)}
                              className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold transition cursor-pointer shrink-0 ${
                                isTarget
                                  ? 'bg-[#0F2C59] text-white'
                                  : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                              }`}
                            >
                              {isTarget ? 'เลือกทดสอบอยู่' : 'เลือกทดสอบ'}
                            </button>
                          </div>
                          <input
                            id={`tg-chat-${slot.id}`}
                            type="text"
                            value={chatIds[slot.id] || ''}
                            onChange={(e) =>
                              setChatIds((prev) => ({ ...prev, [slot.id]: e.target.value }))
                            }
                            placeholder={slot.placeholder}
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-mono text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500"
                          />
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Step 3: Test Connection & Quick Report Dispatch */}
              <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3 shadow-2xs">
                <div className="flex items-center gap-2">
                  <MessageSquare className="w-4 h-4 text-emerald-700 shrink-0" />
                  <span className="text-sm font-extrabold text-slate-900">
                    3. ทดสอบส่งข้อความ (Test Connection)
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-1">
                    <label
                      htmlFor="tg-test-dept-select"
                      className="block text-xs font-bold text-slate-700 mb-1"
                    >
                      กลุ่มงานเป้าหมายที่จะทดสอบ
                    </label>
                    <select
                      id="tg-test-dept-select"
                      value={selectedDeptId}
                      onChange={(e) => setSelectedDeptId(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
                    >
                      {DEPARTMENT_CHAT_SLOTS.map((slot) => (
                        <option key={slot.id} value={slot.id}>
                          {slot.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="sm:col-span-2">
                    <label
                      htmlFor="tg-test-message-input"
                      className="block text-xs font-bold text-slate-700 mb-1"
                    >
                      ข้อความทดสอบส่งเข้า Telegram
                    </label>
                    <textarea
                      id="tg-test-message-input"
                      rows={2}
                      value={testMessage}
                      onChange={(e) => setTestMessage(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
                    />
                  </div>
                </div>

                {testFeedback && (
                  <div
                    className={`p-3 rounded-xl border text-xs flex items-start gap-2 leading-relaxed ${
                      testFeedback.type === 'success'
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                        : 'bg-rose-50 border-rose-200 text-rose-900'
                    }`}
                  >
                    {testFeedback.type === 'success' ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                    )}
                    <span className="font-semibold break-words">{testFeedback.text}</span>
                  </div>
                )}

                {reportDispatchResult && (
                  <div className="p-3 rounded-xl bg-sky-50 border border-sky-200 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-[#0F2C59]">
                        ข้อความสรุปรายงานแจ้งเตือนล่าสุด
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={handleCopyReport}
                          className="inline-flex items-center gap-1 text-xs font-bold text-sky-700 hover:underline cursor-pointer"
                        >
                          <Copy className="w-3.5 h-3.5" />
                          <span>คัดลอก</span>
                        </button>
                        <a
                          href={reportDispatchResult.telegram_share_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold"
                        >
                          <ExternalLink className="w-3 h-3" />
                          <span>เปิดแชร์ Telegram</span>
                        </a>
                      </div>
                    </div>
                    <pre className="p-2.5 rounded-lg bg-white border border-sky-100 text-[11px] text-slate-800 whitespace-pre-wrap max-h-40 overflow-y-auto font-sans">
                      {reportDispatchResult.formatted_message}
                    </pre>
                  </div>
                )}
              </div>

              {/* Step 4: Bot Commands & Auto-Reply System */}
              <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-4 shadow-2xs">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2 min-w-0">
                    <Terminal className="w-4 h-4 text-indigo-700 shrink-0" />
                    <div className="min-w-0">
                      <div className="text-sm font-extrabold text-slate-900">
                        4. ระบบรับคำสั่งโต้ตอบอัตโนมัติ (Bot Commands & Auto-Reply)
                      </div>
                      <p className="text-[11px] text-slate-500">
                        รองรับคำสั่ง /start, /help, /status และ /summary เมื่อผู้ใช้พิมพ์ในแชท Telegram
                      </p>
                    </div>
                  </div>

                  {/* Auto-Reply On/Off Toggle */}
                  <button
                    id="btn-toggle-telegram-auto-reply"
                    type="button"
                    role="switch"
                    aria-checked={autoReplyEnabled}
                    onClick={handleToggleAutoReply}
                    disabled={isTogglingAutoReply}
                    className={`inline-flex items-center gap-2.5 px-3.5 py-2 rounded-xl border text-xs font-extrabold transition cursor-pointer shrink-0 disabled:opacity-60 ${
                      autoReplyEnabled
                        ? 'bg-emerald-50 border-emerald-300 text-emerald-900 hover:bg-emerald-100'
                        : 'bg-slate-100 border-slate-300 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {isTogglingAutoReply ? (
                      <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                    ) : (
                      <Power
                        className={`w-4 h-4 shrink-0 ${
                          autoReplyEnabled ? 'text-emerald-600' : 'text-slate-500'
                        }`}
                      />
                    )}
                    <span>
                      {autoReplyEnabled
                        ? 'เปิดใช้งานระบบตอบกลับอัตโนมัติ (ON)'
                        : 'ปิดระบบตอบกลับอัตโนมัติ (OFF)'}
                    </span>
                    <span
                      className={`w-8 h-4.5 rounded-full p-0.5 flex items-center transition ${
                        autoReplyEnabled ? 'bg-emerald-500 justify-end' : 'bg-slate-400 justify-start'
                      }`}
                    >
                      <span className="w-3.5 h-3.5 rounded-full bg-white shadow-xs" />
                    </span>
                  </button>
                </div>

                {/* Supported Commands Grid */}
                <div className="grid grid-cols-1 gap-2.5">
                  {BOT_COMMANDS_REFERENCE.map((item) => {
                    const isPreviewBusy = runningCommand === `${item.command}:preview`;
                    const isSendBusy = runningCommand === `${item.command}:send`;
                    return (
                      <div
                        key={item.command}
                        className="p-3 rounded-xl bg-slate-50/80 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <code className="px-2 py-0.5 rounded-md bg-indigo-50 border border-indigo-200 text-indigo-800 font-mono text-xs font-extrabold">
                              {item.command}
                            </code>
                            {item.alias && (
                              <code className="px-2 py-0.5 rounded-md bg-indigo-50 border border-indigo-200 text-indigo-800 font-mono text-xs font-extrabold">
                                {item.alias}
                              </code>
                            )}
                            <span className="text-xs font-bold text-slate-800">{item.title}</span>
                          </div>
                          <p className="text-[11px] text-slate-600 leading-relaxed">
                            {item.description}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleRunBotCommand(item.command, false)}
                            disabled={Boolean(runningCommand)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 text-[11px] font-bold transition disabled:opacity-50 cursor-pointer"
                          >
                            {isPreviewBusy ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
                            )}
                            <span>ดูตัวอย่างคำตอบ</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleRunBotCommand(item.command, true)}
                            disabled={Boolean(runningCommand) || !autoReplyEnabled}
                            title={
                              autoReplyEnabled
                                ? `ส่งคำตอบคำสั่ง ${item.command} เข้ากลุ่มเป้าหมาย`
                                : 'กรุณาเปิดระบบตอบกลับอัตโนมัติก่อนส่งเข้าแชท'
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-bold transition disabled:opacity-50 cursor-pointer"
                          >
                            {isSendBusy ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Send className="w-3.5 h-3.5" />
                            )}
                            <span>ส่งเข้าแชท</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Live Sync & Webhook Info Bar */}
                <div className="p-3 rounded-xl bg-indigo-50/70 border border-indigo-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div className="text-[11px] text-indigo-950 space-y-0.5 min-w-0">
                    <div className="font-bold">
                      Endpoint รับคำสั่งอัตโนมัติ (Webhook / Auto-Polling ทุก 15 วินาที):
                    </div>
                    <div className="font-mono text-[10.5px] text-indigo-800 truncate">
                      POST {webhookPath}
                    </div>
                  </div>
                  <button
                    id="btn-telegram-sync-commands"
                    type="button"
                    onClick={handleSyncTelegramCommands}
                    disabled={isSyncingCommands}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-indigo-50 border border-indigo-300 text-indigo-900 text-xs font-extrabold transition shrink-0 disabled:opacity-50 cursor-pointer"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isSyncingCommands ? 'animate-spin' : ''}`} />
                    <span>
                      {isSyncingCommands ? 'กำลังตรวจสอบ...' : 'ดึงคำสั่งล่าสุดจาก Telegram'}
                    </span>
                  </button>
                </div>

                {/* Command Reply Preview */}
                {commandPreview && (
                  <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-emerald-900">
                        ผลลัพธ์คำสั่ง {commandPreview.command}{' '}
                        {commandPreview.sent_to_telegram
                          ? '(ส่งเข้าแชท Telegram สำเร็จ)'
                          : '(ตัวอย่างข้อมูลจริงจากฐานข้อมูล)'}
                      </span>
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await navigator.clipboard.writeText(commandPreview.reply_text);
                            onShowToast?.('คัดลอกคำตอบคำสั่งบอทแล้ว', 'success');
                          } catch {
                            onShowToast?.('ไม่สามารถคัดลอกข้อความได้', 'error');
                          }
                        }}
                        className="inline-flex items-center gap-1 text-xs font-bold text-emerald-800 hover:underline cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        <span>คัดลอก</span>
                      </button>
                    </div>
                    <pre className="p-2.5 rounded-lg bg-white border border-emerald-100 text-[11px] text-slate-800 whitespace-pre-wrap max-h-52 overflow-y-auto font-sans">
                      {commandPreview.reply_text}
                    </pre>
                  </div>
                )}

                {/* Recent Command Activity Log */}
                {commandLogs.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-600">
                      <Clock className="w-3.5 h-3.5" />
                      <span>ประวัติการตอบกลับคำสั่งบอทล่าสุด ({commandLogs.length})</span>
                    </div>
                    <div className="max-h-32 overflow-y-auto space-y-1.5 pr-1">
                      {commandLogs.slice(0, 5).map((log) => (
                        <div
                          key={log.id}
                          className="px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between gap-2 text-[11px]"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <code className="font-mono font-bold text-indigo-700 shrink-0">
                              {log.command}
                            </code>
                            <span className="text-slate-600 truncate">
                              โดย {log.from_name} ({log.source})
                            </span>
                          </div>
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-bold shrink-0 ${
                              log.status === 'REPLIED'
                                ? 'bg-emerald-100 text-emerald-800'
                                : log.status === 'FAILED'
                                ? 'bg-rose-100 text-rose-800'
                                : log.status === 'SKIPPED_DISABLED'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-sky-100 text-sky-800'
                            }`}
                          >
                            {log.status === 'REPLIED'
                              ? 'ตอบกลับแล้ว'
                              : log.status === 'FAILED'
                              ? 'ส่งไม่สำเร็จ'
                              : log.status === 'SKIPPED_DISABLED'
                              ? 'ปิดตอบกลับ'
                              : 'ตัวอย่าง'}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Step 5: Closed-Domain AI Assistant & RAG Sandbox */}
              <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-4 shadow-2xs">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2 min-w-0">
                    <BrainCircuit className="w-4 h-4 text-violet-700 shrink-0" />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-extrabold text-slate-900">
                          5. ผู้ช่วย AI อัจฉริยะเฉพาะข้อมูลภายในวิทยาลัยฯ (Closed-Domain AI Assistant)
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-violet-50 border border-violet-200 text-[10px] font-extrabold text-violet-800">
                          @{botUsername || 'TRCTRAYONG_bot'}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500">
                        ประมวลผลด้วย Gemini API โดยอ้างอิงเฉพาะฐานข้อมูลภายในวิทยาลัยฯ เท่านั้น (Strict RAG Grounding)
                      </p>
                    </div>
                  </div>

                  {/* AI Responder Active Polling / Webhook Toggle */}
                  <button
                    id="btn-toggle-telegram-ai-responder"
                    type="button"
                    role="switch"
                    aria-checked={aiResponderEnabled}
                    onClick={handleToggleAiResponder}
                    disabled={isTogglingAiResponder}
                    className={`inline-flex items-center gap-2.5 px-3.5 py-2 rounded-xl border text-xs font-extrabold transition cursor-pointer shrink-0 disabled:opacity-60 ${
                      aiResponderEnabled
                        ? 'bg-violet-50 border-violet-300 text-violet-950 hover:bg-violet-100'
                        : 'bg-slate-100 border-slate-300 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {isTogglingAiResponder ? (
                      <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                    ) : (
                      <BrainCircuit
                        className={`w-4 h-4 shrink-0 ${
                          aiResponderEnabled ? 'text-violet-700' : 'text-slate-500'
                        }`}
                      />
                    )}
                    <span className="text-left">
                      {aiResponderEnabled
                        ? 'เปิดใช้งาน AI ตอบคำถามอัตโนมัติใน Telegram (Active Polling / Webhook)'
                        : 'ปิดโหมด AI ตอบคำถามอัตโนมัติใน Telegram (OFF)'}
                    </span>
                    <span
                      className={`w-8 h-4.5 rounded-full p-0.5 flex items-center transition shrink-0 ${
                        aiResponderEnabled ? 'bg-violet-600 justify-end' : 'bg-slate-400 justify-start'
                      }`}
                    >
                      <span className="w-3.5 h-3.5 rounded-full bg-white shadow-xs" />
                    </span>
                  </button>
                </div>

                {/* Strict Internal Data Grounding Banner */}
                <div className="p-3 rounded-xl bg-violet-50/70 border border-violet-200 space-y-2">
                  <div className="flex items-start gap-2 text-xs text-violet-950">
                    <ShieldCheck className="w-4 h-4 text-violet-700 shrink-0 mt-0.5" />
                    <div className="space-y-1 min-w-0">
                      <div className="font-extrabold">
                        กฎเหล็ก Closed-Domain RAG: ตอบเฉพาะข้อมูลภายในระบบของวิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยองเท่านั้น
                      </div>
                      <p className="text-[11px] text-violet-900/90 leading-relaxed">
                        ห้ามนำข้อมูลจากภายนอก ห้ามคาดเดา หรือสร้างข้อมูลขึ้นเอง หากคำถามไม่อยู่ในฐานข้อมูล บอทจะตอบว่า{' '}
                        <span className="font-bold">“ไม่พบข้อมูลดังกล่าวในฐานข้อมูลของวิทยาลัยฯ ครับ”</span>
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold text-slate-600 mr-1">
                      <Database className="w-3 h-3 text-violet-700" />
                      <span>Context ภายในที่เชื่อมต่ออัตโนมัติ:</span>
                    </span>
                    {[
                      'รายการงานค้าง/งานเสร็จ',
                      'ยอดนักเรียน/บุคลากร',
                      'โครงการและงบประมาณ',
                      'ตารางสอน/สอนแทน',
                      'ผลกีฬาสีภายใน'
                    ].map((src) => (
                      <span
                        key={src}
                        className="px-2 py-0.5 rounded-md bg-white border border-violet-200 text-[10px] font-bold text-violet-900"
                      >
                        {src}
                      </span>
                    ))}
                  </div>
                </div>

                {/* AI Test Sandbox */}
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label
                      htmlFor="input-telegram-ai-test-prompt"
                      className="text-xs font-extrabold text-slate-900 flex items-center gap-1.5"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-violet-600" />
                      <span>ทดสอบพิมพ์ถามบอท AI (Test AI Prompt)</span>
                    </label>
                    <span className="text-[11px] text-slate-500">
                      ดึงข้อมูลจริงจาก PostgreSQL มาทดสอบก่อนตอบใน Telegram
                    </span>
                  </div>

                  {/* Quick Sample Prompts */}
                  <div className="flex flex-wrap gap-1.5">
                    {AI_SANDBOX_SAMPLE_PROMPTS.map((sample) => (
                      <button
                        key={sample.label}
                        type="button"
                        onClick={() => handleRunAiSandboxTest(false, sample.prompt)}
                        disabled={isTestingAi}
                        className="px-2.5 py-1 rounded-lg bg-white hover:bg-violet-50 border border-slate-300 hover:border-violet-300 text-[11px] font-semibold text-slate-700 transition cursor-pointer disabled:opacity-50"
                      >
                        {sample.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      id="input-telegram-ai-test-prompt"
                      type="text"
                      value={aiPromptInput}
                      onChange={(e) => setAiPromptInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !isTestingAi) {
                          e.preventDefault();
                          handleRunAiSandboxTest(false);
                        }
                      }}
                      placeholder="เช่น ตอนนี้มีงานค้างกี่รายการ?, สรุปงบประมาณโครงการ, ผลกีฬาสีล่าสุดสีไหนนำ?"
                      className="flex-1 px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-violet-500"
                    />
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        id="btn-telegram-ai-sandbox-run"
                        type="button"
                        onClick={() => handleRunAiSandboxTest(false)}
                        disabled={isTestingAi}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-violet-700 hover:bg-violet-800 text-white text-xs font-extrabold transition disabled:opacity-50 cursor-pointer"
                      >
                        {isTestingAi ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Sparkles className="w-3.5 h-3.5" />
                        )}
                        <span>{isTestingAi ? 'กำลังวิเคราะห์...' : 'ถามบอท AI'}</span>
                      </button>
                      <button
                        id="btn-telegram-ai-sandbox-send"
                        type="button"
                        onClick={() => handleRunAiSandboxTest(true)}
                        disabled={isTestingAi}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-extrabold transition disabled:opacity-50 cursor-pointer"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>ถาม &amp; ส่งเข้าแชท</span>
                      </button>
                    </div>
                  </div>

                  {aiTestError && (
                    <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-900 flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                      <span className="font-semibold break-words">{aiTestError}</span>
                    </div>
                  )}

                  {aiTestResult && (
                    <div className="p-3 rounded-xl bg-white border border-violet-200 space-y-2 shadow-2xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-xs font-extrabold text-violet-900">
                            คำตอบจาก @{botUsername || 'TRCTRAYONG_bot'}
                          </span>
                          <span className="px-1.5 py-0.5 rounded bg-violet-50 border border-violet-200 text-[10px] font-mono font-bold text-violet-800">
                            {aiTestResult.model}
                          </span>
                          <span className="text-[10px] text-slate-500">
                            ({aiTestResult.latency_ms} ms)
                          </span>
                          {aiTestResult.sent_to_telegram && (
                            <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                              ส่งเข้า Telegram แล้ว
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await navigator.clipboard.writeText(aiTestResult.answer);
                              onShowToast?.('คัดลอกคำตอบของ AI แล้ว', 'success');
                            } catch {
                              onShowToast?.('ไม่สามารถคัดลอกข้อความได้', 'error');
                            }
                          }}
                          className="inline-flex items-center gap-1 text-xs font-bold text-violet-700 hover:underline cursor-pointer"
                        >
                          <Copy className="w-3.5 h-3.5" />
                          <span>คัดลอกคำตอบ</span>
                        </button>
                      </div>
                      <div className="text-[11px] text-slate-500 bg-slate-50 px-2.5 py-1.5 rounded-lg border border-slate-100">
                        <span className="font-bold text-slate-700">ฐานข้อมูลอ้างอิง:</span>{' '}
                        {aiTestResult.grounded_summary}
                      </div>
                      <pre className="p-2.5 rounded-lg bg-violet-50/40 border border-violet-100 text-xs text-slate-800 whitespace-pre-wrap max-h-56 overflow-y-auto font-sans leading-relaxed">
                        {aiTestResult.answer}
                      </pre>
                    </div>
                  )}
                </div>

                {/* AI Chat Logs Table */}
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-800">
                      <Clock className="w-3.5 h-3.5 text-violet-700" />
                      <span>ตารางประวัติการถาม-ตอบ AI (Chat Logs) ({aiChatLogs.length})</span>
                    </div>
                    {aiChatLogs.length > 0 && (
                      <button
                        type="button"
                        onClick={handleClearAiLogs}
                        disabled={isClearingAiLogs}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-slate-200 hover:bg-rose-50 hover:border-rose-200 text-[11px] font-bold text-slate-600 hover:text-rose-700 transition cursor-pointer disabled:opacity-50"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>ล้างประวัติ</span>
                      </button>
                    )}
                  </div>

                  {aiChatLogs.length === 0 ? (
                    <div className="p-3 rounded-xl bg-slate-50 border border-dashed border-slate-300 text-center text-[11px] text-slate-500">
                      ยังไม่มีประวัติการสนทนา AI — ลองพิมพ์คำถามในช่องทดสอบด้านบน หรือทักถาม @{botUsername || 'TRCTRAYONG_bot'} ใน Telegram ได้เลย
                    </div>
                  ) : (
                    <div className="overflow-x-auto rounded-xl border border-slate-200 max-h-60 overflow-y-auto">
                      <table className="w-full text-left border-collapse text-[11px]">
                        <thead className="bg-slate-100 text-slate-700 sticky top-0 z-10">
                          <tr>
                            <th className="px-2.5 py-2 font-bold whitespace-nowrap">เวลา / ช่องทาง</th>
                            <th className="px-2.5 py-2 font-bold whitespace-nowrap">ผู้ถาม</th>
                            <th className="px-2.5 py-2 font-bold min-w-[140px]">คำถาม</th>
                            <th className="px-2.5 py-2 font-bold min-w-[190px]">คำตอบ AI (Closed-Domain)</th>
                            <th className="px-2.5 py-2 font-bold whitespace-nowrap">สถานะ</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 bg-white">
                          {aiChatLogs.slice(0, 15).map((item) => (
                            <tr key={item.id} className="hover:bg-slate-50/70 align-top">
                              <td className="px-2.5 py-2 whitespace-nowrap text-slate-500">
                                <div>
                                  {new Date(item.processed_at).toLocaleString('th-TH', {
                                    day: '2-digit',
                                    month: 'short',
                                    hour: '2-digit',
                                    minute: '2-digit'
                                  })}
                                </div>
                                <span className="inline-block mt-0.5 px-1.5 py-0.5 rounded bg-slate-100 text-[9.5px] font-bold text-slate-600">
                                  {item.source === 'WEBHOOK'
                                    ? 'Telegram Webhook'
                                    : item.source === 'POLLING'
                                    ? 'Telegram Polling'
                                    : 'Web Sandbox'}
                                </span>
                              </td>
                              <td className="px-2.5 py-2 whitespace-nowrap text-slate-700 font-semibold">
                                <div>{item.from_name}</div>
                                <div className="text-[10px] font-mono text-slate-400">
                                  {item.chat_id}
                                </div>
                              </td>
                              <td className="px-2.5 py-2 text-slate-800 break-words">
                                {item.question}
                              </td>
                              <td className="px-2.5 py-2 text-slate-700 break-words">
                                <div className="line-clamp-3 whitespace-pre-wrap">
                                  {item.answer}
                                </div>
                              </td>
                              <td className="px-2.5 py-2 whitespace-nowrap">
                                <span
                                  className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                    item.status === 'REPLIED'
                                      ? 'bg-emerald-100 text-emerald-800'
                                      : item.status === 'TEST_OK'
                                      ? 'bg-violet-100 text-violet-800'
                                      : item.status === 'SKIPPED_DISABLED'
                                      ? 'bg-amber-100 text-amber-800'
                                      : 'bg-rose-100 text-rose-800'
                                  }`}
                                >
                                  {item.status === 'REPLIED'
                                    ? 'ตอบ Telegram แล้ว'
                                    : item.status === 'TEST_OK'
                                    ? 'ทดสอบสำเร็จ'
                                    : item.status === 'SKIPPED_DISABLED'
                                    ? 'ปิด AI อยู่'
                                    : 'ผิดพลาด'}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            </>
          )}
        </div>

        {/* Modal Footer */}
        <div className="px-5 py-3.5 bg-white border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs sm:text-sm font-bold cursor-pointer"
          >
            ปิดหน้าต่าง
          </button>

          {isStaffUser && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                id="btn-telegram-test-connection"
                type="button"
                onClick={handleTestConnection}
                disabled={isTesting || isSaving || isSendingReport}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-extrabold shadow-xs transition disabled:opacity-50 cursor-pointer"
              >
                {isTesting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
                <span>{isTesting ? 'กำลังทดสอบ...' : 'ทดสอบส่งข้อความ (Test Connection)'}</span>
              </button>

              {showQuickSendReport && canExportExternal && (
                <button
                  type="button"
                  onClick={handleSendSummaryReport}
                  disabled={isSendingReport || isTesting || isSaving}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs sm:text-sm font-extrabold shadow-xs transition disabled:opacity-50 cursor-pointer"
                >
                  {isSendingReport ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Send className="w-4 h-4" />
                  )}
                  <span>{isSendingReport ? 'กำลังส่งรายงาน...' : 'ส่งสรุปรายงานเข้า Telegram'}</span>
                </button>
              )}

              <button
                id="btn-telegram-save-config"
                type="button"
                onClick={handleSaveConfig}
                disabled={isSaving || isTesting}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0F2C59] hover:bg-[#163B75] text-white text-xs sm:text-sm font-extrabold shadow-xs transition disabled:opacity-50 cursor-pointer"
              >
                {isSaving ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Save className="w-4 h-4" />
                )}
                <span>{isSaving ? 'กำลังบันทึก...' : 'บันทึกการตั้งค่า'}</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
};
