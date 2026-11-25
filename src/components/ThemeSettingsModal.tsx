import React, { useState, useEffect, useCallback, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Palette,
  Sun,
  Moon,
  Droplets,
  Leaf,
  Coffee,
  ImagePlus,
  RotateCcw,
  Check,
  Sparkles,
  Trash2,
  Eye,
} from 'lucide-react';
import { AUTH_TOKEN_STORAGE_KEY } from '../main.tsx';
import type {
  StandardThemeId,
  PersonalThemePreference,
} from '../routes/userThemeRoutes.ts';

export interface ThemeSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  userId?: string | null;
  userName?: string;
  onShowToast?: (message: string, type?: 'success' | 'error') => void;
}

interface ThemeOptionSpec {
  id: StandardThemeId;
  name: string;
  subtitle: string;
  canvasColor: string;
  cardColor: string;
  accentColor: string;
  textColor: string;
  icon: React.ComponentType<{ className?: string }>;
}

const STANDARD_THEMES: ThemeOptionSpec[] = [
  {
    id: 'classic-light',
    name: 'สว่างมาตรฐาน (Classic Light)',
    subtitle: 'พื้นหลังขาว/เทาอ่อน สบายตาแบบทางการ',
    canvasColor: '#f4f8fc',
    cardColor: '#ffffff',
    accentColor: '#0284c7',
    textColor: '#0f172a',
    icon: Sun,
  },
  {
    id: 'modern-dark',
    name: 'โหมดกลางคืน (Modern Dark)',
    subtitle: 'พื้นหลังสีเข้มถนอมสายตา ลดแสงจ้า',
    canvasColor: '#0b1120',
    cardColor: '#131c31',
    accentColor: '#38bdf8',
    textColor: '#f1f5f9',
    icon: Moon,
  },
  {
    id: 'official-blue',
    name: 'ฟ้าครามทางการ (Official Blue)',
    subtitle: 'โทนน้ำเงิน-ฟ้า เรียบหรูระดับบริหาร',
    canvasColor: '#e6effa',
    cardColor: '#f6faff',
    accentColor: '#1d4ed8',
    textColor: '#0f172a',
    icon: Droplets,
  },
  {
    id: 'nature-green',
    name: 'เขียวธรรมชาติ (Nature Green)',
    subtitle: 'โทนเขียวอ่อนพาสเทล ผ่อนคลายสายตา',
    canvasColor: '#e8f5ed',
    cardColor: '#f7fcf9',
    accentColor: '#059669',
    textColor: '#064e3b',
    icon: Leaf,
  },
  {
    id: 'warm-cream',
    name: 'อบอุ่นละมุนตา (Warm Cream)',
    subtitle: 'โทนครีม-น้ำตาลอ่อน อ่านต่อเนื่องสบาย',
    canvasColor: '#f7efe3',
    cardColor: '#fffdf8',
    accentColor: '#b45309',
    textColor: '#292018',
    icon: Coffee,
  },
];

const DEFAULT_PREF: PersonalThemePreference = {
  theme_id: 'classic-light',
  custom_wallpaper_data_url: null,
  readability_overlay_enabled: true,
  readability_overlay_opacity: 88,
  wallpaper_surface_tone: 'light',
  updated_at: '',
};

const STORAGE_KEY_PREFIX = 'trct_personal_theme_v1_';
const STYLE_ELEMENT_ID = 'trct-personal-theme-style';

function getStorageKey(userId?: string | null): string {
  return `${STORAGE_KEY_PREFIX}${userId || 'guest'}`;
}

function getAuthHeaders(): Record<string, string> {
  const token =
    typeof window !== 'undefined' ? window.localStorage.getItem(AUTH_TOKEN_STORAGE_KEY) : null;
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

function buildThemeCss(pref: PersonalThemePreference): string {
  const hasWallpaper = Boolean(pref.custom_wallpaper_data_url);
  if (pref.theme_id === 'classic-light' && !hasWallpaper) {
    return '';
  }

  const isDarkSurface =
    pref.theme_id === 'modern-dark' ||
    (hasWallpaper && pref.wallpaper_surface_tone === 'dark');

  const overlayAlpha = pref.readability_overlay_enabled
    ? (Math.max(70, Math.min(96, pref.readability_overlay_opacity)) / 100).toFixed(2)
    : '0.68';
  const blurCss = pref.readability_overlay_enabled
    ? 'backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px);'
    : '';

  const safeWallpaperUrl = pref.custom_wallpaper_data_url
    ? pref.custom_wallpaper_data_url.replace(/["'()\\]/g, '')
    : '';

  const paletteMap: Record<
    StandardThemeId,
    {
      canvas: string;
      surface: string;
      subSurface: string;
      border: string;
      textPrimary: string;
      textSecondary: string;
      headerBg: string;
    }
  > = {
    'classic-light': {
      canvas: '#f4f8fc',
      surface: '#ffffff',
      subSurface: '#f8fafc',
      border: '#e2e8f0',
      textPrimary: '#0f172a',
      textSecondary: '#475569',
      headerBg: 'rgba(255, 255, 255, 0.94)',
    },
    'modern-dark': {
      canvas: '#0b1120',
      surface: '#131c31',
      subSurface: '#1a253d',
      border: '#334155',
      textPrimary: '#f1f5f9',
      textSecondary: '#cbd5e1',
      headerBg: 'rgba(15, 23, 42, 0.94)',
    },
    'official-blue': {
      canvas: '#e4eefb',
      surface: '#f5f9ff',
      subSurface: '#eaf2ff',
      border: '#bfdbfe',
      textPrimary: '#0f172a',
      textSecondary: '#334155',
      headerBg: 'rgba(245, 249, 255, 0.94)',
    },
    'nature-green': {
      canvas: '#e6f4eb',
      surface: '#f5fbf7',
      subSurface: '#ebf7ef',
      border: '#bbf7d0',
      textPrimary: '#064e3b',
      textSecondary: '#166534',
      headerBg: 'rgba(245, 251, 247, 0.94)',
    },
    'warm-cream': {
      canvas: '#f6ede0',
      surface: '#fffcf6',
      subSurface: '#faf2e5',
      border: '#e7d7bf',
      textPrimary: '#292018',
      textSecondary: '#5c4938',
      headerBg: 'rgba(255, 252, 246, 0.94)',
    },
  };

  const p = paletteMap[pref.theme_id] || paletteMap['classic-light'];

  const wallpaperRules = hasWallpaper
    ? `
      body {
        background-color: ${isDarkSurface ? '#0b1120' : '#f4f8fc'} !important;
        background-image: linear-gradient(
          ${isDarkSurface ? 'rgba(9, 14, 28, 0.42)' : 'rgba(255, 255, 255, 0.25)'},
          ${isDarkSurface ? 'rgba(9, 14, 28, 0.48)' : 'rgba(255, 255, 255, 0.30)'}
        ), url("${safeWallpaperUrl}") !important;
        background-size: cover !important;
        background-position: center center !important;
        background-attachment: fixed !important;
        background-repeat: no-repeat !important;
      }
      .min-h-screen.bg-\\[\\#f4f8fc\\],
      .bg-\\[\\#f4f8fc\\] {
        background-color: transparent !important;
      }
      header,
      aside,
      .bg-white,
      .bg-white\\/95,
      [role="dialog"] > div {
        background-color: ${
          isDarkSurface
            ? `rgba(15, 23, 42, ${overlayAlpha})`
            : `rgba(255, 255, 255, ${overlayAlpha})`
        } !important;
        ${blurCss}
      }
    `
    : `
      body,
      .min-h-screen.bg-\\[\\#f4f8fc\\],
      .bg-\\[\\#f4f8fc\\] {
        background-color: ${p.canvas} !important;
      }
      header,
      .bg-white\\/95 {
        background-color: ${p.headerBg} !important;
      }
      aside,
      .bg-white {
        background-color: ${p.surface} !important;
      }
    `;

  const darkContrastRules = isDarkSurface
    ? `
      html { color-scheme: dark; }
      body { color: ${p.textPrimary} !important; }
      .text-slate-900, .text-slate-800, .text-gray-900, .text-gray-800 {
        color: #f1f5f9 !important;
      }
      .text-slate-700, .text-slate-600, .text-gray-700, .text-gray-600 {
        color: #cbd5e1 !important;
      }
      .text-slate-500, .text-slate-400 {
        color: #94a3b8 !important;
      }
      .bg-slate-50, .bg-slate-50\\/70, .bg-slate-50\\/80, .bg-slate-50\\/60, .bg-slate-100, .bg-gray-50 {
        background-color: ${hasWallpaper ? `rgba(30, 41, 59, ${overlayAlpha})` : '#1a253d'} !important;
      }
      .border-slate-200, .border-slate-300, .border-slate-100, .divide-slate-200 > :not(:last-child) {
        border-color: #334155 !important;
      }
      input, select, textarea {
        background-color: #0f172a !important;
        color: #f8fafc !important;
        border-color: #475569 !important;
      }
      input::placeholder, textarea::placeholder {
        color: #64748b !important;
      }
      table thead tr {
        background-color: #1e293b !important;
      }
      table tbody tr:hover {
        background-color: rgba(51, 65, 85, 0.45) !important;
      }
    `
    : `
      html { color-scheme: light; }
      ${
        pref.theme_id !== 'classic-light' && !hasWallpaper
          ? `
        body { color: ${p.textPrimary}; }
        .bg-slate-50, .bg-slate-50\\/70, .bg-slate-50\\/80 {
          background-color: ${p.subSurface} !important;
        }
        .border-slate-200 {
          border-color: ${p.border} !important;
        }
      `
          : ''
      }
    `;

  return `
    @media screen {
      ${wallpaperRules}
      ${darkContrastRules}
    }
  `;
}

function applyPersonalThemeToDom(pref: PersonalThemePreference) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.setAttribute('data-personal-theme', pref.theme_id);
  if (pref.custom_wallpaper_data_url) {
    root.setAttribute('data-custom-wallpaper', 'true');
  } else {
    root.removeAttribute('data-custom-wallpaper');
  }

  let styleEl = document.getElementById(STYLE_ELEMENT_ID) as HTMLStyleElement | null;
  const css = buildThemeCss(pref);
  if (!css) {
    if (styleEl) {
      styleEl.textContent = '';
    }
    return;
  }
  if (!styleEl) {
    styleEl = document.createElement('style');
    styleEl.id = STYLE_ELEMENT_ID;
    document.head.appendChild(styleEl);
  }
  styleEl.textContent = css;
}

async function compressImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('ไม่สามารถอ่านไฟล์รูปภาพได้'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('ไฟล์รูปภาพไม่ถูกต้อง'));
      img.onload = () => {
        const maxDim = 1600;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('เบราว์เซอร์ไม่รองรับการประมวลผลรูปภาพ'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const output = canvas.toDataURL('image/webp', 0.82);
        resolve(output.startsWith('data:image/') ? output : canvas.toDataURL('image/jpeg', 0.82));
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

export const ThemeSettingsModal: React.FC<ThemeSettingsModalProps> = ({
  isOpen,
  onClose,
  userId,
  userName,
  onShowToast,
}) => {
  // Strictly place all React Hooks at the top of the component
  const [preference, setPreference] = useState<PersonalThemePreference>(DEFAULT_PREF);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [isSyncingRemote, setIsSyncingRemote] = useState<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Load saved theme for current User ID (LocalStorage first, then Supabase PostgreSQL)
  useEffect(() => {
    let cancelled = false;
    const key = getStorageKey(userId);

    try {
      const rawLocal = window.localStorage.getItem(key);
      if (rawLocal) {
        const parsed = JSON.parse(rawLocal) as PersonalThemePreference;
        setPreference({ ...DEFAULT_PREF, ...parsed });
        applyPersonalThemeToDom({ ...DEFAULT_PREF, ...parsed });
      } else {
        setPreference(DEFAULT_PREF);
        applyPersonalThemeToDom(DEFAULT_PREF);
      }
    } catch {
      setPreference(DEFAULT_PREF);
      applyPersonalThemeToDom(DEFAULT_PREF);
    }

    if (!userId) return;

    setIsSyncingRemote(true);
    fetch('/api/user-theme/me', { headers: getAuthHeaders() })
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (cancelled || !json?.success || !json?.preference) return;
        const remotePref: PersonalThemePreference = { ...DEFAULT_PREF, ...json.preference };
        setPreference(remotePref);
        applyPersonalThemeToDom(remotePref);
        try {
          window.localStorage.setItem(key, JSON.stringify(remotePref));
        } catch {
          // Ignore quota error in localStorage if remote payload is large
        }
      })
      .catch(() => {
        // Fallback silently to localStorage when offline
      })
      .finally(() => {
        if (!cancelled) setIsSyncingRemote(false);
      });

    return () => {
      cancelled = true;
    };
  }, [userId]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const persistPreference = useCallback(
    async (nextPref: PersonalThemePreference, toastMessage?: string) => {
      const stamped: PersonalThemePreference = {
        ...nextPref,
        updated_at: new Date().toISOString(),
      };
      setPreference(stamped);
      applyPersonalThemeToDom(stamped);

      try {
        window.localStorage.setItem(getStorageKey(userId), JSON.stringify(stamped));
      } catch {
        // Ignore quota exceeded on very old browsers
      }

      if (userId) {
        setIsSaving(true);
        try {
          const res = await fetch('/api/user-theme/me', {
            method: 'PUT',
            headers: getAuthHeaders(),
            body: JSON.stringify(stamped),
          });
          if (!res.ok) {
            const errJson = await res.json().catch(() => ({}));
            throw new Error(errJson.error || 'บันทึกไปยังฐานข้อมูลไม่สำเร็จ');
          }
          if (toastMessage) {
            onShowToast?.(toastMessage, 'success');
          }
        } catch (err) {
          onShowToast?.(
            err instanceof Error
              ? `${err.message} (บันทึกไว้ในเครื่องนี้แล้ว)`
              : 'บันทึกในเครื่องนี้แล้ว',
            'error'
          );
        } finally {
          setIsSaving(false);
        }
      } else if (toastMessage) {
        onShowToast?.(toastMessage, 'success');
      }
    },
    [userId, onShowToast]
  );

  const handleSelectTheme = useCallback(
    (themeId: StandardThemeId) => {
      const nextSurfaceTone = themeId === 'modern-dark' ? 'dark' : 'light';
      persistPreference(
        {
          ...preference,
          theme_id: themeId,
          wallpaper_surface_tone: nextSurfaceTone,
        },
        'เปลี่ยนธีมส่วนตัวเรียบร้อยแล้ว'
      );
    },
    [preference, persistPreference]
  );

  const handleWallpaperUpload = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (!file) return;

      const validTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
      if (!validTypes.includes(file.type.toLowerCase())) {
        onShowToast?.('กรุณาเลือกไฟล์รูปภาพนามสกุล .jpg, .png หรือ .webp เท่านั้น', 'error');
        return;
      }

      try {
        const compressedUrl = await compressImageToDataUrl(file);
        await persistPreference(
          {
            ...preference,
            custom_wallpaper_data_url: compressedUrl,
            readability_overlay_enabled: true,
          },
          'ตั้งค่าภาพพื้นหลังส่วนตัวพร้อมระบบปรับความอ่านง่ายเรียบร้อยแล้ว'
        );
      } catch (err) {
        onShowToast?.(
          err instanceof Error ? err.message : 'ไม่สามารถอัปโหลดภาพพื้นหลังได้',
          'error'
        );
      }
    },
    [preference, persistPreference, onShowToast]
  );

  const handleRemoveWallpaper = useCallback(() => {
    persistPreference(
      {
        ...preference,
        custom_wallpaper_data_url: null,
      },
      'ลบภาพพื้นหลังส่วนตัวแล้ว'
    );
  }, [preference, persistPreference]);

  const handleResetDefault = useCallback(() => {
    persistPreference(DEFAULT_PREF, 'รีเซ็ตธีมกลับเป็นค่าเริ่มต้น (Classic Light) แล้ว');
  }, [persistPreference]);

  if (!isOpen || typeof document === 'undefined') {
    return null;
  }

  return createPortal(
    <div
      className="fixed inset-0 z-[130] flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-3 sm:p-5 print:hidden"
      role="dialog"
      aria-modal="true"
      aria-labelledby="personal-theme-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[92vh] bg-white rounded-2xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-sky-50 border border-sky-200 text-sky-700 flex items-center justify-center shrink-0">
              <Palette className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2
                id="personal-theme-modal-title"
                className="text-base sm:text-lg font-extrabold text-slate-900 truncate"
              >
                ปรับแต่งธีมส่วนตัว &amp; ภาพพื้นหลัง (Personal Theme)
              </h2>
              <p className="text-xs text-slate-500 truncate">
                บัญชี: {userName || 'ผู้ใช้งาน'} ({userId || 'local'}) · จำค่าอัตโนมัติทั้งคอมพิวเตอร์และมือถือ
                {isSyncingRemote ? ' · กำลังซิงค์...' : isSaving ? ' · กำลังบันทึก...' : ''}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-xl hover:bg-slate-100 text-slate-500 flex items-center justify-center cursor-pointer shrink-0"
            aria-label="ปิดหน้าต่างตั้งค่าธีม"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          {/* 1. 5 Standard Themes */}
          <div>
            <div className="text-xs font-bold text-slate-500 mb-3">
              เลือกธีมมาตรฐาน (5 รูปแบบ)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {STANDARD_THEMES.map((theme) => {
                const IconComp = theme.icon;
                const isSelected = preference.theme_id === theme.id;
                return (
                  <button
                    key={theme.id}
                    type="button"
                    onClick={() => handleSelectTheme(theme.id)}
                    className={`rounded-xl border p-3.5 text-left transition cursor-pointer flex flex-col justify-between gap-3 ${
                      isSelected
                        ? 'border-sky-500 ring-2 ring-sky-500/25 bg-sky-50/40'
                        : 'border-slate-200 hover:border-slate-300 bg-white'
                    }`}
                  >
                    {/* Theme Mini Color Swatch Preview */}
                    <div
                      className="h-14 rounded-lg border border-black/10 p-2 flex items-center justify-between"
                      style={{ backgroundColor: theme.canvasColor }}
                    >
                      <div
                        className="h-full flex-1 rounded-md border border-black/10 px-2.5 flex items-center gap-2"
                        style={{ backgroundColor: theme.cardColor }}
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: theme.accentColor }}
                        />
                        <span
                          className="text-[11px] font-bold truncate"
                          style={{ color: theme.textColor }}
                        >
                          ตัวอย่างหน้าจอ
                        </span>
                      </div>
                      {isSelected && (
                        <span className="ml-2 w-6 h-6 rounded-full bg-sky-600 text-white flex items-center justify-center shrink-0">
                          <Check className="w-3.5 h-3.5" />
                        </span>
                      )}
                    </div>

                    <div>
                      <div className="flex items-center gap-1.5 text-sm font-extrabold text-slate-900">
                        <IconComp className="w-4 h-4 text-sky-600 shrink-0" />
                        <span className="truncate">{theme.name}</span>
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5 leading-snug">
                        {theme.subtitle}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Custom Image Wallpaper + Readability Overlay */}
          <div className="border-t border-slate-200 pt-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-amber-600" />
                  อัปโหลดรูปภาพสร้างธีมเอง (Custom Image Theme)
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  รองรับไฟล์ .jpg, .png, .webp เฉพาะบัญชีของคุณ พร้อม Readability Overlay เพื่อให้อ่านตัวอักษรชัดเจน
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                  onChange={handleWallpaperUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
                >
                  <ImagePlus className="w-4 h-4" />
                  อัปโหลดภาพพื้นหลัง
                </button>
                {preference.custom_wallpaper_data_url && (
                  <button
                    type="button"
                    onClick={handleRemoveWallpaper}
                    className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold cursor-pointer whitespace-nowrap"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    นำภาพออก
                  </button>
                )}
              </div>
            </div>

            {preference.custom_wallpaper_data_url ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center rounded-xl border border-slate-200 p-4 bg-slate-50">
                {/* Live Wallpaper + Readability Preview */}
                <div
                  className="h-40 rounded-xl overflow-hidden border border-slate-300 relative flex items-center justify-center p-4 bg-cover bg-center"
                  style={{
                    backgroundImage: `url(${preference.custom_wallpaper_data_url})`,
                  }}
                >
                  <div
                    className="w-full rounded-xl p-3 border shadow-sm"
                    style={{
                      backgroundColor:
                        preference.wallpaper_surface_tone === 'dark'
                          ? `rgba(15, 23, 42, ${
                              preference.readability_overlay_enabled
                                ? preference.readability_overlay_opacity / 100
                                : 0.68
                            })`
                          : `rgba(255, 255, 255, ${
                              preference.readability_overlay_enabled
                                ? preference.readability_overlay_opacity / 100
                                : 0.68
                            })`,
                      backdropFilter: preference.readability_overlay_enabled
                        ? 'blur(12px)'
                        : 'none',
                      borderColor:
                        preference.wallpaper_surface_tone === 'dark'
                          ? 'rgba(148, 163, 184, 0.35)'
                          : 'rgba(148, 163, 184, 0.45)',
                    }}
                  >
                    <div
                      className={`text-xs font-extrabold ${
                        preference.wallpaper_surface_tone === 'dark'
                          ? 'text-slate-100'
                          : 'text-slate-900'
                      }`}
                    >
                      ตัวอย่างความคมชัดบน Readability Overlay
                    </div>
                    <p
                      className={`text-[11px] mt-1 ${
                        preference.wallpaper_surface_tone === 'dark'
                          ? 'text-slate-300'
                          : 'text-slate-600'
                      }`}
                    >
                      ตัวอักษรในตารางและแบบฟอร์มยังคงอ่านง่าย ไม่กลืนไปกับภาพพื้นหลัง
                    </p>
                  </div>
                </div>

                {/* Readability Controls */}
                <div className="space-y-3 text-xs">
                  <label className="flex items-center justify-between gap-2 cursor-pointer">
                    <span className="font-bold text-slate-800 flex items-center gap-1.5">
                      <Eye className="w-4 h-4 text-sky-600" />
                      เปิดชั้น Readability Overlay (Backdrop Blur)
                    </span>
                    <input
                      type="checkbox"
                      checked={preference.readability_overlay_enabled}
                      onChange={(e) =>
                        persistPreference({
                          ...preference,
                          readability_overlay_enabled: e.target.checked,
                        })
                      }
                      className="w-4 h-4 accent-sky-600 cursor-pointer"
                    />
                  </label>

                  <div>
                    <div className="flex items-center justify-between font-bold text-slate-700 mb-1">
                      <span>ความทึบชั้นพื้นหลังตัวอักษร</span>
                      <span className="font-mono tabular-nums">
                        {preference.readability_overlay_opacity}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={70}
                      max={96}
                      value={preference.readability_overlay_opacity}
                      onChange={(e) =>
                        persistPreference({
                          ...preference,
                          readability_overlay_opacity: Number(e.target.value),
                        })
                      }
                      className="w-full accent-sky-600 cursor-pointer"
                    />
                  </div>

                  <div>
                    <div className="font-bold text-slate-700 mb-1.5">โทนกล่องข้อความบนภาพ</div>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          persistPreference({ ...preference, wallpaper_surface_tone: 'light' })
                        }
                        className={`px-3 py-1.5 rounded-lg border font-bold cursor-pointer ${
                          preference.wallpaper_surface_tone === 'light'
                            ? 'bg-white border-sky-500 text-sky-800'
                            : 'bg-slate-100 border-slate-200 text-slate-600'
                        }`}
                      >
                        โปร่งแสงสีสว่าง
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          persistPreference({ ...preference, wallpaper_surface_tone: 'dark' })
                        }
                        className={`px-3 py-1.5 rounded-lg border font-bold cursor-pointer ${
                          preference.wallpaper_surface_tone === 'dark'
                            ? 'bg-slate-900 border-sky-500 text-white'
                            : 'bg-slate-100 border-slate-200 text-slate-600'
                        }`}
                      >
                        โปร่งแสงสีเข้ม
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div
                onClick={() => fileInputRef.current?.click()}
                className="rounded-xl border border-dashed border-slate-300 hover:border-sky-400 bg-slate-50/70 p-6 text-center cursor-pointer transition"
              >
                <ImagePlus className="w-7 h-7 text-slate-400 mx-auto mb-2" />
                <div className="text-xs sm:text-sm font-bold text-slate-700">
                  คลิกเพื่อเลือกรูปภาพพื้นหลัง (.jpg, .png, .webp)
                </div>
                <div className="text-xs text-slate-500 mt-0.5">
                  ระบบจะปรับขนาดอัตโนมัติและเพิ่มชั้นโปร่งแสง Readability Overlay ครอบกล่องข้อความให้อ่านง่ายทันที
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            onClick={handleResetDefault}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-xs sm:text-sm font-bold cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            รีเซ็ตเป็นค่าเริ่มต้น
          </button>

          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs sm:text-sm font-extrabold cursor-pointer"
          >
            เสร็จสิ้น
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
