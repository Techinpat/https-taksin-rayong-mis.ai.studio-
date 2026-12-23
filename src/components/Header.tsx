/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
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
  Printer,
  Wrench,
  ChevronDown,
  Send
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
import {
  SmartNotificationBell,
  SMART_NOTIFICATIONS_UPDATED_EVENT
} from './notifications/SmartNotificationBell.tsx';
import { InteractiveRoleTourModal } from './guide/InteractiveRoleTourModal.tsx';
import { ThemeSettingsModal } from './ThemeSettingsModal.tsx';
import {
  TelegramBotHubModal,
  OPEN_TELEGRAM_BOT_HUB_EVENT,
  type OpenTelegramHubDetail
} from './TelegramBotHubModal.tsx';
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
  const [isTelegramHubOpen, setIsTelegramHubOpen] = useState<boolean>(false);
  const [telegramHubOptions, setTelegramHubOptions] = useState<OpenTelegramHubDetail>({
    initialDepartmentId: 'ALL',
    showQuickSendReport: false
  });
  const [isToolsMenuOpen, setIsToolsMenuOpen] = useState<boolean>(false);
  const toolsMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleOpenExporter = () => setIsReportExporterOpen(true);
    const handleOpenTelegramHub = (event: Event) => {
      const custom = event as CustomEvent<OpenTelegramHubDetail | null>;
      setTelegramHubOptions({
        initialDepartmentId: custom.detail?.initialDepartmentId || 'ALL',
        showQuickSendReport: Boolean(custom.detail?.showQuickSendReport)
      });
      setIsTelegramHubOpen(true);
    };
    window.addEventListener(OPEN_UNIVERSAL_EXPORTER_EVENT, handleOpenExporter);
    window.addEventListener(OPEN_TELEGRAM_BOT_HUB_EVENT, handleOpenTelegramHub);
    return () => {
      window.removeEventListener(OPEN_UNIVERSAL_EXPORTER_EVENT, handleOpenExporter);
      window.removeEventListener(OPEN_TELEGRAM_BOT_HUB_EVENT, handleOpenTelegramHub);
    };
  }, []);

  useEffect(() => {
    if (!isToolsMenuOpen) return;
    const handleOutsideClick = (event: MouseEvent) => {
      if (toolsMenuRef.current && !toolsMenuRef.current.contains(event.target as Node)) {
        setIsToolsMenuOpen(false);
      }
    };
    const handleEscapeKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsToolsMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleEscapeKey);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleEscapeKey);
    };
  }, [isToolsMenuOpen]);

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

      {/* Clean Single-Row Top Header: Mobile = Hamburger + College Logo | Bell + Language + Tools + Profile + Logout */}
      <div className="w-full max-w-full px-2.5 sm:px-5 py-2 sm:py-2.5 flex items-center justify-between gap-2 sm:gap-3">
        {/* Left Side: Sidebar Toggle + Logos + Unobstructed Institution Name */}
        <div className="flex items-center gap-2 sm:gap-3 flex-1 min-w-0">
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
          <NoTranslate as="div" className="hidden md:block flex-1 min-w-0 pr-2">
            <h1 className="text-[clamp(0.95rem,1.55vw,1.3rem)] font-extrabold text-slate-900 tracking-tight leading-snug truncate">
              วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง
            </h1>
            <p className="text-[11px] text-amber-800 font-bold tracking-wide truncate">
              สังกัด องค์การบริหารส่วนจังหวัดระยอง
            </p>
          </NoTranslate>
        </div>

        {/* Right Side: Smart Notification Bell + Language Switcher + Consolidated Tools Dropdown + Profile + Logout */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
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

          {/* Consolidated System Tools Dropdown (Tour / Theme / Export / Sync DB / Font Scale) */}
          <div ref={toolsMenuRef} className="relative shrink-0">
            <button
              type="button"
              onClick={() => setIsToolsMenuOpen((prev) => !prev)}
              aria-expanded={isToolsMenuOpen}
              aria-haspopup="menu"
              title="เครื่องมือระบบ (Tools)"
              aria-label="เครื่องมือระบบ (Tools)"
              className={`flex items-center justify-center gap-1.5 h-9 px-2.5 sm:px-3 text-xs font-bold rounded-xl border shadow-2xs transition whitespace-nowrap cursor-pointer ${
                isToolsMenuOpen
                  ? 'bg-[#0F2C59] text-white border-[#0F2C59]'
                  : 'bg-slate-50 hover:bg-slate-100 text-slate-800 border-slate-200'
              }`}
            >
              <Wrench className={`w-4 h-4 shrink-0 ${isToolsMenuOpen ? 'text-amber-300' : 'text-sky-700'}`} />
              <span className="hidden sm:inline">เครื่องมือระบบ (Tools)</span>
              <ChevronDown
                className={`w-3.5 h-3.5 shrink-0 transition-transform ${
                  isToolsMenuOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {isToolsMenuOpen && (
              <div
                role="menu"
                aria-label="เมนูเครื่องมือระบบ"
                className="absolute right-0 mt-2 w-72 sm:w-80 bg-white rounded-2xl border border-slate-200 shadow-2xl p-2 z-50 space-y-1"
              >
                <div className="px-3 py-1.5 border-b border-slate-100 mb-1 flex items-center justify-between">
                  <span className="text-[11px] font-extrabold text-slate-500 uppercase tracking-wide">
                    เครื่องมือระบบ (System Tools)
                  </span>
                  <span className="text-[10px] font-bold text-slate-400">6 รายการ</span>
                </div>

                {/* 1. Interactive Tour */}
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setIsToolsMenuOpen(false);
                    setIsRoleTourOpen(true);
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left text-xs font-bold text-slate-800 hover:bg-amber-50 hover:text-amber-900 transition cursor-pointer"
                >
                  <span className="w-8 h-8 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                    <Compass className="w-4 h-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate">
                      {(() => {
                        const tr = translateUiTerm('คู่มือแนะนำการใช้งาน', appLanguage);
                        return tr.isDictionaryHit ? <NoTranslate>{tr.text}</NoTranslate> : 'คู่มือแนะนำการใช้งาน (Interactive Tour)';
                      })()}
                    </div>
                    <div className="text-[11px] font-normal text-slate-500 truncate">
                      แนะนำการใช้งานทีละขั้นตอนตามบทบาท
                    </div>
                  </div>
                </button>

                {/* 2. Theme Settings */}
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setIsToolsMenuOpen(false);
                    setIsThemeModalOpen(true);
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left text-xs font-bold text-slate-800 hover:bg-sky-50 hover:text-sky-900 transition cursor-pointer"
                >
                  <span className="w-8 h-8 rounded-lg bg-sky-100 text-sky-700 flex items-center justify-center shrink-0">
                    <Palette className="w-4 h-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate">
                      {(() => {
                        const tr = translateUiTerm('ตั้งค่าธีม', appLanguage);
                        return tr.isDictionaryHit ? <NoTranslate>{tr.text}</NoTranslate> : 'ตั้งค่าธีม (Theme Settings)';
                      })()}
                    </div>
                    <div className="text-[11px] font-normal text-slate-500 truncate">
                      ปรับสีธีมและภาพพื้นหลังส่วนตัว
                    </div>
                  </div>
                </button>

                {/* 3. Report & Export */}
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setIsToolsMenuOpen(false);
                    setIsReportExporterOpen(true);
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left text-xs font-bold text-slate-800 hover:bg-emerald-50 hover:text-emerald-900 transition cursor-pointer"
                >
                  <span className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                    <Printer className="w-4 h-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate">
                      {(() => {
                        const tr = translateUiTerm('พรีวิวและส่งออกเอกสาร (Report & Export)', appLanguage);
                        return tr.isDictionaryHit ? <NoTranslate>{tr.text}</NoTranslate> : tr.text;
                      })()}
                    </div>
                    <div className="text-[11px] font-normal text-slate-500 truncate">
                      พิมพ์และส่งออกเอกสารมาตรฐานราชการ
                    </div>
                  </div>
                </button>

                {/* 4. Telegram Bot Hub */}
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setIsToolsMenuOpen(false);
                    setTelegramHubOptions({
                      initialDepartmentId: currentUser?.department_id || 'ALL',
                      showQuickSendReport: true
                    });
                    setIsTelegramHubOpen(true);
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left text-xs font-bold text-slate-800 hover:bg-sky-50 hover:text-[#0F2C59] transition cursor-pointer"
                >
                  <span className="w-8 h-8 rounded-lg bg-sky-100 text-sky-700 flex items-center justify-center shrink-0">
                    <Send className="w-4 h-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate">
                      เชื่อมต่อแจ้งเตือน Telegram (Telegram Bot Hub)
                    </div>
                    <div className="text-[11px] font-normal text-slate-500 truncate">
                      ตั้งค่า Bot Token, Chat ID กลุ่มงาน และ Test Connection
                    </div>
                  </div>
                </button>

                {/* 4. Sync DB */}
                <button
                  type="button"
                  role="menuitem"
                  disabled={isSyncing}
                  onClick={() => {
                    setIsToolsMenuOpen(false);
                    onSyncDb();
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left text-xs font-bold text-slate-800 hover:bg-sky-50 hover:text-sky-900 transition disabled:opacity-50 cursor-pointer"
                >
                  <span className="w-8 h-8 rounded-lg bg-sky-600 text-white flex items-center justify-center shrink-0">
                    <RefreshCw className={`w-4 h-4 ${isSyncing ? 'animate-spin' : ''}`} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate">
                      {(() => {
                        const tr = translateUiTerm('ซิงค์ข้อมูล', appLanguage);
                        return tr.isDictionaryHit ? <NoTranslate>{tr.text}</NoTranslate> : 'ซิงค์ข้อมูล (Sync DB)';
                      })()}
                    </div>
                    <div className="text-[11px] font-normal text-slate-500 truncate">
                      {isSyncing ? 'กำลังซิงค์ข้อมูลล่าสุด...' : 'ดึงข้อมูลล่าสุดจากฐานข้อมูล'}
                    </div>
                  </div>
                </button>

                {/* 5. Font Size Scale */}
                {onCycleFontScale && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      onCycleFontScale();
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left text-xs font-bold text-slate-800 hover:bg-slate-100 transition cursor-pointer"
                  >
                    <span className="w-8 h-8 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center shrink-0">
                      <Type className="w-4 h-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="truncate">ปรับขนาดตัวอักษร</div>
                      <div className="text-[11px] font-normal text-slate-500 truncate">
                        คลิกเพื่อสลับ ปกติ / ใหญ่ / ใหญ่มาก
                      </div>
                    </div>
                    <span className="px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200 text-[11px] font-extrabold text-emerald-800 shrink-0">
                      {fontScaleLabel}
                    </span>
                  </button>
                )}
              </div>
            )}
          </div>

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
                  alt={currentUser.full_name || currentUser.username || 'ผู้ใช้งาน'}
                  initials={(currentUser.full_name || currentUser.username || 'U').slice(0, 2)}
                  imgClassName="w-full h-full object-cover bg-white"
                  fallbackClassName="w-full h-full flex items-center justify-center text-xs font-bold text-white"
                />
              </div>
              <NoTranslate as="div" className="hidden md:block">
                <div className="text-xs font-bold text-slate-900 leading-tight whitespace-nowrap">
                  {currentUser.full_name || currentUser.username || 'ผู้ใช้งาน'}
                </div>
                <div className="flex items-center gap-1 text-[11px] mt-0.5">
                  <span className={`px-1.5 rounded border font-semibold whitespace-nowrap ${getTierColor(currentUser.role_code)}`}>
                    {currentUser.position_title || currentUser.role?.name_th || currentUser.role_code}
                  </span>
                </div>
              </NoTranslate>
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

    <UniversalReportExporter
      isOpen={isReportExporterOpen}
      onClose={() => setIsReportExporterOpen(false)}
      activeTab={activeTab}
      currentUser={currentUser}
      onShowToast={onShowToast}
    />

    <TelegramBotHubModal
      isOpen={isTelegramHubOpen}
      onClose={() => setIsTelegramHubOpen(false)}
      currentUser={currentUser}
      initialDepartmentId={telegramHubOptions.initialDepartmentId}
      showQuickSendReport={telegramHubOptions.showQuickSendReport}
      onShowToast={onShowToast}
      onConfigSaved={() => {
        window.dispatchEvent(new CustomEvent(SMART_NOTIFICATIONS_UPDATED_EVENT));
      }}
    />
    </>
  );
};
