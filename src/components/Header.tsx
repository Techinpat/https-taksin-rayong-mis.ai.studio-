/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import {
  RefreshCw,
  AlertTriangle,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Type,
  Compass,
  Palette,
  Printer
} from 'lucide-react';
import { DatabaseStats, User, SystemConfig } from '../types/schema.ts';
import {
  COLLEGE_LOGO_SRC,
  PAO_RAYONG_LOGO_SRC,
  SUPABASE_COLLEGE_LOGO_URL,
  SUPABASE_PAO_LOGO_URL,
  handleCollegeLogoError,
  handlePaoLogoError
} from '../constants/brandingAssets.ts';
import { AvatarImage } from './AvatarImage.tsx';
import { SmartNotificationBell } from './notifications/SmartNotificationBell.tsx';
import { InteractiveRoleTourModal } from './guide/InteractiveRoleTourModal.tsx';
import { ThemeSettingsModal } from './ThemeSettingsModal.tsx';
import { FloatingVoiceMic } from './VoiceInputAssistant.tsx';
import {
  UniversalReportExporter,
  OPEN_UNIVERSAL_EXPORTER_EVENT
} from './UniversalReportExporter.tsx';
import {
  LanguageSelector,
  NoTranslate,
  useAppLanguage,
  translateUiTerm
} from './LanguageSelector.tsx';

export type TabType = string;
export type FontScaleMode = 'normal' | 'large' | 'xlarge';

interface HeaderProps {
  stats: DatabaseStats | null;
  onSyncDb: () => void;
  activeTab: string;
  setActiveTab: (tab: string) => void;
  allowedTabs: string[];
  isSyncing: boolean;
  currentUser: (User & { role?: { name_th: string; tier_level: number }; department?: { name_th: string; code: string } | null }) | null;
  onLogout: () => void;
  systemConfig: SystemConfig | null;
  onToggleGlobalMaintenance: (enabled: boolean) => void;
  onNavigateToWorkflow?: () => void;
  isSidebarCollapsed?: boolean;
  onToggleSidebarCollapse?: () => void;
  onOpenMobileSidebar?: () => void;
  fontScale?: FontScaleMode;
  onCycleFontScale?: () => void;
  onShowToast?: (msg: string, type?: 'success' | 'error') => void;
}

export const Header: React.FC<HeaderProps> = ({
  onSyncDb,
  activeTab,
  setActiveTab,
  allowedTabs,
  isSyncing,
  currentUser,
  onLogout,
  systemConfig,
  onToggleGlobalMaintenance,
  isSidebarCollapsed = false,
  onToggleSidebarCollapse,
  onOpenMobileSidebar,
  fontScale = 'normal',
  onCycleFontScale,
  onShowToast
}) => {
  // Strictly place all React Hooks at the top of the component
  const appLanguage = useAppLanguage(currentUser?.id);
  const [isRoleTourOpen, setIsRoleTourOpen] = useState<boolean>(false);
  const [isThemeModalOpen, setIsThemeModalOpen] = useState<boolean>(false);
  const [isReportExporterOpen, setIsReportExporterOpen] = useState<boolean>(false);

  useEffect(() => {
    const handleOpenExporter = () => setIsReportExporterOpen(true);
    window.addEventListener(OPEN_UNIVERSAL_EXPORTER_EVENT, handleOpenExporter);
    return () => {
      window.removeEventListener(OPEN_UNIVERSAL_EXPORTER_EVENT, handleOpenExporter);
    };
  }, []);

  const getTierColor = (roleCode?: string) => {
    switch (roleCode) {
      case 'SUPER_ADMIN':
        return 'bg-rose-50 text-rose-700 border-rose-200';
      case 'DEPUTY_ADMIN':
        return 'bg-purple-50 text-purple-700 border-purple-200';
      case 'PAO_EDUCATION':
      case 'PAO_STRATEGY':
        return 'bg-amber-50 text-amber-800 border-amber-300';
      case 'DEPARTMENT_ADMIN':
        return 'bg-amber-50 text-amber-800 border-amber-200';
      case 'MODULE_LEAD':
        return 'bg-sky-50 text-sky-700 border-sky-200';
      case 'STAFF':
      case 'TEACHER':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      case 'STUDENT':
        return 'bg-sky-50 text-sky-700 border-sky-200';
      case 'PARENT':
        return 'bg-amber-50 text-amber-800 border-amber-200';
      default:
        return 'bg-slate-100 text-slate-700 border-slate-200';
    }
  };

  const isSuperAdmin = currentUser?.role_code === 'SUPER_ADMIN';

  const fontScaleLabel =
    fontScale === 'xlarge' ? 'ก++ (120%)' : fontScale === 'large' ? 'ก+ (110%)' : 'ก (100%)';

  return (
    <>
    <header className="sticky top-0 z-40 w-full max-w-full overflow-x-clip bg-white/95 backdrop-blur-md border-b border-slate-200 shadow-xs print:hidden">
      {/* Subtle Top Institutional Color Accent Line */}
      <div className="h-1 w-full bg-gradient-to-r from-amber-500 via-sky-600 to-emerald-500" />

      {/* Global Maintenance Mode Notice Banner */}
      {systemConfig?.maintenance_mode && (
        <div className="bg-amber-50 border-b border-amber-200 px-3 sm:px-4 py-1.5 text-center text-xs text-amber-900 flex flex-wrap items-center justify-center gap-1.5 sm:gap-2">
          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
          <span className="font-bold">โหมดปิดปรับปรุงระบบชั่วคราว (Maintenance Mode Active):</span>
          <span>{systemConfig.maintenance_message}</span>
          {isSuperAdmin && (
            <button
              type="button"
              onClick={() => onToggleGlobalMaintenance(false)}
              className="sm:ml-3 px-2.5 py-0.5 rounded-md bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold transition cursor-pointer"
            >
              ปิดโหมดปรับปรุง (เปิดระบบ)
            </button>
          )}
        </div>
      )}

      {/* Clean Single-Row Top Header: Mobile = Hamburger + College Logo | Bell + Compact Profile + Logout; Desktop = Full Title + Controls */}
      <div className="w-full max-w-full px-2.5 sm:px-5 py-2 sm:py-2.5 flex items-center justify-between gap-2">
        {/* Left Side: Sidebar Toggle + Logos + Institution Name (Desktop) */}
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          {/* Mobile Menu Trigger */}
          {onOpenMobileSidebar && (
            <button
              type="button"
              onClick={onOpenMobileSidebar}
              className="lg:hidden flex items-center justify-center w-9 h-9 rounded-xl border border-slate-200 bg-slate-50 hover:bg-emerald-50 text-slate-700 hover:text-emerald-700 transition shrink-0 cursor-pointer"
              title="เปิดแถบเมนูด้านซ้าย"
              aria-label="เปิดแถบเมนูด้านซ้าย"
            >
              <Menu className="w-5 h-5" />
            </button>
          )}

          {/* Desktop Sidebar Collapse/Expand Trigger */}
          {onToggleSidebarCollapse && (
            <button
              type="button"
              onClick={onToggleSidebarCollapse}
              className="hidden lg:flex items-center justify-center w-9 h-9 rounded-xl border border-slate-200 bg-slate-50 hover:bg-emerald-50 text-slate-700 hover:text-emerald-700 transition shrink-0 cursor-pointer"
              title={isSidebarCollapsed ? 'ขยายแถบเมนูด้านซ้าย' : 'ย่อแถบเมนูด้านซ้าย'}
            >
              {isSidebarCollapsed ? (
                <PanelLeftOpen className="w-4 h-4" />
              ) : (
                <PanelLeftClose className="w-4 h-4" />
              )}
            </button>
          )}

          {/* College Logo (Always Visible, Compact on Mobile) + Rayong PAO Logo (md+ Desktop) */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <img
              src={COLLEGE_LOGO_SRC}
              data-supabase-src={SUPABASE_COLLEGE_LOGO_URL}
              onError={handleCollegeLogoError}
              alt="ตราสัญลักษณ์ วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง"
              referrerPolicy="no-referrer"
              className="w-10 h-10 md:w-[58px] md:h-[58px] rounded-full overflow-hidden object-cover bg-white border-2 border-sky-300 shadow-xs shrink-0"
            />
            <img
              src={PAO_RAYONG_LOGO_SRC}
              data-supabase-src={SUPABASE_PAO_LOGO_URL}
              onError={handlePaoLogoError}
              alt="ตราสัญลักษณ์ องค์การบริหารส่วนจังหวัดระยอง"
              referrerPolicy="no-referrer"
              className="hidden md:block w-[54px] h-[54px] rounded-full overflow-hidden object-cover bg-white border-2 border-amber-300 shadow-xs shrink-0"
            />
          </div>

          {/* Unobstructed College Name (hidden md:block on Mobile to prevent overlap) */}
          <NoTranslate as="div" className="hidden md:block min-w-0">
            <h1 className="text-[clamp(0.95rem,1.8vw,1.35rem)] font-extrabold text-slate-900 tracking-tight leading-snug truncate">
              วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง
            </h1>
            <p className="text-[11px] text-amber-800 font-bold tracking-wide truncate">
              สังกัด องค์การบริหารส่วนจังหวัดระยอง
            </p>
          </NoTranslate>
        </div>

        {/* Right Side: Interactive Tour + Smart Notification Bell + Compact Profile Avatar + (Desktop Sync/Font) + Logout */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Interactive Tour Button (Step-by-step Role Guide) */}
          <button
            type="button"
            onClick={() => setIsRoleTourOpen(true)}
            className="flex items-center justify-center gap-1.5 w-9 h-9 sm:w-auto sm:h-auto sm:px-2.5 sm:py-2 text-xs font-bold rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 shadow-2xs transition whitespace-nowrap cursor-pointer shrink-0"
            title="คู่มือแนะนำการใช้งาน (Interactive Tour)"
            aria-label="คู่มือแนะนำการใช้งาน (Interactive Tour)"
          >
            <Compass className="w-4 h-4 text-amber-600 shrink-0" />
            <span className="hidden sm:inline xl:hidden">
              {(() => {
                const tr = translateUiTerm('คู่มือแนะนำการใช้งาน', appLanguage);
                return tr.isDictionaryHit ? <NoTranslate>{tr.text}</NoTranslate> : tr.text;
              })()}
            </span>
            <span className="hidden xl:inline">
              {(() => {
                const tr = translateUiTerm('คู่มือแนะนำการใช้งาน', appLanguage);
                return tr.isDictionaryHit ? <NoTranslate>{tr.text}</NoTranslate> : 'คู่มือแนะนำการใช้งาน (Interactive Tour)';
              })()}
            </span>
          </button>

          {/* Smart Notification Center Bell Popover */}
          {currentUser && (
            <SmartNotificationBell
              currentUserRole={currentUser.role_code}
              onOpenFullCenter={() => setActiveTab('smart_notifications')}
              onNavigateToTab={(tabId) => {
                if (allowedTabs.includes(tabId)) {
                  setActiveTab(tabId);
                } else {
                  setActiveTab('smart_notifications');
                }
              }}
              onShowToast={onShowToast}
            />
          )}

          {/* Multi-Language Switcher (14 Languages + Proper-Noun Shield) */}
          <LanguageSelector userId={currentUser?.id} onShowToast={onShowToast} />

          {/* Personal Theme & Custom Wallpaper Settings Button */}
          <button
            type="button"
            onClick={() => setIsThemeModalOpen(true)}
            className="flex items-center justify-center gap-1.5 w-9 h-9 2xl:w-auto 2xl:h-auto 2xl:px-2.5 2xl:py-2 text-xs font-bold rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-200 shadow-2xs transition whitespace-nowrap cursor-pointer shrink-0"
            title="ตั้งค่าธีม (Theme)"
            aria-label="ตั้งค่าธีม (Theme)"
          >
            <Palette className="w-4 h-4 text-sky-600 shrink-0" />
            <span className="hidden 2xl:inline">
              {(() => {
                const tr = translateUiTerm('ตั้งค่าธีม', appLanguage);
                return tr.isDictionaryHit ? <NoTranslate>{tr.text}</NoTranslate> : tr.text;
              })()}
            </span>
          </button>

          {/* Universal Official Report Preview & Multi-Format Export Button */}
          <button
            type="button"
            onClick={() => setIsReportExporterOpen(true)}
            className="flex items-center justify-center gap-1.5 w-9 h-9 xl:w-auto xl:h-auto xl:px-2.5 xl:py-2 text-xs font-bold rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 shadow-2xs transition whitespace-nowrap cursor-pointer shrink-0"
            title="พรีวิวและส่งออกเอกสาร (Report & Export)"
            aria-label="พรีวิวและส่งออกเอกสาร (Report & Export)"
          >
            <Printer className="w-4 h-4 text-emerald-700 shrink-0" />
            <span className="hidden xl:inline 2xl:hidden">
              {(() => {
                const tr = translateUiTerm('ส่งออกเอกสาร', appLanguage);
                return tr.isDictionaryHit ? <NoTranslate>{tr.text}</NoTranslate> : tr.text;
              })()}
            </span>
            <span className="hidden 2xl:inline">
              {(() => {
                const tr = translateUiTerm('พรีวิวและส่งออกเอกสาร (Report & Export)', appLanguage);
                return tr.isDictionaryHit ? <NoTranslate>{tr.text}</NoTranslate> : tr.text;
              })()}
            </span>
          </button>

          {/* 1. Logged-in User Info (Compact Avatar on Mobile, Full Name & Position hidden md:block) */}
          {currentUser && (
            <button
              type="button"
              onClick={() => setActiveTab('profile')}
              className="flex items-center gap-2 md:gap-2.5 bg-slate-50 hover:bg-sky-50/70 p-1 md:px-3 md:py-1.5 rounded-xl border border-slate-200 hover:border-sky-300 transition text-left shadow-2xs cursor-pointer shrink-0"
              title="คลิกเพื่อดูและแก้ไขโปรไฟล์ส่วนตัว"
            >
              <div className="w-8 h-8 rounded-lg overflow-hidden bg-gradient-to-br from-emerald-600 to-teal-700 border border-emerald-200 shadow-2xs shrink-0 flex items-center justify-center">
                <AvatarImage
                  src={currentUser.avatar_url}
                  alt={currentUser.full_name}
                  initials={currentUser.full_name.slice(0, 2)}
                  imgClassName="w-full h-full object-cover bg-white"
                  fallbackClassName="w-full h-full flex items-center justify-center text-xs font-bold text-white"
                />
              </div>
              <NoTranslate as="div" className="hidden md:block">
                <div className="text-xs font-bold text-slate-900 leading-tight whitespace-nowrap">
                  {currentUser.full_name}
                </div>
                <div className="flex items-center gap-1 text-[11px] mt-0.5">
                  <span className={`px-1.5 rounded border font-semibold whitespace-nowrap ${getTierColor(currentUser.role_code)}`}>
                    {currentUser.position_title || currentUser.role?.name_th || currentUser.role_code}
                  </span>
                </div>
              </NoTranslate>
            </button>
          )}

          {/* 2. Sync DB Button (Desktop md+ only to keep Mobile Header strictly clean) */}
          <button
            type="button"
            onClick={onSyncDb}
            disabled={isSyncing}
            className="hidden md:flex items-center gap-1.5 px-3 py-2 text-xs font-bold rounded-xl bg-sky-600 hover:bg-sky-700 text-white shadow-2xs transition disabled:opacity-50 whitespace-nowrap cursor-pointer"
            title="ซิงค์ข้อมูลล่าสุดจากฐานข้อมูล"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
            <span className="hidden lg:inline">
              {(() => {
                const tr = translateUiTerm('ซิงค์ข้อมูล', appLanguage);
                return tr.isDictionaryHit ? <NoTranslate>{tr.text}</NoTranslate> : tr.text;
              })()}
            </span>
          </button>

          {/* 3. Font Size Adjuster Button (Desktop md+ only) */}
          {onCycleFontScale && (
            <button
              type="button"
              onClick={onCycleFontScale}
              className="hidden md:flex items-center gap-1.5 px-3 py-2 text-xs font-bold rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 transition whitespace-nowrap cursor-pointer"
              title="ปรับขนาดตัวอักษรของระบบ (ปกติ / ใหญ่ / ใหญ่มาก)"
            >
              <Type className="w-3.5 h-3.5 text-emerald-700" />
              <span className="hidden lg:inline">{fontScaleLabel}</span>
            </button>
          )}

          {/* 4. Logout Button (Compact Icon on Mobile, Label on md+) */}
          <button
            type="button"
            onClick={onLogout}
            className="flex items-center justify-center gap-1.5 w-9 h-9 md:w-auto md:h-auto md:px-3 md:py-2 text-xs font-bold rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 transition whitespace-nowrap cursor-pointer shrink-0"
            title="ออกจากระบบ (Log out)"
            aria-label="ออกจากระบบ"
          >
            <LogOut className="w-4 h-4 md:w-3.5 md:h-3.5" />
            <span className="hidden md:inline">
              {(() => {
                const tr = translateUiTerm('ออกจากระบบ', appLanguage);
                return tr.isDictionaryHit ? <NoTranslate>{tr.text}</NoTranslate> : tr.text;
              })()}
            </span>
          </button>
        </div>
      </div>
    </header>

    <InteractiveRoleTourModal
      isOpen={isRoleTourOpen}
      onClose={() => setIsRoleTourOpen(false)}
      currentUserRoleCode={currentUser?.role_code}
      currentUserName={currentUser?.full_name}
      allowedTabs={allowedTabs}
      onNavigateToTab={(tabId) => setActiveTab(tabId)}
    />

    <ThemeSettingsModal
      isOpen={isThemeModalOpen}
      onClose={() => setIsThemeModalOpen(false)}
      userId={currentUser?.id}
      userName={currentUser?.full_name}
      onShowToast={onShowToast}
    />

    <FloatingVoiceMic onShowToast={onShowToast} />

    <UniversalReportExporter
      isOpen={isReportExporterOpen}
      onClose={() => setIsReportExporterOpen(false)}
      activeTab={activeTab}
      currentUser={currentUser}
      onShowToast={onShowToast}
    />
    </>
  );
};
