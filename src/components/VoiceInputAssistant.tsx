import React, { useState, useEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import {
  Mic,
  MicOff,
  Languages,
  AlertCircle,
  Copy,
  Check,
  X,
} from 'lucide-react';
import {
  readStoredLanguage,
  TRCT_LANGUAGE_CHANGED_EVENT,
} from './LanguageSelector.tsx';

export type VoiceLangCode = 'th-TH' | 'en-US';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionResultListLike {
  length: number;
  [index: number]: SpeechRecognitionResultLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: SpeechRecognitionResultListLike;
}

interface SpeechRecognitionErrorEventLike {
  error: string;
  message?: string;
}

interface SpeechRecognitionInstanceLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionInstanceLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

function mapSpeechErrorToThai(errorCode: string): string {
  switch (errorCode) {
    case 'not-allowed':
    case 'service-not-allowed':
      return 'ยังไม่ได้เปิดสิทธิ์ใช้งานไมโครโฟน กรุณากด "อนุญาต (Allow)" การใช้ไมโครโฟนที่แถบเบราว์เซอร์หรือการตั้งค่าบนมือถือ แล้วลองใหม่อีกครั้ง';
    case 'audio-capture':
      return 'ไม่พบอุปกรณ์ไมโครโฟนหรือไมโครโฟนถูกใช้งานโดยแอปอื่นอยู่ กรุณาตรวจสอบไมโครโฟนของคุณ';
    case 'no-speech':
      return 'ไม่ได้ยินเสียงพูด กรุณาพูดใกล้ไมโครโฟนให้ชัดเจนแล้วลองใหม่อีกครั้ง';
    case 'network':
      return 'การเชื่อมต่ออินเทอร์เน็ตขัดข้อง ไม่สามารถแปลงเสียงเป็นข้อความได้ในขณะนี้';
    case 'aborted':
      return '';
    default:
      return 'เกิดข้อขัดข้องระหว่างรับเสียงพูด กรุณาลองกดปุ่มไมโครโฟนใหม่อีกครั้ง';
  }
}

function isEditableTextElement(el: Element | null): el is HTMLInputElement | HTMLTextAreaElement | HTMLElement {
  if (!el) return false;
  if (el instanceof HTMLTextAreaElement) {
    return !el.disabled && !el.readOnly;
  }
  if (el instanceof HTMLInputElement) {
    if (el.disabled || el.readOnly) return false;
    const unsupportedTypes = new Set([
      'button',
      'checkbox',
      'radio',
      'submit',
      'reset',
      'file',
      'range',
      'color',
      'date',
      'datetime-local',
      'month',
      'time',
      'week',
      'hidden',
      'image',
    ]);
    return !unsupportedTypes.has((el.type || 'text').toLowerCase());
  }
  if (el instanceof HTMLElement && el.isContentEditable) {
    return true;
  }
  return false;
}

function appendTextToElement(
  el: HTMLInputElement | HTMLTextAreaElement | HTMLElement,
  spokenText: string
): boolean {
  const cleanSpoken = spokenText.trim();
  if (!cleanSpoken) return false;

  if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
    const prevValue = el.value || '';
    const needsSpace = prevValue.length > 0 && !/[\s\n]$/.test(prevValue);
    const nextValue = `${prevValue}${needsSpace ? ' ' : ''}${cleanSpoken}`;

    const proto =
      el instanceof HTMLTextAreaElement
        ? window.HTMLTextAreaElement.prototype
        : window.HTMLInputElement.prototype;
    const nativeSetter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;

    if (nativeSetter) {
      nativeSetter.call(el, nextValue);
    } else {
      el.value = nextValue;
    }

    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
    el.focus();
    try {
      const len = nextValue.length;
      el.setSelectionRange(len, len);
    } catch {
      // Some input types (e.g. email/number) do not support setSelectionRange
    }
    return true;
  }

  if (el.isContentEditable) {
    const prevText = el.textContent || '';
    const needsSpace = prevText.length > 0 && !/[\s\n]$/.test(prevText);
    el.textContent = `${prevText}${needsSpace ? ' ' : ''}${cleanSpoken}`;
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.focus();
    return true;
  }

  return false;
}

// -----------------------------------------------------------------------------
// 1. Reusable VoiceInput Component (for direct embedding in forms if desired)
// -----------------------------------------------------------------------------
export interface VoiceInputProps {
  value: string;
  onChange: (nextValue: string) => void;
  multiline?: boolean;
  rows?: number;
  label?: string;
  placeholder?: string;
  className?: string;
  disabled?: boolean;
  defaultLang?: VoiceLangCode;
}

export const VoiceInput: React.FC<VoiceInputProps> = ({
  value,
  onChange,
  multiline = false,
  rows = 3,
  label,
  placeholder = 'พิมพ์ข้อความ หรือกดปุ่มไมโครโฟนเพื่อพูด...',
  className = '',
  disabled = false,
  defaultLang = 'th-TH',
}) => {
  // Strictly place all React Hooks at the top of the component
  const [lang, setLang] = useState<VoiceLangCode>(defaultLang);
  const [isListening, setIsListening] = useState<boolean>(false);
  const [interimText, setInterimText] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognitionInstanceLike | null>(null);
  const latestValueRef = useRef<string>(value);

  useEffect(() => {
    latestValueRef.current = value;
  }, [value]);

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.abort();
      } catch {
        // Ignore cleanup errors
      }
    };
  }, []);

  const stopListening = useCallback(() => {
    try {
      recognitionRef.current?.stop();
    } catch {
      // Ignore stop error
    }
    setIsListening(false);
    setInterimText('');
  }, []);

  const toggleListening = useCallback(() => {
    if (disabled) return;
    if (isListening) {
      stopListening();
      return;
    }

    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setErrorMsg(
        'เบราว์เซอร์นี้ไม่รองรับการพิมพ์ด้วยเสียง (แนะนำ Chrome / Edge / Safari)'
      );
      return;
    }

    setErrorMsg(null);
    setInterimText('');

    try {
      const rec = new Ctor();
      rec.lang = lang;
      rec.continuous = true;
      rec.interimResults = true;
      rec.maxAlternatives = 1;

      rec.onstart = () => {
        setIsListening(true);
      };

      rec.onresult = (event: SpeechRecognitionEventLike) => {
        let finalChunk = '';
        let interimChunk = '';
        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          const result = event.results[i];
          const text = result[0]?.transcript || '';
          if (result.isFinal) {
            finalChunk += text;
          } else {
            interimChunk += text;
          }
        }
        setInterimText(interimChunk.trim());
        if (finalChunk.trim()) {
          const cur = latestValueRef.current || '';
          const needsSpace = cur.length > 0 && !/[\s\n]$/.test(cur);
          const merged = `${cur}${needsSpace ? ' ' : ''}${finalChunk.trim()}`;
          latestValueRef.current = merged;
          onChange(merged);
        }
      };

      rec.onerror = (event: SpeechRecognitionErrorEventLike) => {
        const msg = mapSpeechErrorToThai(event.error);
        if (msg) setErrorMsg(msg);
        setIsListening(false);
        setInterimText('');
      };

      rec.onend = () => {
        setIsListening(false);
        setInterimText('');
      };

      recognitionRef.current = rec;
      rec.start();
    } catch {
      setErrorMsg('ไม่สามารถเปิดใช้งานไมโครโฟนได้ กรุณาตรวจสอบสิทธิ์ไมโครโฟนของเบราว์เซอร์');
      setIsListening(false);
    }
  }, [disabled, isListening, lang, onChange, stopListening]);

  return (
    <div className={`space-y-1.5 ${className}`}>
      {label && (
        <div className="flex items-center justify-between gap-2">
          <label className="text-xs font-bold text-slate-700">{label}</label>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setLang((prev) => (prev === 'th-TH' ? 'en-US' : 'th-TH'))}
              disabled={isListening || disabled}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[11px] font-bold text-slate-700 disabled:opacity-50 cursor-pointer"
              title="สลับภาษาพูด ไทย / อังกฤษ"
            >
              <Languages className="w-3 h-3 text-sky-600" />
              {lang === 'th-TH' ? 'TH' : 'EN'}
            </button>
            <button
              type="button"
              onClick={toggleListening}
              disabled={disabled}
              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-[11px] font-bold transition cursor-pointer ${
                isListening
                  ? 'bg-rose-600 text-white animate-pulse'
                  : 'bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-200'
              }`}
            >
              {isListening ? <MicOff className="w-3 h-3" /> : <Mic className="w-3 h-3" />}
              {isListening ? 'กำลังฟังเสียงพูด...' : 'พิมพ์ด้วยเสียง'}
            </button>
          </div>
        </div>
      )}

      <div className="relative">
        {multiline ? (
          <textarea
            rows={rows}
            value={value}
            disabled={disabled}
            onChange={(e) => onChange(e.target.value)}
            placeholder={placeholder}
            className="w-full px-3 py-2 pr-20 rounded-xl border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
          />
        ) : (
          <input
            type="text"
            value={value}
            disabled={disabled}
            onChange={(e) => onChange(e.target.value)}
            placeholder={placeholder}
            className="w-full px-3 py-2 pr-20 rounded-xl border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
          />
        )}

        {!label && (
          <div className="absolute right-1.5 top-1.5 flex items-center gap-1">
            <button
              type="button"
              onClick={() => setLang((prev) => (prev === 'th-TH' ? 'en-US' : 'th-TH'))}
              disabled={isListening || disabled}
              className="px-1.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-[11px] font-bold text-slate-700 cursor-pointer"
              title="สลับภาษาพูด ไทย / อังกฤษ"
            >
              {lang === 'th-TH' ? 'TH' : 'EN'}
            </button>
            <button
              type="button"
              onClick={toggleListening}
              disabled={disabled}
              aria-label={isListening ? 'หยุดฟังเสียงพูด' : 'เริ่มกรอกข้อมูลด้วยเสียง'}
              className={`w-7 h-7 rounded-lg flex items-center justify-center transition cursor-pointer ${
                isListening
                  ? 'bg-rose-600 text-white animate-pulse'
                  : 'bg-sky-600 hover:bg-sky-700 text-white'
              }`}
            >
              {isListening ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
            </button>
          </div>
        )}
      </div>

      {interimText && (
        <div className="text-xs text-rose-700 font-semibold">
          กำลังฟังเสียงพูด: &ldquo;{interimText}&rdquo;
        </div>
      )}

      {errorMsg && (
        <div className="text-xs text-rose-700 flex items-start gap-1.5 bg-rose-50 border border-rose-200 rounded-lg px-2.5 py-1.5">
          <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}
    </div>
  );
};

// -----------------------------------------------------------------------------
// 2. Floating Voice Mic (Global Assistant for any focused <input>/<textarea>)
// -----------------------------------------------------------------------------
export interface FloatingVoiceMicProps {
  onShowToast?: (message: string, type?: 'success' | 'error') => void;
  docked?: boolean;
}

export const FloatingVoiceMic: React.FC<FloatingVoiceMicProps> = ({
  onShowToast,
  docked = false
}) => {
  // Strictly place all React Hooks at the top of the component
  const [lang, setLang] = useState<VoiceLangCode>(() =>
    readStoredLanguage() === 'en-US' ? 'en-US' : 'th-TH'
  );
  const [isListening, setIsListening] = useState<boolean>(false);
  const [interimText, setInterimText] = useState<string>('');
  const [lastBufferText, setLastBufferText] = useState<string>('');
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [copiedBuffer, setCopiedBuffer] = useState<boolean>(false);
  const [hasFocusedTarget, setHasFocusedTarget] = useState<boolean>(false);

  const recognitionRef = useRef<SpeechRecognitionInstanceLike | null>(null);
  const lastFocusedTargetRef = useRef<
    HTMLInputElement | HTMLTextAreaElement | HTMLElement | null
  >(null);

  useEffect(() => {
    const syncVoiceLangWithApp = () => {
      if (isListening) return;
      setLang(readStoredLanguage() === 'en-US' ? 'en-US' : 'th-TH');
    };
    window.addEventListener(TRCT_LANGUAGE_CHANGED_EVENT, syncVoiceLangWithApp);
    return () => {
      window.removeEventListener(TRCT_LANGUAGE_CHANGED_EVENT, syncVoiceLangWithApp);
    };
  }, [isListening]);

  useEffect(() => {
    const handleFocusIn = (e: FocusEvent) => {
      const target = e.target as Element | null;
      if (isEditableTextElement(target)) {
        lastFocusedTargetRef.current = target;
        setHasFocusedTarget(true);
      }
    };

    const handleFocusOut = () => {
      window.setTimeout(() => {
        const active = document.activeElement;
        if (isEditableTextElement(active)) {
          lastFocusedTargetRef.current = active;
          setHasFocusedTarget(true);
        }
      }, 60);
    };

    document.addEventListener('focusin', handleFocusIn);
    document.addEventListener('focusout', handleFocusOut);
    return () => {
      document.removeEventListener('focusin', handleFocusIn);
      document.removeEventListener('focusout', handleFocusOut);
    };
  }, []);

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.abort();
      } catch {
        // Ignore cleanup
      }
    };
  }, []);

  const stopListening = useCallback(() => {
    try {
      recognitionRef.current?.stop();
    } catch {
      // Ignore stop error
    }
    setIsListening(false);
    setInterimText('');
  }, []);

  const resolveActiveEditable = useCallback(() => {
    const active = document.activeElement;
    if (isEditableTextElement(active)) {
      lastFocusedTargetRef.current = active;
      return active;
    }
    const cached = lastFocusedTargetRef.current;
    if (cached && document.body.contains(cached) && isEditableTextElement(cached)) {
      return cached;
    }
    return null;
  }, []);

  const handleToggleLanguage = useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault();
      if (isListening) return;
      setLang((prev) => {
        const next = prev === 'th-TH' ? 'en-US' : 'th-TH';
        onShowToast?.(
          next === 'th-TH'
            ? 'สลับภาษาพิมพ์ด้วยเสียงเป็น ภาษาไทย (th-TH)'
            : 'สลับภาษาพิมพ์ด้วยเสียงเป็น ภาษาอังกฤษ (en-US)',
          'success'
        );
        return next;
      });
    },
    [isListening, onShowToast]
  );

  const handleToggleMic = useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault();
      if (isListening) {
        stopListening();
        return;
      }

      const Ctor = getSpeechRecognitionCtor();
      if (!Ctor) {
        const msg =
          'เบราว์เซอร์นี้ยังไม่รองรับการพิมพ์ด้วยเสียง แนะนำให้ใช้ Google Chrome, Microsoft Edge หรือ Safari เวอร์ชันล่าสุด';
        setErrorBanner(msg);
        onShowToast?.(msg, 'error');
        return;
      }

      setErrorBanner(null);
      setInterimText('');

      try {
        const rec = new Ctor();
        rec.lang = lang;
        rec.continuous = true;
        rec.interimResults = true;
        rec.maxAlternatives = 1;

        rec.onstart = () => {
          setIsListening(true);
        };

        rec.onresult = (event: SpeechRecognitionEventLike) => {
          let finalChunk = '';
          let interimChunk = '';
          for (let i = event.resultIndex; i < event.results.length; i += 1) {
            const result = event.results[i];
            const transcript = result[0]?.transcript || '';
            if (result.isFinal) {
              finalChunk += transcript;
            } else {
              interimChunk += transcript;
            }
          }

          setInterimText(interimChunk.trim());

          if (finalChunk.trim()) {
            const targetEl = resolveActiveEditable();
            if (targetEl) {
              appendTextToElement(targetEl, finalChunk);
            } else {
              setLastBufferText((prev) => {
                const clean = finalChunk.trim();
                return prev ? `${prev} ${clean}` : clean;
              });
            }
          }
        };

        rec.onerror = (event: SpeechRecognitionErrorEventLike) => {
          const msg = mapSpeechErrorToThai(event.error);
          if (msg) {
            setErrorBanner(msg);
            onShowToast?.(msg, 'error');
          }
          setIsListening(false);
          setInterimText('');
        };

        rec.onend = () => {
          setIsListening(false);
          setInterimText('');
        };

        recognitionRef.current = rec;
        rec.start();
      } catch {
        const msg =
          'ไม่สามารถเริ่มใช้งานไมโครโฟนได้ กรุณาตรวจสอบว่าได้เปิดสิทธิ์ไมโครโฟนในเบราว์เซอร์แล้ว';
        setErrorBanner(msg);
        onShowToast?.(msg, 'error');
        setIsListening(false);
      }
    },
    [isListening, lang, onShowToast, resolveActiveEditable, stopListening]
  );

  const handleCopyBuffer = useCallback(async () => {
    if (!lastBufferText) return;
    try {
      await navigator.clipboard.writeText(lastBufferText);
      setCopiedBuffer(true);
      onShowToast?.('คัดลอกข้อความที่พูดเรียบร้อยแล้ว', 'success');
      window.setTimeout(() => setCopiedBuffer(false), 1800);
    } catch {
      onShowToast?.('ไม่สามารถคัดลอกอัตโนมัติได้ กรุณาเลือกข้อความเพื่อคัดลอก', 'error');
    }
  }, [lastBufferText, onShowToast]);

  if (typeof document === 'undefined') {
    return null;
  }

  const micContent = (
    <div
      data-guide-internal-ui="true"
      className={
        docked
          ? 'flex flex-col items-end gap-2 print:hidden'
          : 'fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-40 flex flex-col items-end gap-2 print:hidden'
      }
    >
      {/* Live Listening / Error / Unfocused Buffer Popover */}
      {(isListening || errorBanner || lastBufferText) && (
        <div className="w-[calc(100vw-2rem)] sm:w-80 bg-white rounded-2xl border border-slate-200 shadow-2xl p-3.5 text-xs space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-extrabold text-slate-900">
              {isListening ? (
                <>
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-600 animate-ping shrink-0" />
                  <span className="text-rose-700">กำลังฟังเสียงพูด ({lang === 'th-TH' ? 'ไทย' : 'EN'})...</span>
                </>
              ) : errorBanner ? (
                <span className="text-rose-700">แจ้งเตือนสิทธิ์ไมโครโฟน</span>
              ) : (
                <span className="text-sky-800">ข้อความจากเสียงพูดล่าสุด</span>
              )}
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={handleToggleLanguage}
                disabled={isListening}
                title="สลับภาษาพิมพ์ด้วยเสียง (th-TH / en-US)"
                className="px-2 py-0.5 rounded-lg bg-slate-100 hover:bg-sky-50 text-slate-700 border border-slate-200 text-[11px] font-extrabold flex items-center gap-1 disabled:opacity-50 cursor-pointer"
              >
                <Languages className="w-3 h-3 text-sky-600" />
                <span>{lang === 'th-TH' ? 'TH' : 'EN'}</span>
              </button>

              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  if (isListening) stopListening();
                  setErrorBanner(null);
                  setLastBufferText('');
                }}
                className="w-6 h-6 rounded-lg hover:bg-slate-100 text-slate-500 flex items-center justify-center cursor-pointer"
                aria-label="ปิดหน้าต่างเสียงพูด"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {isListening && (
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-2.5 text-slate-700 leading-relaxed">
              {interimText ? (
                <span>&ldquo;{interimText}&rdquo;</span>
              ) : hasFocusedTarget ? (
                <span>พูดได้เลย ข้อความจะถูกพิมพ์ต่อท้ายในช่องที่คุณกำลังเลือกอยู่อัตโนมัติ</span>
              ) : (
                <span>กรุณาคลิกช่องกรอกข้อความที่ต้องการ หรือพูดเพื่อบันทึกข้อความไว้คัดลอก</span>
              )}
            </div>
          )}

          {errorBanner && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 p-2.5 text-rose-800 flex items-start gap-2 leading-relaxed">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>{errorBanner}</span>
            </div>
          )}

          {lastBufferText && (
            <div className="space-y-1.5">
              <div className="rounded-xl bg-sky-50 border border-sky-200 p-2.5 text-slate-900 leading-relaxed">
                {lastBufferText}
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] text-slate-500">
                  คลิกในช่องฟอร์มก่อนพูดเพื่อพิมพ์ลงช่องโดยตรง
                </span>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={handleCopyBuffer}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-600 hover:bg-sky-700 text-white font-bold cursor-pointer shrink-0"
                >
                  {copiedBuffer ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  {copiedBuffer ? 'คัดลอกแล้ว' : 'คัดลอก'}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Floating Voice Mic Pill Control */}
      <button
        type="button"
        onMouseDown={(e) => e.preventDefault()}
        onClick={handleToggleMic}
        title={
          isListening
            ? 'กำลังฟังเสียงพูด... (คลิกเพื่อหยุด)'
            : 'กรอกข้อมูลด้วยเสียง (Floating Voice Mic)'
        }
        aria-label={isListening ? 'กำลังฟังเสียงพูด คลิกเพื่อหยุด' : 'เปิดไมโครโฟนกรอกข้อมูลด้วยเสียง'}
        className={`h-10 px-3.5 rounded-xl shadow-xl border text-xs sm:text-sm font-extrabold flex items-center gap-2 transition cursor-pointer whitespace-nowrap ${
          isListening
            ? 'bg-rose-600 hover:bg-rose-700 text-white border-rose-400 animate-pulse'
            : 'bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-400/40'
        }`}
      >
        {isListening ? (
          <>
            <MicOff className="w-4 h-4 shrink-0" />
            <span>กำลังฟังเสียงพูด...</span>
          </>
        ) : (
          <>
            <Mic className="w-4 h-4 shrink-0" />
            <span className="hidden sm:inline">พิมพ์ด้วยเสียง</span>
          </>
        )}
      </button>
    </div>
  );

  if (docked) {
    return micContent;
  }

  return createPortal(micContent, document.body);
};
