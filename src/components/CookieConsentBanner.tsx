/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * Taksin Rayong College of Technology and Vocational Education, Rayong PAO
 * MIS & ERP System - PDPA Cookie Consent Banner & Preference Center
 */

import React, { useState, useEffect } from 'react';
import {
  Cookie,
  ShieldCheck,
  Sliders,
  CheckCircle2,
  X,
  ExternalLink,
  Lock,
  BarChart3,
  Sparkles
} from 'lucide-react';
import { CookieConsentSettings } from '../types/schema';

interface CookieConsentBannerProps {
  onOpenPreferencesTrigger?: boolean;
  onConsentSaved?: () => void;
}

export const CookieConsentBanner: React.FC<CookieConsentBannerProps> = ({
  onConsentSaved
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [showPreferenceModal, setShowPreferenceModal] = useState(false);
  const [settings, setSettings] = useState<CookieConsentSettings>({
    necessary: true,
    analytics: true,
    functional: true
  });
  const [saving, setSaving] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);

  useEffect(() => {
    // Check if user already consented
    const stored = localStorage.getItem('taksin_pdpa_cookie_consent');
    if (!stored) {
      // Delay showing banner slightly for smooth transition
      const timer = setTimeout(() => setIsOpen(true), 1200);
      return () => clearTimeout(timer);
    } else {
      try {
        const parsed = JSON.parse(stored);
        setSettings(parsed);
      } catch {
        // Fallback
      }
    }
  }, []);

  const saveConsentToServer = async (
    consentSettings: CookieConsentSettings,
    consentType: 'ACCEPT_ALL' | 'REJECT_OPTIONAL' | 'CUSTOM_PREFERENCES'
  ) => {
    setSaving(true);
    try {
      let sessionId = sessionStorage.getItem('mis_session_id');
      if (!sessionId) {
        sessionId = `sess-${Math.random().toString(36).substring(2, 10)}`;
        sessionStorage.setItem('mis_session_id', sessionId);
      }

      await fetch('/api/pdpa/cookie-consent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          session_id: sessionId,
          consent_settings: consentSettings,
          consent_type: consentType
        })
      });

      localStorage.setItem('taksin_pdpa_cookie_consent', JSON.stringify(consentSettings));
      setSettings(consentSettings);
      setIsOpen(false);
      setShowPreferenceModal(false);
      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 3000);

      if (onConsentSaved) {
        onConsentSaved();
      }
    } catch (err) {
      console.error('Failed to log cookie consent', err);
      // Still close locally
      localStorage.setItem('taksin_pdpa_cookie_consent', JSON.stringify(consentSettings));
      setIsOpen(false);
      setShowPreferenceModal(false);
    } finally {
      setSaving(false);
    }
  };

  const handleAcceptAll = () => {
    const fullConsent: CookieConsentSettings = {
      necessary: true,
      analytics: true,
      functional: true
    };
    saveConsentToServer(fullConsent, 'ACCEPT_ALL');
  };

  const handleRejectOptional = () => {
    const minConsent: CookieConsentSettings = {
      necessary: true,
      analytics: false,
      functional: false
    };
    saveConsentToServer(minConsent, 'REJECT_OPTIONAL');
  };

  const handleSaveCustom = () => {
    saveConsentToServer(settings, 'CUSTOM_PREFERENCES');
  };

  return (
    <>
      {/* Floating Re-open Button when banner is closed (stacked cleanly above DbStatusBadge) */}
      {!isOpen && (
        <button
          type="button"
          onClick={() => setShowPreferenceModal(true)}
          className="fixed bottom-12 left-2 sm:bottom-14 sm:left-4 z-40 flex items-center gap-2 px-3 py-1.5 bg-white hover:bg-emerald-50 text-slate-700 hover:text-emerald-800 text-xs rounded-full border border-slate-200 hover:border-emerald-300 shadow-md transition-all group cursor-pointer"
          title="ตั้งค่าคุกกี้และความเป็นส่วนตัว PDPA"
        >
          <Cookie className="w-3.5 h-3.5 text-emerald-600 group-hover:rotate-12 transition-transform shrink-0" />
          <span className="font-semibold hidden sm:inline">การตั้งค่าคุกกี้ (PDPA)</span>
        </button>
      )}

      {/* Save Success Floating Toast */}
      {savedSuccess && (
        <div className="fixed bottom-24 left-2 sm:bottom-28 sm:left-4 z-50 flex items-center gap-2 px-4 py-2.5 bg-white border border-emerald-300 text-emerald-800 text-xs font-semibold rounded-xl shadow-lg animate-fade-in">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>บันทึกความยินยอมคุกกี้ตาม พ.ร.บ. PDPA เรียบร้อยแล้ว</span>
        </div>
      )}

      {/* Main Cookie Consent Banner */}
      {isOpen && (
        <div className="fixed bottom-0 inset-x-0 z-50 p-4 sm:p-6 bg-white/95 border-t border-slate-200 shadow-2xl backdrop-blur-xl animate-slide-up">
          <div className="max-w-7xl mx-auto flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
            <div className="flex items-start gap-4 max-w-4xl">
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl shrink-0 mt-1">
                <Cookie className="w-6 h-6 text-emerald-600" />
              </div>
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-base font-bold text-slate-900">
                    นโยบายการใช้คุกกี้และความเป็นส่วนตัว (Cookie &amp; Privacy Notice)
                  </span>
                  <span className="px-2.5 py-0.5 text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-md">
                    พ.ร.บ. คุ้มครองข้อมูลส่วนบุคคล พ.ศ. 2562
                  </span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง สังกัด อบจ.ระยอง
                  ใช้คุกกี้ที่จำเป็นสำหรับการทำงานของระบบสารสนเทศ (Decoupled Routing, Security WAF, Authentication)
                  และคุกกี้เพื่อการวิเคราะห์ปรับปรุงประสบการณ์การใช้งาน
                  ท่านสามารถเลือกยอมรับทั้งหมด ปฏิเสธคุกกี้ที่ไม่จำเป็น หรือปรับแต่งตามหมวดหมู่ได้ทุกเมื่อ
                </p>
                <div className="flex items-center gap-4 pt-1 text-xs text-slate-500">
                  <span className="inline-flex items-center gap-1 text-slate-600">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                    มาตรฐานความมั่นคงปลอดภัย อบจ.ระยอง
                  </span>
                  <button
                    onClick={() => setShowPreferenceModal(true)}
                    className="text-sky-700 hover:text-sky-800 underline font-semibold"
                  >
                    รายละเอียดคุกกี้แต่ละประเภท
                  </button>
                </div>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-wrap items-center gap-2.5 w-full lg:w-auto shrink-0 justify-end">
              <button
                onClick={() => setShowPreferenceModal(true)}
                disabled={saving}
                className="flex-1 sm:flex-none px-4 py-2 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-semibold rounded-lg border border-slate-200 transition-colors flex items-center justify-center gap-1.5"
              >
                <Sliders className="w-3.5 h-3.5" />
                ตั้งค่าคุกกี้
              </button>
              <button
                onClick={handleRejectOptional}
                disabled={saving}
                className="flex-1 sm:flex-none px-4 py-2 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-lg border border-slate-300 transition-colors"
              >
                ปฏิเสธที่ไม่จำเป็น
              </button>
              <button
                onClick={handleAcceptAll}
                disabled={saving}
                className="flex-1 sm:flex-none px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg shadow-sm transition-all"
              >
                {saving ? 'กำลังบันทึก...' : 'ยอมรับทั้งหมด'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Preference Center Modal */}
      {showPreferenceModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs animate-fade-in">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-2xl w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
            {/* Header */}
            <div className="p-5 border-b border-slate-200 flex items-center justify-between bg-sky-50/60">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-emerald-50 border border-emerald-200 rounded-xl">
                  <Sliders className="w-5 h-5 text-emerald-600" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    ศูนย์ควบคุมความยินยอมคุกกี้ (Cookie Preference Center)
                  </h3>
                  <p className="text-xs text-slate-600">
                    วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง สังกัด อบจ.ระยอง
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowPreferenceModal(false)}
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Scrollable Content */}
            <div className="p-6 overflow-y-auto space-y-4 text-xs">
              <div className="p-3.5 bg-sky-50/60 border border-sky-200 rounded-xl text-slate-700 leading-relaxed">
                ตามพระราชบัญญัติคุ้มครองข้อมูลส่วนบุคคล พ.ศ. 2562 (PDPA)
                ท่านมีสิทธิในการควบคุมและเลือกให้ความยินยอมในการจัดเก็บคุกกี้บนอุปกรณ์ของท่าน
                ข้อมูลที่จัดเก็บจะไม่ถูกนำไปใช้ในเชิงพาณิชย์หรือขายต่อบุคคลภายนอกโดยเด็ดขาด
              </div>

              {/* Category 1: Necessary Cookies */}
              <div className="p-4 bg-slate-50/70 border border-slate-200 rounded-xl space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Lock className="w-4 h-4 text-emerald-600" />
                    <span className="font-bold text-slate-900 text-sm">
                      1. คุกกี้ที่จำเป็นอย่างยิ่ง (Strictly Necessary Cookies)
                    </span>
                  </div>
                  <span className="px-2.5 py-0.5 text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-md">
                    เปิดใช้งานเสมอ (Always Active)
                  </span>
                </div>
                <p className="text-slate-600 leading-relaxed">
                  คุกกี้เหล่านี้มีความจำเป็นต่อการทำงานพื้นฐานของระบบ MIS เช่น การรักษาความปลอดภัยของเซสชัน,
                  การป้องกันการโจมตีทางไซเบอร์ (WAF &amp; Rate Limiting), การยืนยันสิทธิ์ RBAC 4 ระดับ,
                  และการสลับโมดูลในสถาปัตยกรรม Decoupled ไม่สามารถปิดการใช้งานส่วนนี้ได้
                </p>
              </div>

              {/* Category 2: Analytics Cookies */}
              <div className="p-4 bg-slate-50/70 border border-slate-200 rounded-xl space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <BarChart3 className="w-4 h-4 text-blue-600" />
                    <span className="font-bold text-slate-900 text-sm">
                      2. คุกกี้เพื่อการวิเคราะห์และวัดผล (Analytics Cookies)
                    </span>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settings.analytics}
                      onChange={(e) =>
                        setSettings((prev) => ({ ...prev, analytics: e.target.checked }))
                      }
                      className="sr-only peer"
                    />
                    <div className="w-11 h-6 bg-slate-300 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
                  </label>
                </div>
                <p className="text-slate-600 leading-relaxed">
                  ช่วยให้วิทยาลัยฯ ทราบสถิติจำนวนผู้เข้าใช้งาน หน้าที่ได้รับความนิยมสูงสุด
                  และอัตราความเร็วในการประมวลผลข้อมูลธุรกรรม เพื่อนำไปใช้วางแผนปรับปรุงระบบแม่ข่ายและโครงสร้างพื้นฐาน
                </p>
              </div>

              {/* Category 3: Functional Cookies */}
              <div className="p-4 bg-slate-50/70 border border-slate-200 rounded-xl space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-amber-600" />
                    <span className="font-bold text-slate-900 text-sm">
                      3. คุกกี้เพื่อการทำงานและปรับแต่ง (Functional Cookies)
                    </span>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settings.functional}
                      onChange={(e) =>
                        setSettings((prev) => ({ ...prev, functional: e.target.checked }))
                      }
                      className="sr-only peer"
                    />
                    <div className="w-11 h-6 bg-slate-300 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-amber-500"></div>
                  </label>
                </div>
                <p className="text-slate-600 leading-relaxed">
                  ช่วยจดจำการตั้งค่าเฉพาะตัวของผู้ใช้งาน เช่น การเลือกมุมมองตาราง/การ์ด,
                  การจดจำตัวกรองกลุ่มงาน, ขนาดตัวอักษร, และการปรับขนาดหน้าต่างในระบบ ERP
                </p>
              </div>
            </div>

            {/* Footer Buttons */}
            <div className="p-5 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3">
              <a
                href="#pdpa-policy"
                onClick={(e) => {
                  e.preventDefault();
                  alert('นโยบายคุ้มครองข้อมูลส่วนบุคคล วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง สังกัด อบจ.ระยอง เป็นไปตาม พ.ร.บ. คุ้มครองข้อมูลส่วนบุคคล พ.ศ. 2562 และประกาศคณะกรรมการ อบจ.ระยอง');
                }}
                className="text-xs text-sky-700 hover:text-sky-800 flex items-center gap-1 font-semibold"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                อ่านนโยบายความเป็นส่วนตัวฉบับเต็ม
              </a>
              <div className="flex items-center gap-2.5">
                <button
                  onClick={handleRejectOptional}
                  disabled={saving}
                  className="px-4 py-2 bg-white hover:bg-slate-100 text-slate-700 text-xs font-semibold border border-slate-300 rounded-lg transition-colors"
                >
                  ปฏิเสธที่ไม่จำเป็น
                </button>
                <button
                  onClick={handleSaveCustom}
                  disabled={saving}
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg shadow-sm transition-all"
                >
                  {saving ? 'กำลังบันทึก...' : 'บันทึกการตั้งค่าของฉัน'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
