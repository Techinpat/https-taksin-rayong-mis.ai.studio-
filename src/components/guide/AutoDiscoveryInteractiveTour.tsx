import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  HelpCircle,
  X,
  ChevronLeft,
  ChevronRight,
  BookOpen,
  Sparkles,
  CheckCircle2,
  RefreshCw,
  Compass,
  Info,
} from 'lucide-react';
import {
  resolveModuleManual,
  type DynamicExternalModuleInput,
  type ModuleManualEntry,
} from '../../config/manualRegistry.js';

export interface DiscoveredGuideElement {
  step: number;
  title: string;
  text: string;
  source: 'DATA_ATTR' | 'CSS_SELECTOR';
  selectorUsed?: string;
  element: HTMLElement;
}

export interface AutoDiscoveryInteractiveTourProps {
  activeModuleId: string;
  dynamicExternalModules?: DynamicExternalModuleInput[];
  onAskAiAssistant?: (suggestedQuestion?: string) => void;
}

interface TargetRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

function isElementVisible(el: HTMLElement): boolean {
  if (!el || !el.isConnected) return false;
  if (el.closest('[data-guide-internal-ui="true"]')) return false;
  const style = window.getComputedStyle(el);
  if (
    style.display === 'none' ||
    style.visibility === 'hidden' ||
    Number(style.opacity) === 0
  ) {
    return false;
  }
  const rect = el.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0;
}

function findFirstVisibleBySelector(selector: string): HTMLElement | null {
  if (!selector || !selector.trim()) return null;
  try {
    const matches = Array.from(document.querySelectorAll<HTMLElement>(selector));
    return matches.find((el) => isElementVisible(el)) || null;
  } catch {
    return null;
  }
}

function scanDomAndRegistryGuideSteps(
  activeManual: ModuleManualEntry
): DiscoveredGuideElement[] {
  const discovered: DiscoveredGuideElement[] = [];
  const seenElements = new Set<HTMLElement>();

  // 1) Auto-Discovery ผ่าน HTML attributes [data-guide-step][data-guide-text]
  const attrNodes = Array.from(
    document.querySelectorAll<HTMLElement>('[data-guide-step][data-guide-text]')
  );
  for (const el of attrNodes) {
    if (!isElementVisible(el)) continue;
    const rawStep = el.getAttribute('data-guide-step') || '0';
    const rawText = (el.getAttribute('data-guide-text') || '').trim();
    if (!rawText) continue;
    const parsedStep = Number.parseInt(rawStep, 10);
    const stepNum = Number.isFinite(parsedStep) ? parsedStep : 9999;
    const rawTitle = (
      el.getAttribute('data-guide-title') ||
      el.getAttribute('aria-label') ||
      `จุดแนะนำที่ ${stepNum}`
    ).trim();

    seenElements.add(el);
    discovered.push({
      step: stepNum,
      title: rawTitle,
      text: rawText,
      source: 'DATA_ATTR',
      element: el,
    });
  }

  // 2) ชี้จุดผ่าน CSS Selector / Element ID จาก manualRegistry.js (tourSelectors และ steps[].selector)
  const selectorItems: Array<{
    step: number;
    selector: string;
    title: string;
    text: string;
  }> = [];

  if (Array.isArray(activeManual.tourSelectors)) {
    for (const ts of activeManual.tourSelectors) {
      if (ts?.selector && ts?.text) {
        selectorItems.push({
          step: typeof ts.step === 'number' ? ts.step : selectorItems.length + 1,
          selector: ts.selector,
          title: ts.title || `ขั้นตอนที่ ${ts.step || selectorItems.length + 1}`,
          text: ts.text,
        });
      }
    }
  }

  if (Array.isArray(activeManual.steps)) {
    for (const st of activeManual.steps) {
      if (st?.selector && st?.detail) {
        selectorItems.push({
          step: typeof st.stepNumber === 'number' ? st.stepNumber : selectorItems.length + 1,
          selector: st.selector,
          title: st.title || `ขั้นตอนที่ ${st.stepNumber}`,
          text: st.detail,
        });
      }
    }
  }

  for (const item of selectorItems) {
    const matchedEl = findFirstVisibleBySelector(item.selector);
    if (!matchedEl || seenElements.has(matchedEl)) continue;
    seenElements.add(matchedEl);
    discovered.push({
      step: item.step,
      title: item.title,
      text: item.text,
      source: 'CSS_SELECTOR',
      selectorUsed: item.selector,
      element: matchedEl,
    });
  }

  discovered.sort((a, b) => a.step - b.step);
  return discovered;
}

export const AutoDiscoveryInteractiveTour: React.FC<
  AutoDiscoveryInteractiveTourProps
> = ({ activeModuleId, dynamicExternalModules = [], onAskAiAssistant }) => {
  // Strictly place all React Hooks at the top of the component
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const [viewMode, setViewMode] = useState<'SPOTLIGHT' | 'REGISTRY'>('SPOTLIGHT');
  const [discoveredSteps, setDiscoveredSteps] = useState<
    DiscoveredGuideElement[]
  >([]);
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [registryStepIndex, setRegistryStepIndex] = useState<number>(0);
  const [targetRect, setTargetRect] = useState<TargetRect | null>(null);
  const [headerOffsetTop, setHeaderOffsetTop] = useState<number>(84);

  const activeManual = useMemo(
    () => resolveModuleManual(activeModuleId, dynamicExternalModules),
    [activeModuleId, dynamicExternalModules]
  );

  // คำนวณตำแหน่งมุมขวาบนใต้ Header อัตโนมัติไม่ให้บังแถบ Header ของหน้าเดิม
  const updateHeaderOffset = useCallback(() => {
    const headerEl = document.querySelector('header');
    if (headerEl) {
      const rect = headerEl.getBoundingClientRect();
      if (rect.bottom > 0) {
        setHeaderOffsetTop(Math.round(rect.bottom) + 10);
        return;
      }
    }
    setHeaderOffsetTop(76);
  }, []);

  useEffect(() => {
    updateHeaderOffset();
    window.addEventListener('resize', updateHeaderOffset);
    window.addEventListener('scroll', updateHeaderOffset, true);
    const timer = window.setTimeout(updateHeaderOffset, 250);
    return () => {
      window.removeEventListener('resize', updateHeaderOffset);
      window.removeEventListener('scroll', updateHeaderOffset, true);
      window.clearTimeout(timer);
    };
  }, [updateHeaderOffset, activeModuleId]);

  // ปิดทัวร์อัตโนมัติเมื่อผู้ใช้เปลี่ยนหน้า/โมดูล
  useEffect(() => {
    setIsOpen(false);
    setCurrentIndex(0);
    setRegistryStepIndex(0);
    setTargetRect(null);
  }, [activeModuleId]);

  const measureActiveSpotlight = useCallback(
    (stepsList: DiscoveredGuideElement[], idx: number) => {
      const target = stepsList[idx]?.element;
      if (!target || !target.isConnected) {
        setTargetRect(null);
        return;
      }
      const rect = target.getBoundingClientRect();
      setTargetRect({
        top: rect.top,
        left: rect.left,
        width: rect.width,
        height: rect.height,
      });
    },
    []
  );

  const startGuideTour = useCallback(() => {
    const found = scanDomAndRegistryGuideSteps(activeManual);
    setDiscoveredSteps(found);
    setCurrentIndex(0);
    setRegistryStepIndex(0);
    setIsOpen(true);

    if (found.length > 0) {
      setViewMode('SPOTLIGHT');
      const firstEl = found[0].element;
      firstEl.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
        inline: 'nearest',
      });
      window.setTimeout(() => {
        measureActiveSpotlight(found, 0);
      }, 220);
    } else {
      setViewMode('REGISTRY');
      setTargetRect(null);
    }
  }, [activeManual, measureActiveSpotlight]);

  // อัปเดตกรอบ Spotlight เมื่อเปลี่ยน Step หรือ Resize / Scroll
  useEffect(() => {
    if (!isOpen || viewMode !== 'SPOTLIGHT' || discoveredSteps.length === 0) {
      return;
    }
    const activeItem = discoveredSteps[currentIndex];
    if (!activeItem) return;

    activeItem.element.scrollIntoView({
      behavior: 'smooth',
      block: 'center',
      inline: 'nearest',
    });

    const syncRect = () => measureActiveSpotlight(discoveredSteps, currentIndex);
    const delayTimer = window.setTimeout(syncRect, 200);
    syncRect();

    window.addEventListener('resize', syncRect);
    window.addEventListener('scroll', syncRect, true);

    return () => {
      window.clearTimeout(delayTimer);
      window.removeEventListener('resize', syncRect);
      window.removeEventListener('scroll', syncRect, true);
    };
  }, [isOpen, viewMode, discoveredSteps, currentIndex, measureActiveSpotlight]);

  // คีย์บอร์ด Navigation (Esc / ArrowLeft / ArrowRight)
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
      } else if (e.key === 'ArrowRight') {
        if (viewMode === 'SPOTLIGHT' && currentIndex < discoveredSteps.length - 1) {
          setCurrentIndex((prev) => prev + 1);
        } else if (
          viewMode === 'REGISTRY' &&
          registryStepIndex < activeManual.steps.length - 1
        ) {
          setRegistryStepIndex((prev) => prev + 1);
        }
      } else if (e.key === 'ArrowLeft') {
        if (viewMode === 'SPOTLIGHT' && currentIndex > 0) {
          setCurrentIndex((prev) => prev - 1);
        } else if (viewMode === 'REGISTRY' && registryStepIndex > 0) {
          setRegistryStepIndex((prev) => prev - 1);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    isOpen,
    viewMode,
    currentIndex,
    discoveredSteps.length,
    registryStepIndex,
    activeManual.steps.length,
  ]);

  const tooltipPositionStyle = useMemo<React.CSSProperties>(() => {
    if (!targetRect || typeof window === 'undefined') {
      return {
        top: '50%',
        left: '50%',
        transform: 'translate(-50%, -50%)',
      };
    }

    const viewportW = window.innerWidth;
    const viewportH = window.innerHeight;
    const cardW = Math.min(360, viewportW - 24);
    const estimatedCardH = 230;
    const gap = 14;

    let top = targetRect.top + targetRect.height + gap;
    if (top + estimatedCardH > viewportH - 16) {
      const aboveTop = targetRect.top - estimatedCardH - gap;
      top = aboveTop >= 16 ? aboveTop : Math.max(16, viewportH - estimatedCardH - 16);
    }

    let left = targetRect.left + targetRect.width / 2 - cardW / 2;
    left = Math.max(12, Math.min(left, viewportW - cardW - 12));

    return {
      top: `${Math.round(top)}px`,
      left: `${Math.round(left)}px`,
      width: `${cardW}px`,
    };
  }, [targetRect]);

  const activeSpotlightItem = discoveredSteps[currentIndex] || null;
  const totalManualSteps = activeManual.steps?.length || 0;
  const currentManualStep =
    activeManual.steps?.[registryStepIndex] || activeManual.steps?.[0] || null;

  return (
    <div data-guide-internal-ui="true" className="print:hidden">
      {/* ปุ่ม "คู่มือหน้านี้ (?)" มุมขวาบนของทุกหน้า (จัดตำแหน่งใต้ Header อัตโนมัติ) */}
      <button
        type="button"
        onClick={startGuideTour}
        style={{ top: `${headerOffsetTop}px` }}
        title={`เปิดคู่มือแนะนำการใช้งานหน้า "${activeManual.menuName}"`}
        aria-label="คู่มือหน้านี้ (?)"
        className="fixed right-3 sm:right-6 z-30 flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/95 hover:bg-sky-50 text-[#0F2C59] border border-sky-200 hover:border-sky-400 shadow-sm text-xs font-extrabold whitespace-nowrap transition-all cursor-pointer backdrop-blur-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F2C59]"
      >
        <HelpCircle className="w-3.5 h-3.5 text-sky-600 shrink-0" />
        <span>คู่มือหน้านี้ (?)</span>
      </button>

      {/* โหมด 1: Spotlight Auto-Discovery Tour (รองรับทั้ง data-guide-step และ CSS Selector จาก manualRegistry.js) */}
      {isOpen && viewMode === 'SPOTLIGHT' && activeSpotlightItem && (
        <div className="fixed inset-0 z-50" role="dialog" aria-modal="true">
          <div
            className="fixed inset-0 bg-slate-950/60 transition-opacity"
            onClick={() => setIsOpen(false)}
          />

          {targetRect && (
            <div
              className="fixed pointer-events-none rounded-xl border-2 border-amber-400 shadow-[0_0_0_9999px_rgba(2,6,23,0.62)] transition-all duration-200"
              style={{
                top: `${Math.max(0, targetRect.top - 6)}px`,
                left: `${Math.max(0, targetRect.left - 6)}px`,
                width: `${targetRect.width + 12}px`,
                height: `${targetRect.height + 12}px`,
              }}
            />
          )}

          {/* Floating Tooltip Card */}
          <div
            style={tooltipPositionStyle}
            className="fixed z-[55] bg-white rounded-2xl border border-slate-200 shadow-2xl p-4 text-slate-900"
          >
            <div className="flex items-start justify-between gap-2 mb-2">
              <div className="min-w-0">
                <div className="text-[11px] font-bold text-sky-700">
                  Interactive Tour · ขั้นตอนที่ {currentIndex + 1} จาก{' '}
                  {discoveredSteps.length}
                </div>
                <h3 className="text-sm font-extrabold text-slate-900 mt-0.5 leading-snug">
                  {activeSpotlightItem.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer shrink-0"
                aria-label="ปิดคู่มือ"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-700 leading-relaxed mb-4">
              {activeSpotlightItem.text}
            </p>

            {/* Step Navigation & Actions */}
            <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setViewMode('REGISTRY')}
                className="text-[11px] font-bold text-sky-700 hover:text-sky-900 underline underline-offset-2 cursor-pointer whitespace-nowrap"
              >
                ดูคู่มือทั้งหมด
              </button>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={currentIndex === 0}
                  onClick={() => setCurrentIndex((prev) => Math.max(0, prev - 1))}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer flex items-center gap-1 whitespace-nowrap"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>ย้อนกลับ</span>
                </button>

                {currentIndex < discoveredSteps.length - 1 ? (
                  <button
                    type="button"
                    onClick={() =>
                      setCurrentIndex((prev) =>
                        Math.min(discoveredSteps.length - 1, prev + 1)
                      )
                    }
                    className="px-3 py-1.5 rounded-lg bg-[#0F2C59] hover:bg-[#163B75] text-white text-xs font-bold cursor-pointer flex items-center gap-1 whitespace-nowrap"
                  >
                    <span>ถัดไป</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setIsOpen(false)}
                    className="px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold cursor-pointer flex items-center gap-1 whitespace-nowrap"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>เสร็จสิ้น</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* โหมด 2: Structured Registry Interactive Guide */}
      {isOpen && viewMode === 'REGISTRY' && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-[1px] flex items-center justify-center p-3 sm:p-5"
          role="dialog"
          aria-modal="true"
          onClick={() => setIsOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white border border-slate-200 rounded-2xl shadow-2xl w-full max-w-2xl max-h-[88dvh] flex flex-col overflow-hidden"
          >
            {/* Header */}
            <div className="px-5 py-4 bg-[#0F2C59] text-white flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="text-[11px] font-semibold text-sky-200 flex items-center gap-1.5 flex-wrap">
                  <Compass className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                  <span>{activeManual.group}</span>
                  <span aria-hidden="true">·</span>
                  <span>รหัสโมดูล: {activeManual.moduleId}</span>
                </div>
                <h2 className="text-base sm:text-lg font-extrabold mt-1 leading-snug">
                  {activeManual.menuName}
                </h2>
              </div>

              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white transition cursor-pointer shrink-0"
                aria-label="ปิดหน้าต่างคู่มือ"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              <div>
                <div className="text-xs font-bold text-slate-500 mb-1 flex items-center gap-1.5">
                  <BookOpen className="w-3.5 h-3.5 text-[#0F2C59]" />
                  <span>หน้าที่และความสามารถหลักของระบบ</span>
                </div>
                <p className="text-sm text-slate-800 leading-relaxed">
                  {activeManual.description}
                </p>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700">
                <div className="flex items-center gap-2 min-w-0">
                  <Info className="w-4 h-4 text-sky-700 shrink-0" />
                  <span>
                    {discoveredSteps.length > 0
                      ? `ตรวจพบจุดชี้แนะบนหน้าจอนี้ ${discoveredSteps.length} จุด`
                      : 'แสดงคู่มือทีละขั้นตอนจาก Centralized Manual Registry'}
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {discoveredSteps.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setViewMode('SPOTLIGHT');
                        setCurrentIndex(0);
                      }}
                      className="px-2.5 py-1 rounded-lg bg-[#0F2C59] text-white font-bold hover:bg-[#163B75] cursor-pointer whitespace-nowrap"
                    >
                      เปิด Spotlight Tour
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={startGuideTour}
                    className="px-2.5 py-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap"
                  >
                    <RefreshCw className="w-3 h-3" />
                    <span>สแกนหน้าจออีกครั้ง</span>
                  </button>
                </div>
              </div>

              {totalManualSteps > 0 && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-xs font-extrabold text-slate-900">
                      ขั้นตอนการใช้งาน ({registryStepIndex + 1} / {totalManualSteps})
                    </div>
                    <div className="flex items-center gap-1">
                      {activeManual.steps.map((st, idx) => (
                        <button
                          key={st.stepNumber}
                          type="button"
                          onClick={() => setRegistryStepIndex(idx)}
                          className={`w-7 h-7 rounded-lg text-xs font-extrabold transition cursor-pointer ${
                            idx === registryStepIndex
                              ? 'bg-[#0F2C59] text-white'
                              : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                          }`}
                        >
                          {st.stepNumber}
                        </button>
                      ))}
                    </div>
                  </div>

                  {currentManualStep && (
                    <div className="p-4 rounded-xl bg-sky-50/70 border border-sky-200">
                      <div className="text-xs font-bold text-sky-800">
                        ขั้นตอนที่ {currentManualStep.stepNumber}
                      </div>
                      <div className="text-sm font-extrabold text-slate-900 mt-0.5">
                        {currentManualStep.title}
                      </div>
                      <p className="text-xs sm:text-sm text-slate-700 mt-1.5 leading-relaxed">
                        {currentManualStep.detail}
                      </p>
                    </div>
                  )}

                  <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                    {activeManual.steps.map((st, idx) => (
                      <button
                        key={st.stepNumber}
                        type="button"
                        onClick={() => setRegistryStepIndex(idx)}
                        className={`w-full text-left px-4 py-3 flex items-start gap-3 transition cursor-pointer ${
                          idx === registryStepIndex
                            ? 'bg-slate-50'
                            : 'bg-white hover:bg-slate-50/70'
                        }`}
                      >
                        <span
                          className={`w-6 h-6 rounded-full text-xs font-extrabold flex items-center justify-center shrink-0 mt-0.5 ${
                            idx === registryStepIndex
                              ? 'bg-[#0F2C59] text-white'
                              : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {st.stepNumber}
                        </span>
                        <div className="min-w-0">
                          <div className="text-xs sm:text-sm font-bold text-slate-900">
                            {st.title}
                          </div>
                          <div className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                            {st.detail}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {activeManual.tips && (
                <div className="px-4 py-3 rounded-xl bg-amber-50/70 border border-amber-200 text-xs text-amber-950 leading-relaxed">
                  <span className="font-extrabold">คำแนะนำเพิ่มเติม: </span>
                  {activeManual.tips}
                </div>
              )}
            </div>

            {/* Footer Actions */}
            <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
              {onAskAiAssistant ? (
                <button
                  type="button"
                  onClick={() => {
                    setIsOpen(false);
                    onAskAiAssistant(
                      `ช่วยแนะนำวิธีใช้งานหน้า "${activeManual.menuName}" แบบทีละขั้นตอนและข้อควรระวังให้หน่อย`
                    );
                  }}
                  className="px-3.5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-extrabold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>ถามผู้ช่วย AI เกี่ยวกับหน้านี้</span>
                </button>
              ) : (
                <div />
              )}

              <div className="flex items-center gap-2 ml-auto">
                {totalManualSteps > 1 && (
                  <>
                    <button
                      type="button"
                      disabled={registryStepIndex === 0}
                      onClick={() =>
                        setRegistryStepIndex((prev) => Math.max(0, prev - 1))
                      }
                      className="px-3 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-xs font-bold text-slate-700 disabled:opacity-40 cursor-pointer flex items-center gap-1 whitespace-nowrap"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                      <span>ก่อนหน้า</span>
                    </button>
                    {registryStepIndex < totalManualSteps - 1 ? (
                      <button
                        type="button"
                        onClick={() =>
                          setRegistryStepIndex((prev) =>
                            Math.min(totalManualSteps - 1, prev + 1)
                          )
                        }
                        className="px-3.5 py-2 rounded-xl bg-[#0F2C59] hover:bg-[#163B75] text-white text-xs font-bold cursor-pointer flex items-center gap-1 whitespace-nowrap"
                      >
                        <span>ขั้นตอนถัดไป</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setIsOpen(false)}
                        className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
                      >
                        เข้าใจแล้ว ปิดคู่มือ
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
