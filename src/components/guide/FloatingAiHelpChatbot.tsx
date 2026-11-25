import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  Bot,
  X,
  Send,
  RotateCcw,
  BookOpen,
  AlertCircle,
  Loader2,
  MessageCircleQuestion,
} from 'lucide-react';
import {
  resolveModuleManual,
  type DynamicExternalModuleInput,
} from '../../config/manualRegistry.js';

export interface GuideChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
}

export interface FloatingAiHelpChatbotProps {
  activeModuleId: string;
  userRole?: string;
  userName?: string;
  dynamicExternalModules?: DynamicExternalModuleInput[];
  isOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  externalTriggerPrompt?: string | null;
  onExternalTriggerConsumed?: () => void;
  docked?: boolean;
}

// Safe lightweight formatted text renderer (never uses dangerouslySetInnerHTML)
function renderFormattedLine(text: string): React.ReactNode {
  const segments = text.split(/(\*\*[^*]+\*\*)/g);
  return segments.map((seg, i) => {
    if (seg.startsWith('**') && seg.endsWith('**') && seg.length > 4) {
      return (
        <strong key={i} className="font-extrabold text-slate-950">
          {seg.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={i}>{seg}</React.Fragment>;
  });
}

function SafeMessageContent({ content }: { content: string }) {
  const lines = content.split('\n');
  return (
    <div className="space-y-1.5 text-xs sm:text-[13px] leading-relaxed">
      {lines.map((line, idx) => {
        const trimmed = line.trim();
        if (!trimmed) return <div key={idx} className="h-1" />;
        return (
          <p key={idx} className="break-words">
            {renderFormattedLine(trimmed)}
          </p>
        );
      })}
    </div>
  );
}

export const FloatingAiHelpChatbot: React.FC<FloatingAiHelpChatbotProps> = ({
  activeModuleId,
  userRole = 'USER',
  userName = 'ผู้ใช้งาน',
  dynamicExternalModules = [],
  isOpen: controlledIsOpen,
  onOpenChange,
  externalTriggerPrompt = null,
  onExternalTriggerConsumed,
  docked = false,
}) => {
  // Strictly place all React Hooks at the top of the component
  const [internalIsOpen, setInternalIsOpen] = useState<boolean>(false);
  const [messages, setMessages] = useState<GuideChatMessage[]>([]);
  const [inputText, setInputText] = useState<string>('');
  const [isSending, setIsSending] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const isOpen =
    controlledIsOpen !== undefined ? controlledIsOpen : internalIsOpen;

  const setIsOpen = useCallback(
    (next: boolean) => {
      if (onOpenChange) {
        onOpenChange(next);
      } else {
        setInternalIsOpen(next);
      }
    },
    [onOpenChange]
  );

  const activeManual = useMemo(
    () => resolveModuleManual(activeModuleId, dynamicExternalModules),
    [activeModuleId, dynamicExternalModules]
  );

  const quickSuggestions = useMemo(
    () => [
      `หน้า "${activeManual.menuName}" ใช้งานอย่างไร?`,
      `ขอขั้นตอนการใช้งาน ${activeManual.menuName} แบบทีละขั้น`,
      `มีข้อจำกัดสิทธิ์หรือข้อควรระวังอะไรในหน้านี้?`,
    ],
    [activeManual.menuName]
  );

  useEffect(() => {
    if (isOpen) {
      window.setTimeout(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
        inputRef.current?.focus();
      }, 120);
    }
  }, [isOpen, messages.length]);

  const sendMessageToGemini = useCallback(
    async (rawText: string) => {
      const trimmed = rawText.trim();
      if (!trimmed || isSending) return;

      const userMsg: GuideChatMessage = {
        id: `usr-${Date.now()}`,
        role: 'user',
        content: trimmed,
        createdAt: new Date().toLocaleTimeString('th-TH', {
          hour: '2-digit',
          minute: '2-digit',
        }),
      };

      const historySnapshot = messages.slice(-8).map((m) => ({
        role: m.role,
        content: m.content,
      }));

      setMessages((prev) => [...prev, userMsg]);
      setInputText('');
      setErrorMessage(null);
      setIsSending(true);

      try {
        const res = await fetch('/api/guide-assistant/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: trimmed,
            activeModuleId,
            userRole,
            userName,
            dynamicExternalModules,
            history: historySnapshot,
          }),
        });

        const data = await res.json();
        if (!res.ok || !data.success || !data.reply) {
          throw new Error(
            data?.error || 'ไม่สามารถเชื่อมต่อผู้ช่วย AI คู่มือระบบได้ในขณะนี้'
          );
        }

        const aiMsg: GuideChatMessage = {
          id: `ai-${Date.now()}`,
          role: 'assistant',
          content: String(data.reply),
          createdAt: new Date().toLocaleTimeString('th-TH', {
            hour: '2-digit',
            minute: '2-digit',
          }),
        };
        setMessages((prev) => [...prev, aiMsg]);
      } catch (err: unknown) {
        const msg =
          err instanceof Error
            ? err.message
            : 'เกิดข้อผิดพลาดในการเรียก Gemini API';
        setErrorMessage(msg);
      } finally {
        setIsSending(false);
      }
    },
    [
      isSending,
      messages,
      activeModuleId,
      userRole,
      userName,
      dynamicExternalModules,
    ]
  );

  // รองรับการส่งคำถามอัตโนมัติเมื่อเปิดจากปุ่มใน Interactive Tour
  useEffect(() => {
    if (isOpen && externalTriggerPrompt) {
      const promptToSend = externalTriggerPrompt;
      onExternalTriggerConsumed?.();
      sendMessageToGemini(promptToSend);
    }
  }, [isOpen, externalTriggerPrompt, onExternalTriggerConsumed, sendMessageToGemini]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendMessageToGemini(inputText);
  };

  return (
    <div data-guide-internal-ui="true" className="print:hidden">
      {/* ปุ่มแชทบอทมุมขวาล่าง */}
      {!isOpen && (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          aria-label="เปิดผู้ช่วย AI คู่มือการใช้งาน"
          title="ถามผู้ช่วย AI คู่มือระบบ (Gemini + Manual Registry)"
          className={`${
            docked ? '' : 'fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-40 '
          }flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-[#0F2C59] hover:bg-[#163B75] text-white shadow-xl border border-sky-400/30 text-xs sm:text-sm font-extrabold transition-all cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400`}
        >
          <MessageCircleQuestion className="w-4 h-4 text-amber-300 shrink-0" />
          <span>ผู้ช่วย AI คู่มือระบบ</span>
        </button>
      )}

      {/* หน้าต่าง Floating AI Help Chatbot */}
      {isOpen && (
        <section
          aria-label="ผู้ช่วย AI คู่มือการใช้งานระบบ"
          className="fixed bottom-3 right-3 sm:bottom-5 sm:right-5 z-50 w-[calc(100vw-1.5rem)] sm:w-[410px] h-[540px] max-h-[calc(100dvh-5.5rem)] bg-white rounded-2xl border border-slate-200 shadow-2xl flex flex-col overflow-hidden"
        >
          {/* Header */}
          <div className="px-4 py-3 bg-[#0F2C59] text-white flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-white/15 border border-white/20 flex items-center justify-center shrink-0">
                <Bot className="w-4 h-4 text-amber-300" />
              </div>
              <div className="min-w-0">
                <div className="text-xs sm:text-sm font-extrabold truncate">
                  ผู้ช่วย AI คู่มือระบบ
                </div>
                <div className="text-[11px] text-sky-200 truncate">
                  หน้าปัจจุบัน: {activeManual.menuName}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setMessages([]);
                    setErrorMessage(null);
                  }}
                  title="เริ่มการสนทนาใหม่"
                  className="p-1.5 rounded-lg text-sky-200 hover:text-white hover:bg-white/10 transition cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                title="ปิดหน้าต่างแชท"
                aria-label="ปิดหน้าต่างแชท"
                className="p-1.5 rounded-lg text-sky-200 hover:text-white hover:bg-white/10 transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Messages Area */}
          <div className="flex-1 overflow-y-auto p-3.5 space-y-3 bg-slate-50">
            {/* Initial Knowledge Card from manualRegistry.js */}
            <div className="bg-white border border-slate-200 rounded-xl p-3 space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#0F2C59]">
                <BookOpen className="w-3.5 h-3.5 text-sky-700 shrink-0" />
                <span>ฐานความรู้หลักจาก Manual Registry</span>
              </div>
              <p className="text-xs text-slate-700 leading-relaxed">
                สวัสดีครับ ท่านกำลังเปิดหน้า{' '}
                <strong className="text-slate-900">
                  {activeManual.menuName}
                </strong>{' '}
                — สามารถสอบถามขั้นตอนการใช้งาน สิทธิ์การเข้าถึง หรือค้นหาเมนูต่างๆ
                ในระบบได้เลยครับ
              </p>

              {/* Quick Suggested Prompts */}
              <div className="pt-1 flex flex-col gap-1.5">
                {quickSuggestions.map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    disabled={isSending}
                    onClick={() => sendMessageToGemini(suggestion)}
                    className="text-left px-2.5 py-1.5 rounded-lg bg-slate-50 hover:bg-sky-50 border border-slate-200 hover:border-sky-300 text-[11px] font-bold text-slate-700 hover:text-[#0F2C59] transition cursor-pointer disabled:opacity-50"
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            </div>

            {/* Chat History */}
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${
                  msg.role === 'user' ? 'items-end' : 'items-start'
                }`}
              >
                <div
                  className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 ${
                    msg.role === 'user'
                      ? 'bg-[#0F2C59] text-white rounded-br-xs'
                      : 'bg-white text-slate-800 border border-slate-200 rounded-bl-xs'
                  }`}
                >
                  {msg.role === 'user' ? (
                    <p className="text-xs sm:text-[13px] leading-relaxed break-words">
                      {msg.content}
                    </p>
                  ) : (
                    <SafeMessageContent content={msg.content} />
                  )}
                </div>
                <span className="text-[10px] text-slate-400 mt-1 px-1">
                  {msg.createdAt}
                </span>
              </div>
            ))}

            {/* Loading State */}
            {isSending && (
              <div className="flex items-start">
                <div className="bg-white border border-slate-200 rounded-2xl rounded-bl-xs px-3.5 py-2.5 flex items-center gap-2 text-xs text-slate-600">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#0F2C59]" />
                  <span>กำลังค้นหาคำตอบจากคู่มือระบบ...</span>
                </div>
              </div>
            )}

            {/* Real Error Banner */}
            {errorMessage && (
              <div className="bg-rose-50 border border-rose-200 rounded-xl p-3 text-xs text-rose-900 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <div className="font-bold">ไม่สามารถรับคำตอบได้</div>
                  <div className="mt-0.5 break-words">{errorMessage}</div>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Input Bar */}
          <form
            onSubmit={handleSubmit}
            className="p-3 bg-white border-t border-slate-200 flex items-center gap-2 shrink-0"
          >
            <input
              ref={inputRef}
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder="พิมพ์คำถามเกี่ยวกับการใช้งานระบบ..."
              disabled={isSending}
              className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-slate-50 border border-slate-300 text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#0F2C59] focus:bg-white"
            />
            <button
              type="submit"
              disabled={isSending || !inputText.trim()}
              aria-label="ส่งคำถาม"
              className="w-9 h-9 rounded-xl bg-[#0F2C59] hover:bg-[#163B75] text-white flex items-center justify-center shrink-0 transition disabled:opacity-40 cursor-pointer"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </section>
      )}
    </div>
  );
};
