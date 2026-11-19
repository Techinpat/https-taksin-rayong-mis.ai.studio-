/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * โมดูล: คู่มือการใช้งานระบบ (Help Center)
 * รองรับทุกบทบาทผู้ใช้งาน (แอดมิน, ครู, เจ้าหน้าที่, นักเรียน, ผู้ปกครอง)
 * 1. คู่มือแยกตามกลุ่มผู้ใช้งาน (Role-Based Guide Tabs)
 * 2. คู่มือเจาะลึกทีละขั้นตอน (Interactive Step-by-Step Accordion) + ตัวอย่างข้อมูลจริง + อ่านออกเสียงภาษาไทย (Web Speech API th-TH)
 * 3. ส่วนแสดงวิดีโอสอนการใช้งาน (Video Tutorials) รองรับการฝัง YouTube / Google Drive โดยแอดมิน
 */

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import type { EnrichedAuthUser } from '../../App.tsx';
import {
  GUIDE_ROLE_TABS,
  ROLE_GUIDE_ITEMS,
  type GuideRoleTabId,
  type GuideAccordionItem
} from './helpCenterData.ts';
import {
  BookOpen,
  ChevronDown,
  ChevronUp,
  Volume2,
  Square,
  Search,
  Video,
  Plus,
  Edit3,
  Trash2,
  X,
  ExternalLink,
  CheckCircle2,
  Info,
  Link2
} from 'lucide-react';

interface HelpCenterViewProps {
  currentUser: EnrichedAuthUser;
  onShowToast: (msg: string, type?: 'success' | 'error') => void;
}

type HelpRoleGroup =
  | 'ADMIN_EXEC'
  | 'TEACHER_LEAD'
  | 'STAFF_5DEPTS'
  | 'STUDENT'
  | 'PARENT'
  | 'ALL';

interface HelpVideoTutorial {
  id: string;
  role_group: HelpRoleGroup;
  role_group_label: string;
  module_name: string;
  title: string;
  description: string;
  duration_label: string;
  source_type: 'YOUTUBE' | 'GOOGLE_DRIVE' | 'NONE';
  raw_url: string;
  embed_url: string;
  updated_by: string;
  updated_at: string;
}

function getDefaultRoleTabForUser(user: EnrichedAuthUser): GuideRoleTabId {
  if (user.role_code === 'STUDENT') return 'STUDENT';
  if (user.role_code === 'PARENT') return 'PARENT';
  if (['SUPER_ADMIN', 'DEPUTY_ADMIN'].includes(user.role_code)) return 'ADMIN_EXEC';
  if (['TEACHER', 'MODULE_LEAD'].includes(user.role_code)) return 'TEACHER_LEAD';
  if (user.role_code === 'DEPARTMENT_ADMIN' || user.role_code === 'STAFF') return 'STAFF_5DEPTS';
  return 'STUDENT';
}

function detectClientVideoEmbed(rawInput: string): {
  sourceType: 'YOUTUBE' | 'GOOGLE_DRIVE' | 'NONE';
  embedUrl: string;
} {
  const trimmed = rawInput.trim();
  if (!trimmed) return { sourceType: 'NONE', embedUrl: '' };

  const ytMatch = trimmed.match(
    /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{6,15})/i
  );
  if (ytMatch && ytMatch[1]) {
    return {
      sourceType: 'YOUTUBE',
      embedUrl: `https://www.youtube.com/embed/${ytMatch[1]}?rel=0`
    };
  }

  const driveFileMatch = trimmed.match(/drive\.google\.com\/file\/d\/([A-Za-z0-9_-]{10,})/i);
  if (driveFileMatch && driveFileMatch[1]) {
    return {
      sourceType: 'GOOGLE_DRIVE',
      embedUrl: `https://drive.google.com/file/d/${driveFileMatch[1]}/preview`
    };
  }

  const driveOpenMatch = trimmed.match(
    /drive\.google\.com\/(?:open|uc)\?[^#]*id=([A-Za-z0-9_-]{10,})/i
  );
  if (driveOpenMatch && driveOpenMatch[1]) {
    return {
      sourceType: 'GOOGLE_DRIVE',
      embedUrl: `https://drive.google.com/file/d/${driveOpenMatch[1]}/preview`
    };
  }

  return { sourceType: 'NONE', embedUrl: '' };
}

export const HelpCenterView: React.FC<HelpCenterViewProps> = ({
  currentUser,
  onShowToast
}) => {
  // All Hooks strictly at top level
  const [activeRoleTab, setActiveRoleTab] = useState<GuideRoleTabId>(() =>
    getDefaultRoleTabForUser(currentUser)
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [speakingGuideId, setSpeakingGuideId] = useState<string | null>(null);
  const [speechRate, setSpeechRate] = useState<number>(1.0);
  const [speechSupported, setSpeechSupported] = useState<boolean>(true);

  // Video tutorials state
  const [videos, setVideos] = useState<HelpVideoTutorial[]>([]);
  const [loadingVideos, setLoadingVideos] = useState(true);
  const [videoFilterScope, setVideoFilterScope] = useState<'ALL' | 'CURRENT_ROLE'>('ALL');

  // Admin Video Modal (Add / Edit)
  const [showVideoModal, setShowVideoModal] = useState(false);
  const [editingVideoId, setEditingVideoId] = useState<string | null>(null);
  const [videoRoleGroup, setVideoRoleGroup] = useState<HelpRoleGroup>('ALL');
  const [videoModuleName, setVideoModuleName] = useState('');
  const [videoTitle, setVideoTitle] = useState('');
  const [videoDescription, setVideoDescription] = useState('');
  const [videoDuration, setVideoDuration] = useState('05:00 นาที');
  const [videoRawUrl, setVideoRawUrl] = useState('');
  const [savingVideo, setSavingVideo] = useState(false);

  const isVideoAdmin = useMemo(() => {
    if (!currentUser || currentUser.login_mode === 'EXTERNAL_GUEST') return false;
    return ['SUPER_ADMIN', 'DEPUTY_ADMIN', 'DEPARTMENT_ADMIN'].includes(currentUser.role_code);
  }, [currentUser]);

  const fetchVideos = useCallback(async () => {
    setLoadingVideos(true);
    try {
      const res = await fetch('/api/help-center/videos');
      const json = await res.json();
      if (json.success && Array.isArray(json.data)) {
        setVideos(json.data);
      }
    } catch {
      onShowToast('ไม่สามารถโหลดรายการวิดีโอสอนการใช้งานได้', 'error');
    } finally {
      setLoadingVideos(false);
    }
  }, [onShowToast]);

  useEffect(() => {
    fetchVideos();
  }, [fetchVideos]);

  // Check Web Speech API support and stop narration cleanly on unmount
  useEffect(() => {
    const supported =
      typeof window !== 'undefined' &&
      'speechSynthesis' in window &&
      typeof window.SpeechSynthesisUtterance !== 'undefined';
    setSpeechSupported(supported);

    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  // Sync active role tab when admin switches Preview Switcher role
  useEffect(() => {
    setActiveRoleTab(getDefaultRoleTabForUser(currentUser));
  }, [currentUser.role_code]);

  const filteredGuides = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return ROLE_GUIDE_ITEMS.filter((item) => {
      if (!q && item.roleTab !== activeRoleTab) return false;
      if (q) {
        const inTitle = item.title.toLowerCase().includes(q);
        const inSummary = item.summary.toLowerCase().includes(q);
        const inModule = item.moduleTag.toLowerCase().includes(q);
        const inSteps = item.steps.some(
          (s) => s.heading.toLowerCase().includes(q) || s.detail.toLowerCase().includes(q)
        );
        return inTitle || inSummary || inModule || inSteps;
      }
      return true;
    });
  }, [activeRoleTab, searchQuery]);

  // Auto-open the first guide when switching role tab so content is immediately readable
  useEffect(() => {
    const firstForTab = ROLE_GUIDE_ITEMS.find((g) => g.roleTab === activeRoleTab);
    if (firstForTab) {
      setExpandedIds((prev) =>
        Object.keys(prev).some((k) => prev[k] && ROLE_GUIDE_ITEMS.find((g) => g.id === k)?.roleTab === activeRoleTab)
          ? prev
          : { ...prev, [firstForTab.id]: true }
      );
    }
  }, [activeRoleTab]);

  const visibleVideos = useMemo(() => {
    if (videoFilterScope === 'ALL') return videos;
    return videos.filter((v) => v.role_group === activeRoleTab || v.role_group === 'ALL');
  }, [videos, videoFilterScope, activeRoleTab]);

  const activeRoleMeta = useMemo(
    () => GUIDE_ROLE_TABS.find((t) => t.id === activeRoleTab) || GUIDE_ROLE_TABS[0],
    [activeRoleTab]
  );

  const previewUrlDetection = useMemo(() => detectClientVideoEmbed(videoRawUrl), [videoRawUrl]);

  // Handlers
  const stopSpeaking = useCallback(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setSpeakingGuideId(null);
  }, []);

  const handleToggleSpeech = useCallback(
    (guide: GuideAccordionItem) => {
      if (!speechSupported || typeof window === 'undefined' || !('speechSynthesis' in window)) {
        onShowToast('เบราว์เซอร์นี้ไม่รองรับการอ่านออกเสียงภาษาไทย (Web Speech API)', 'error');
        return;
      }

      if (speakingGuideId === guide.id) {
        stopSpeaking();
        return;
      }

      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(guide.speechScript);
      utterance.lang = 'th-TH';
      utterance.rate = speechRate;
      utterance.pitch = 1.0;

      const voices = window.speechSynthesis.getVoices();
      const thaiVoice =
        voices.find((v) => v.lang.toLowerCase() === 'th-th') ||
        voices.find((v) => v.lang.toLowerCase().startsWith('th'));
      if (thaiVoice) {
        utterance.voice = thaiVoice;
      }

      utterance.onstart = () => setSpeakingGuideId(guide.id);
      utterance.onend = () => setSpeakingGuideId(null);
      utterance.onerror = () => {
        setSpeakingGuideId(null);
      };

      setSpeakingGuideId(guide.id);
      window.speechSynthesis.speak(utterance);
    },
    [speechSupported, speakingGuideId, speechRate, stopSpeaking, onShowToast]
  );

  const handleToggleAccordion = (guideId: string) => {
    setExpandedIds((prev) => ({ ...prev, [guideId]: !prev[guideId] }));
  };

  const openCreateVideoModal = () => {
    setEditingVideoId(null);
    setVideoRoleGroup(activeRoleTab);
    setVideoModuleName('');
    setVideoTitle('');
    setVideoDescription('');
    setVideoDuration('05:00 นาที');
    setVideoRawUrl('');
    setShowVideoModal(true);
  };

  const openEditVideoModal = (vid: HelpVideoTutorial) => {
    setEditingVideoId(vid.id);
    setVideoRoleGroup(vid.role_group);
    setVideoModuleName(vid.module_name);
    setVideoTitle(vid.title);
    setVideoDescription(vid.description);
    setVideoDuration(vid.duration_label);
    setVideoRawUrl(vid.raw_url);
    setShowVideoModal(true);
  };

  const handleSaveVideoSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!videoTitle.trim()) {
      onShowToast('กรุณาระบุชื่อวิดีโอแนะนำการใช้งาน', 'error');
      return;
    }
    if (videoRawUrl.trim() && previewUrlDetection.sourceType === 'NONE') {
      onShowToast(
        'รูปแบบลิงก์ไม่ถูกต้อง กรุณาวางลิงก์จาก YouTube หรือ Google Drive ที่แชร์แบบสาธารณะ',
        'error'
      );
      return;
    }

    setSavingVideo(true);
    try {
      const endpoint = editingVideoId
        ? `/api/help-center/videos/${editingVideoId}`
        : '/api/help-center/videos';
      const method = editingVideoId ? 'PATCH' : 'POST';

      const res = await fetch(endpoint, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          role_group: videoRoleGroup,
          module_name: videoModuleName.trim() || 'ระบบงานวิทยาลัยฯ',
          title: videoTitle.trim(),
          description: videoDescription.trim(),
          duration_label: videoDuration.trim() || 'วิดีโอแนะนำการใช้งาน',
          raw_url: videoRawUrl.trim()
        })
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'บันทึกข้อมูลวิดีโอไม่สำเร็จ');
      }

      setShowVideoModal(false);
      onShowToast(
        editingVideoId
          ? 'อัปเดตลิงก์วิดีโอสอนการใช้งานเรียบร้อยแล้ว'
          : 'เพิ่มวิดีโอสอนการใช้งานใหม่เรียบร้อยแล้ว'
      );
      await fetchVideos();
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'เกิดข้อผิดพลาด', 'error');
    } finally {
      setSavingVideo(false);
    }
  };

  const handleDeleteVideo = async (vid: HelpVideoTutorial) => {
    try {
      const res = await fetch(`/api/help-center/videos/${vid.id}`, { method: 'DELETE' });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'ลบวิดีโอไม่สำเร็จ');
      }
      setVideos((prev) => prev.filter((item) => item.id !== vid.id));
      onShowToast('ลบวิดีโอสอนการใช้งานเรียบร้อยแล้ว');
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'เกิดข้อผิดพลาด', 'error');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Section */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="text-xs font-medium text-slate-500">
              ศูนย์ช่วยเหลือและคู่มือการใช้งานภาษาไทย · รองรับทุกบทบาทผู้ใช้งาน
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
              คู่มือการใช้งานระบบ (Help Center)
            </h1>
            <p className="text-sm text-slate-600 max-w-3xl">
              เรียนรู้การใช้งานทุกโมดูลของวิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยองแบบทีละขั้นตอน พร้อมกล่องตัวอย่างข้อมูลจริง ระบบอ่านออกเสียงบรรยายภาษาไทย และวิดีโอสาธิตการใช้งาน
            </p>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap shrink-0">
            {/* Thai Speech Rate Control */}
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-700">
              <Volume2 className="w-3.5 h-3.5 text-[#0F2C59]" />
              <span className="font-medium">ความเร็วเสียงบรรยาย:</span>
              {[0.9, 1.0, 1.15].map((rate) => (
                <button
                  key={rate}
                  type="button"
                  onClick={() => setSpeechRate(rate)}
                  className={`px-2 py-0.5 rounded font-mono text-xs cursor-pointer ${
                    speechRate === rate
                      ? 'bg-[#0F2C59] text-white font-semibold'
                      : 'text-slate-600 hover:bg-slate-200/70'
                  }`}
                >
                  {rate}x
                </button>
              ))}
            </div>

            {speakingGuideId && (
              <button
                type="button"
                onClick={stopSpeaking}
                className="px-3.5 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Square className="w-3.5 h-3.5 fill-white" />
                <span>หยุดเสียงบรรยาย</span>
              </button>
            )}
          </div>
        </div>

        {/* Role-Based Guide Tabs (5 Roles) + Live Search */}
        <div className="pt-4 border-t border-slate-100 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
            {GUIDE_ROLE_TABS.map((tab) => {
              const isActive = activeRoleTab === tab.id && !searchQuery.trim();
              const count = ROLE_GUIDE_ITEMS.filter((g) => g.roleTab === tab.id).length;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setActiveRoleTab(tab.id);
                    setSearchQuery('');
                  }}
                  className={`px-3.5 py-2 rounded-md text-xs font-semibold whitespace-nowrap transition-colors tabular-nums cursor-pointer ${
                    isActive
                      ? 'bg-white text-[#0F2C59] shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label} ({count})
                </button>
              );
            })}
          </div>

          <div className="relative w-full xl:w-80">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ค้นหาคู่มือ เช่น เช็คอินสอน, ห้องสมุด, ศธ.02..."
              className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-[#0F2C59]"
            />
          </div>
        </div>
      </div>

      {/* ===================================================================== */}
      {/* SECTION 2: Interactive Step-by-Step Accordion                         */}
      {/* ===================================================================== */}
      <section className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 px-1">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-slate-900">
              {searchQuery.trim()
                ? `ผลการค้นหาคู่มือ "${searchQuery.trim()}" (${filteredGuides.length} หัวข้อ)`
                : `คู่มือเจาะลึกทีละขั้นตอนสำหรับ${activeRoleMeta.label}`}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {searchQuery.trim()
                ? 'แสดงหัวข้อคู่มือที่ตรงกับคำค้นหาจากทุกกลุ่มผู้ใช้งาน'
                : activeRoleMeta.audienceDesc}
            </p>
          </div>
          <div className="text-xs text-slate-500 tabular-nums">
            คลิกที่หัวข้อเพื่อเปิดดูขั้นตอนและตัวอย่างข้อมูลจริง
          </div>
        </div>

        {filteredGuides.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-2">
            <p className="text-sm font-semibold text-slate-700">
              ไม่พบหัวข้อคู่มือที่ตรงกับคำค้นหา "{searchQuery}"
            </p>
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="px-4 py-2 rounded-lg bg-[#0F2C59] text-white text-xs font-semibold cursor-pointer"
            >
              ล้างคำค้นหาและดูคู่มือทั้งหมด
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredGuides.map((guide) => {
              const isOpen = Boolean(expandedIds[guide.id]);
              const isSpeaking = speakingGuideId === guide.id;
              return (
                <div
                  key={guide.id}
                  className="bg-white border border-slate-200 rounded-2xl overflow-hidden transition-colors"
                >
                  {/* Accordion Header */}
                  <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => handleToggleAccordion(guide.id)}
                      className="flex-1 text-left space-y-1 cursor-pointer"
                    >
                      <div className="text-xs text-slate-500 tabular-nums">
                        <span className="font-semibold text-[#0F2C59]">{guide.moduleTag}</span>
                        <span className="mx-1.5">·</span>
                        <span>{guide.steps.length} ขั้นตอน</span>
                        <span className="mx-1.5">·</span>
                        <span>เวลาอ่านโดยประมาณ {guide.estimatedMinutes}</span>
                      </div>
                      <h3 className="text-sm sm:text-base font-bold text-slate-900 leading-snug">
                        {guide.title}
                      </h3>
                      <p className="text-xs text-slate-600 leading-relaxed">{guide.summary}</p>
                    </button>

                    <div className="flex items-center gap-2 shrink-0 self-start sm:self-center">
                      {/* Web Speech API th-TH Voice Narration Button */}
                      <button
                        type="button"
                        onClick={() => handleToggleSpeech(guide)}
                        className={`px-3 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer ${
                          isSpeaking
                            ? 'bg-rose-600 hover:bg-rose-700 text-white'
                            : 'bg-slate-100 hover:bg-slate-200/80 text-slate-800'
                        }`}
                      >
                        {isSpeaking ? (
                          <>
                            <Square className="w-3.5 h-3.5 fill-white" />
                            <span>หยุดฟังบรรยาย</span>
                          </>
                        ) : (
                          <>
                            <Volume2 className="w-3.5 h-3.5 text-[#0F2C59]" />
                            <span>ฟังเสียงบรรยายไทย</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => handleToggleAccordion(guide.id)}
                        aria-label={isOpen ? 'ซ่อนรายละเอียด' : 'เปิดดูรายละเอียด'}
                        className="p-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 cursor-pointer"
                      >
                        {isOpen ? (
                          <ChevronUp className="w-4 h-4" />
                        ) : (
                          <ChevronDown className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Active Speaking Status Line */}
                  {isSpeaking && (
                    <div className="px-5 py-2 bg-sky-50 border-t border-sky-100 text-xs font-semibold text-[#0F2C59] flex items-center justify-between gap-2">
                      <span>
                        กำลังอ่านออกเสียงบรรยายภาษาไทย (Web Speech API th-TH · ความเร็ว {speechRate}x)...
                      </span>
                      <button
                        type="button"
                        onClick={stopSpeaking}
                        className="underline cursor-pointer"
                      >
                        หยุด
                      </button>
                    </div>
                  )}

                  {/* Accordion Body */}
                  {isOpen && (
                    <div className="px-5 pb-6 pt-4 border-t border-slate-100 grid grid-cols-1 lg:grid-cols-12 gap-6">
                      {/* Left 7 Cols: Numbered Step-by-Step Instructions */}
                      <div className="lg:col-span-7 space-y-3.5">
                        <div className="text-xs font-bold text-slate-800">
                          ขั้นตอนการปฏิบัติงานทีละขั้น
                        </div>
                        <ol className="space-y-3">
                          {guide.steps.map((step) => (
                            <li
                              key={step.stepNo}
                              className="flex items-start gap-3 p-3.5 rounded-xl bg-slate-50/80 border border-slate-200/80"
                            >
                              <div className="w-6 h-6 rounded-md bg-[#0F2C59] text-white text-xs font-mono font-bold flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                                {step.stepNo}
                              </div>
                              <div className="space-y-1 min-w-0">
                                <div className="text-xs sm:text-sm font-bold text-slate-900">
                                  {step.heading}
                                </div>
                                <p className="text-xs text-slate-600 leading-relaxed">
                                  {step.detail}
                                </p>
                              </div>
                            </li>
                          ))}
                        </ol>
                      </div>

                      {/* Right 5 Cols: Live Realistic Sample Data Box + Tip */}
                      <div className="lg:col-span-5 space-y-4">
                        <div className="rounded-xl border border-slate-200 bg-slate-50/60 overflow-hidden">
                          <div className="px-4 py-2.5 bg-slate-100/90 border-b border-slate-200 flex items-center justify-between">
                            <span className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                              <BookOpen className="w-3.5 h-3.5 text-[#0F2C59]" />
                              <span>{guide.exampleBoxTitle}</span>
                            </span>
                            <span className="text-[11px] text-slate-500">ตัวอย่างข้อมูลจริง</span>
                          </div>
                          <div className="divide-y divide-slate-200/70">
                            {guide.exampleRows.map((row, idx) => (
                              <div key={idx} className="px-4 py-2.5 text-xs space-y-0.5">
                                <div className="text-slate-500 font-medium">{row.field}</div>
                                <div className="text-slate-900 font-semibold tabular-nums">
                                  {row.sampleValue}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>

                        <div className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200/80 flex items-start gap-2.5">
                          <Info className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                          <div className="text-xs text-amber-950 leading-relaxed">
                            <span className="font-bold">ข้อแนะนำเพิ่มเติม: </span>
                            {guide.tipNote}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* ===================================================================== */}
      {/* SECTION 3: ส่วนแสดงวิดีโอสอนการใช้งาน (Video Tutorials)                */}
      {/* ===================================================================== */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-4 border-b border-slate-100">
          <div>
            <div className="text-xs font-medium text-slate-500">
              สื่อวิดีโอสาธิตการใช้งานแต่ละโมดูล · รองรับการฝังลิงก์ YouTube และ Google Drive
            </div>
            <h2 className="text-base sm:text-lg font-bold text-slate-900 mt-0.5 flex items-center gap-2">
              <Video className="w-5 h-5 text-[#0F2C59]" />
              <span>วิดีโอสอนการใช้งานระบบ (Video Tutorials)</span>
            </h2>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => setVideoFilterScope('ALL')}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap cursor-pointer ${
                  videoFilterScope === 'ALL'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                วิดีโอทั้งหมด ({videos.length})
              </button>
              <button
                type="button"
                onClick={() => setVideoFilterScope('CURRENT_ROLE')}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap cursor-pointer ${
                  videoFilterScope === 'CURRENT_ROLE'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                เฉพาะ{activeRoleMeta.label}
              </button>
            </div>

            {isVideoAdmin && (
              <button
                type="button"
                onClick={openCreateVideoModal}
                className="px-4 py-2 rounded-lg bg-[#0F2C59] hover:bg-[#193d75] text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>เพิ่มวิดีโอ (YouTube / Google Drive)</span>
              </button>
            )}
          </div>
        </div>

        {loadingVideos ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {[1, 2, 3].map((idx) => (
              <div
                key={idx}
                className="border border-slate-200 rounded-xl overflow-hidden animate-pulse"
              >
                <div className="aspect-video bg-slate-100" />
                <div className="p-4 space-y-2">
                  <div className="h-3 bg-slate-100 rounded w-1/2" />
                  <div className="h-4 bg-slate-100 rounded w-5/6" />
                </div>
              </div>
            ))}
          </div>
        ) : visibleVideos.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-500 space-y-2">
            <p>ยังไม่มีวิดีโอเฉพาะกลุ่มผู้ใช้งานนี้</p>
            <button
              type="button"
              onClick={() => setVideoFilterScope('ALL')}
              className="px-3.5 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              แสดงวิดีโอทั้งหมด
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {visibleVideos.map((vid) => (
              <div
                key={vid.id}
                className="border border-slate-200 rounded-xl overflow-hidden flex flex-col justify-between bg-white"
              >
                <div>
                  {/* 16:9 Video Player Slot */}
                  <div className="aspect-video w-full bg-slate-900 relative overflow-hidden border-b border-slate-200">
                    {vid.embed_url ? (
                      <iframe
                        src={vid.embed_url}
                        title={vid.title}
                        className="w-full h-full border-0"
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                      />
                    ) : (
                      <div className="w-full h-full bg-gradient-to-br from-[#0F2C59] via-slate-900 to-slate-800 p-5 flex flex-col items-center justify-center text-center text-white space-y-2.5">
                        <div className="w-12 h-12 rounded-full bg-white/10 border border-white/20 flex items-center justify-center">
                          <Video className="w-5 h-5 text-amber-300" />
                        </div>
                        <div className="space-y-1 max-w-xs">
                          <div className="text-xs font-bold text-white leading-snug">
                            ช่องพร้อมฝังวิดีโอ YouTube / Google Drive
                          </div>
                          <div className="text-[11px] text-slate-300 leading-relaxed">
                            {isVideoAdmin
                              ? 'คลิกปุ่ม "วางลิงก์วิดีโอ" ด้านล่างเพื่อเชื่อมต่อวิดีโอสอนการใช้งานจริงของวิทยาลัยฯ'
                              : 'รอผู้ดูแลระบบเพิ่มลิงก์วิดีโอสาธิตประจำโมดูลนี้'}
                          </div>
                        </div>
                        {isVideoAdmin && (
                          <button
                            type="button"
                            onClick={() => openEditVideoModal(vid)}
                            className="px-3 py-1.5 rounded-lg bg-white text-[#0F2C59] text-xs font-semibold hover:bg-sky-50 flex items-center gap-1.5 cursor-pointer"
                          >
                            <Link2 className="w-3.5 h-3.5" />
                            <span>วางลิงก์ YouTube / Google Drive</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Card Details */}
                  <div className="p-4 space-y-1.5">
                    <div className="text-[11px] text-slate-500 tabular-nums">
                      <span className="font-semibold text-[#0F2C59]">{vid.module_name}</span>
                      <span className="mx-1.5">·</span>
                      <span>{vid.role_group_label}</span>
                      <span className="mx-1.5">·</span>
                      <span>{vid.duration_label}</span>
                    </div>
                    <h3 className="text-sm font-bold text-slate-900 leading-snug">{vid.title}</h3>
                    <p className="text-xs text-slate-600 leading-relaxed">{vid.description}</p>
                  </div>
                </div>

                {/* Footer Controls */}
                <div className="px-4 py-3 bg-slate-50/70 border-t border-slate-100 flex items-center justify-between gap-2 text-xs">
                  <div className="text-slate-500 truncate">
                    {vid.source_type === 'YOUTUBE'
                      ? 'แหล่งวิดีโอ: YouTube'
                      : vid.source_type === 'GOOGLE_DRIVE'
                        ? 'แหล่งวิดีโอ: Google Drive'
                        : 'ยังไม่ได้วางลิงก์วิดีโอ'}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {vid.raw_url && (
                      <a
                        href={vid.raw_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700"
                        title="เปิดลิงก์ต้นฉบับ"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                    {isVideoAdmin && (
                      <>
                        <button
                          type="button"
                          onClick={() => openEditVideoModal(vid)}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold flex items-center gap-1 cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>วาง/แก้ลิงก์</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteVideo(vid)}
                          title="ลบวิดีโอนี้"
                          className="p-1.5 rounded-lg border border-slate-200 bg-white hover:border-rose-200 hover:text-rose-700 text-slate-500 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* ===================================================================== */}
      {/* ADMIN MODAL: เพิ่ม / วางลิงก์วิดีโอ YouTube หรือ Google Drive         */}
      {/* ===================================================================== */}
      {showVideoModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
          onClick={() => setShowVideoModal(false)}
        >
          <div
            className="bg-white border border-slate-200 rounded-2xl max-w-xl w-full max-h-[92vh] overflow-y-auto p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h2 className="text-base sm:text-lg font-bold text-slate-900">
                  {editingVideoId
                    ? 'วางลิงก์หรือแก้ไขวิดีโอสอนการใช้งาน'
                    : 'เพิ่มวิดีโอสอนการใช้งานใหม่ (YouTube / Google Drive)'}
                </h2>
                <p className="text-xs text-slate-500">
                  วางลิงก์ YouTube หรือลิงก์แชร์ไฟล์วิดีโอ Google Drive ระบบจะแปลงเป็นเครื่องเล่นฝังหน้าจอให้อัตโนมัติ
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowVideoModal(false)}
                className="p-2 rounded-lg border border-slate-200 text-slate-500 hover:text-slate-900 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveVideoSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    กลุ่มผู้ใช้งานเป้าหมาย
                  </label>
                  <select
                    value={videoRoleGroup}
                    onChange={(e) => setVideoRoleGroup(e.target.value as HelpRoleGroup)}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 bg-white focus:outline-none focus:border-[#0F2C59]"
                  >
                    <option value="ALL">ทุกบทบาทผู้ใช้งาน</option>
                    <option value="ADMIN_EXEC">ผู้บริหารและแอดมิน</option>
                    <option value="TEACHER_LEAD">ครูผู้สอนและหัวหน้างาน</option>
                    <option value="STAFF_5DEPTS">เจ้าหน้าที่ 5 กลุ่มงาน</option>
                    <option value="STUDENT">นักเรียน/นักศึกษา</option>
                    <option value="PARENT">ผู้ปกครอง</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    ชื่อโมดูลที่สอน
                  </label>
                  <input
                    type="text"
                    value={videoModuleName}
                    onChange={(e) => setVideoModuleName(e.target.value)}
                    placeholder="เช่น TRCT EduSmart, ห้องสมุด, จองห้องประชุม"
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 focus:outline-none focus:border-[#0F2C59]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  หัวข้อวิดีโอสอนการใช้งาน *
                </label>
                <input
                  type="text"
                  required
                  value={videoTitle}
                  onChange={(e) => setVideoTitle(e.target.value)}
                  placeholder="เช่น วิธีเช็คอินสอนด้วย GPS และส่งแผนการสอน 3 ตอน"
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 focus:outline-none focus:border-[#0F2C59]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  ลิงก์วิดีโอ YouTube หรือ Google Drive
                </label>
                <input
                  type="url"
                  value={videoRawUrl}
                  onChange={(e) => setVideoRawUrl(e.target.value)}
                  placeholder="https://www.youtube.com/watch?v=... หรือ https://drive.google.com/file/d/.../view"
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 font-mono focus:outline-none focus:border-[#0F2C59]"
                />
                {videoRawUrl.trim() && (
                  <div className="mt-1.5 text-xs flex items-center gap-1.5">
                    {previewUrlDetection.sourceType !== 'NONE' ? (
                      <span className="text-emerald-700 font-semibold flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>
                          ตรวจพบลิงก์{' '}
                          {previewUrlDetection.sourceType === 'YOUTUBE'
                            ? 'YouTube'
                            : 'Google Drive'}{' '}
                          พร้อมฝังเครื่องเล่นวิดีโออัตโนมัติ
                        </span>
                      </span>
                    ) : (
                      <span className="text-rose-700 font-semibold">
                        รูปแบบลิงก์ไม่รองรับ กรุณาใช้ลิงก์จาก YouTube หรือ Google Drive เท่านั้น
                      </span>
                    )}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    คำอธิบายเนื้อหาวิดีโอ
                  </label>
                  <input
                    type="text"
                    value={videoDescription}
                    onChange={(e) => setVideoDescription(e.target.value)}
                    placeholder="สรุปหัวข้อที่สอนภายในวิดีโอ"
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 focus:outline-none focus:border-[#0F2C59]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    ความยาววิดีโอ
                  </label>
                  <input
                    type="text"
                    value={videoDuration}
                    onChange={(e) => setVideoDuration(e.target.value)}
                    placeholder="05:30 นาที"
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 focus:outline-none focus:border-[#0F2C59]"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowVideoModal(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={savingVideo}
                  className="px-5 py-2 rounded-lg bg-[#0F2C59] hover:bg-[#193d75] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                >
                  {savingVideo ? 'กำลังบันทึก...' : 'บันทึกวิดีโอสอนการใช้งาน'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
