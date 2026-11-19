/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * วิดเจ็ตเชื่อมแสดงผลข่าวประชาสัมพันธ์ปักหมุดและศูนย์ข้อมูลข่าวสาร (OIT / พ.ร.บ. ข้อมูลข่าวสารฯ พ.ศ. 2540)
 * สำหรับแสดงบนหน้าแรกทั้งก่อนเข้าสู่ระบบ (Public Home) และหลังเข้าสู่ระบบ (My Workspace Home)
 */

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  PrNewsAnnouncement,
  OitDisclosureItem,
  OitCategory,
  OIT_CATEGORY_META,
  resolveNewsCoverImage,
  formatThaiDate,
  triggerOfficialFileDownload
} from './prOitAssets.ts';
import {
  Megaphone,
  Scale,
  ArrowRight,
  FileDown,
  Eye,
  X,
  FileText,
  ExternalLink
} from 'lucide-react';

interface HomePinnedPrOitWidgetProps {
  variant: 'public_home' | 'workspace_home';
  onOpenFullCenter?: () => void;
}

export const HomePinnedPrOitWidget: React.FC<HomePinnedPrOitWidgetProps> = ({
  variant,
  onOpenFullCenter
}) => {
  // All Hooks strictly at the top
  const [activeTab, setActiveTab] = useState<'PINNED_NEWS' | 'OIT_CENTER'>('PINNED_NEWS');
  const [pinnedNews, setPinnedNews] = useState<PrNewsAnnouncement[]>([]);
  const [disclosures, setDisclosures] = useState<OitDisclosureItem[]>([]);
  const [selectedOitCat, setSelectedOitCat] = useState<'ALL' | OitCategory>('ALL');
  const [loading, setLoading] = useState(true);
  const [readingNews, setReadingNews] = useState<PrNewsAnnouncement | null>(null);
  const [readingOit, setReadingOit] = useState<OitDisclosureItem | null>(null);

  const loadSummary = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/pr-oit/summary');
      const json = await res.json();
      if (json.success && json.data) {
        const pinned = Array.isArray(json.data.pinned_news) ? json.data.pinned_news : [];
        const latest = Array.isArray(json.data.latest_news) ? json.data.latest_news : [];
        setPinnedNews(pinned.length > 0 ? pinned : latest.slice(0, 3));
        setDisclosures(Array.isArray(json.data.disclosures) ? json.data.disclosures : []);
      }
    } catch {
      // Quiet fallback if API temporarily unreachable
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSummary();
  }, [loadSummary]);

  const visibleOit = useMemo(() => {
    const filtered =
      selectedOitCat === 'ALL'
        ? disclosures
        : disclosures.filter((d) => d.category === selectedOitCat);
    return filtered.slice(0, 5);
  }, [disclosures, selectedOitCat]);

  const handleOpenNews = async (item: PrNewsAnnouncement) => {
    setReadingNews(item);
    try {
      await fetch(`/api/pr-oit/news/${item.id}/view`, { method: 'POST' });
    } catch {
      // Non-critical
    }
  };

  const handleDownloadNews = async (item: PrNewsAnnouncement) => {
    triggerOfficialFileDownload({
      fileName: item.pdf_file_name || `${item.news_code}.pdf`,
      dataUrl: item.pdf_data_url,
      documentTitle: item.title,
      documentNo: item.doc_ref_no || item.news_code,
      categoryLabel: item.category_label,
      subtitle: 'เอกสารแนบประกาศประชาสัมพันธ์วิทยาลัยฯ',
      bodyText: item.content || item.summary,
      responsibleUnit: item.department_name,
      publishedAt: item.published_at
    });
    try {
      await fetch(`/api/pr-oit/news/${item.id}/download`, { method: 'POST' });
    } catch {
      // Non-critical
    }
  };

  const handleDownloadOit = async (item: OitDisclosureItem) => {
    triggerOfficialFileDownload({
      fileName: item.pdf_file_name,
      dataUrl: item.pdf_data_url,
      documentTitle: item.title,
      documentNo: `${item.oit_code} / ${item.document_no}`,
      categoryLabel: `${item.category_label} (${item.legal_section === 'SECTION_7' ? 'มาตรา 7' : 'มาตรา 9'})`,
      subtitle: `ศูนย์ข้อมูลข่าวสารตาม พ.ร.บ. ข้อมูลข่าวสารของราชการ พ.ศ. 2540 • ปีงบประมาณ ${item.fiscal_year}`,
      bodyText: item.summary,
      responsibleUnit: item.responsible_unit,
      publishedAt: item.published_at
    });
    try {
      await fetch(`/api/pr-oit/disclosures/${item.id}/download`, { method: 'POST' });
    } catch {
      // Non-critical
    }
  };

  return (
    <section
      className={`bg-white border border-slate-200 rounded-2xl ${
        variant === 'public_home' ? 'p-5 sm:p-6 shadow-sm' : 'p-6 shadow-sm'
      } space-y-4`}
    >
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
        <div>
          <div className="text-xs font-medium text-slate-500">
            เชื่อมต่อข้อมูลสดจากศูนย์ประชาสัมพันธ์และ OIT · พ.ร.บ. ข้อมูลข่าวสารของราชการ พ.ศ. 2540
          </div>
          <h3 className="text-base sm:text-lg font-bold text-slate-900 mt-0.5">
            ประชาสัมพันธ์ปักหมุดหน้าแรก &amp; ศูนย์ข้อมูลข่าวสารสาธารณะ (OIT)
          </h3>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setActiveTab('PINNED_NEWS')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap transition-colors flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'PINNED_NEWS'
                  ? 'bg-white text-[#0F2C59] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Megaphone className="w-3.5 h-3.5" />
              <span>ข่าวปักหมุด ({pinnedNews.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('OIT_CENTER')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap transition-colors flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'OIT_CENTER'
                  ? 'bg-white text-[#0F2C59] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Scale className="w-3.5 h-3.5" />
              <span>ศูนย์ข้อมูล OIT ({disclosures.length})</span>
            </button>
          </div>

          {onOpenFullCenter && (
            <button
              type="button"
              onClick={onOpenFullCenter}
              className="px-3.5 py-2 rounded-lg bg-[#0F2C59] hover:bg-[#193d75] text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <span>จัดการข่าวและ OIT ทั้งหมด</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Content Area */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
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
      ) : activeTab === 'PINNED_NEWS' ? (
        pinnedNews.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-500">
            ยังไม่มีข่าวประชาสัมพันธ์ที่ปักหมุดขึ้นหน้าแรก
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {pinnedNews.slice(0, 3).map((item) => {
              const coverSrc = resolveNewsCoverImage(item.cover_image_url);
              return (
                <article
                  key={item.id}
                  className="border border-slate-200 rounded-xl overflow-hidden flex flex-col justify-between hover:border-slate-300 transition-colors bg-white"
                >
                  <div>
                    <div className="aspect-video w-full bg-slate-100 overflow-hidden border-b border-slate-100">
                      {coverSrc ? (
                        <img
                          src={coverSrc}
                          alt={item.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-slate-400">
                          <Megaphone className="w-6 h-6" />
                        </div>
                      )}
                    </div>
                    <div className="p-4 space-y-1.5">
                      <div className="text-[11px] text-slate-500 tabular-nums">
                        <span className="font-semibold text-[#0F2C59]">{item.category_label}</span>
                        <span className="mx-1.5">·</span>
                        <span>{formatThaiDate(item.published_at)}</span>
                      </div>
                      <h4 className="text-sm font-bold text-slate-900 leading-snug line-clamp-2">
                        {item.title}
                      </h4>
                      <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                        {item.summary}
                      </p>
                    </div>
                  </div>
                  <div className="px-4 py-2.5 bg-slate-50/70 border-t border-slate-100 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => handleOpenNews(item)}
                      className="text-xs font-semibold text-[#0F2C59] hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>อ่านประกาศ</span>
                    </button>
                    {item.pdf_file_name && (
                      <button
                        type="button"
                        onClick={() => handleDownloadNews(item)}
                        className="text-xs font-semibold text-emerald-700 hover:underline flex items-center gap-1 cursor-pointer"
                      >
                        <FileDown className="w-3.5 h-3.5" />
                        <span>ดาวน์โหลด PDF</span>
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )
      ) : (
        <div className="space-y-3">
          {/* OIT Category Quick Filter */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={() => setSelectedOitCat('ALL')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                selectedOitCat === 'ALL'
                  ? 'bg-[#0F2C59] text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200/70'
              }`}
            >
              ทั้งหมด ({disclosures.length})
            </button>
            {OIT_CATEGORY_META.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedOitCat(cat.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  selectedOitCat === cat.id
                    ? 'bg-[#0F2C59] text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200/70'
                }`}
              >
                {cat.shortLabel}
              </button>
            ))}
          </div>

          {/* OIT Rows */}
          <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
            {visibleOit.map((item) => (
              <div
                key={item.id}
                className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/80 transition-colors"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="text-[11px] text-slate-500 tabular-nums">
                    <span className="font-mono font-bold text-[#0F2C59]">{item.oit_code}</span>
                    <span className="mx-1.5">·</span>
                    <span>{item.legal_section === 'SECTION_7' ? 'มาตรา 7' : 'มาตรา 9'}</span>
                    <span className="mx-1.5">·</span>
                    <span>{item.category_label}</span>
                    <span className="mx-1.5">·</span>
                    <span>{formatThaiDate(item.published_at)}</span>
                  </div>
                  <div className="text-xs sm:text-sm font-semibold text-slate-900 leading-snug">
                    {item.title}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setReadingOit(item)}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
                  >
                    รายละเอียด
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDownloadOit(item)}
                    className="px-3 py-1.5 rounded-lg bg-[#0F2C59] hover:bg-[#193d75] text-white text-xs font-semibold flex items-center gap-1 cursor-pointer"
                  >
                    <FileDown className="w-3.5 h-3.5" />
                    <span>PDF</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* News Detail Modal */}
      {readingNews && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
          onClick={() => setReadingNews(null)}
        >
          <div
            className="bg-white border border-slate-200 rounded-2xl max-w-2xl w-full max-h-[88vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            {resolveNewsCoverImage(readingNews.cover_image_url) && (
              <div className="aspect-video w-full bg-slate-100 overflow-hidden border-b border-slate-200">
                <img
                  src={resolveNewsCoverImage(readingNews.cover_image_url) || ''}
                  alt={readingNews.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            )}
            <div className="p-6 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-xs text-slate-500 tabular-nums">
                    {readingNews.category_label} · {formatThaiDate(readingNews.published_at)} ·{' '}
                    {readingNews.department_name}
                  </div>
                  <h3 className="text-lg font-bold text-slate-900 mt-1">{readingNews.title}</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setReadingNews(null)}
                  className="p-2 rounded-lg border border-slate-200 text-slate-500 hover:text-slate-900 cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                {readingNews.content}
              </div>

              {readingNews.pdf_file_name && (
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-3 flex-wrap">
                  <div className="flex items-center gap-2 text-xs font-semibold text-slate-800">
                    <FileText className="w-4 h-4 text-[#0F2C59]" />
                    <span>{readingNews.pdf_file_name}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDownloadNews(readingNews)}
                    className="px-3.5 py-2 rounded-lg bg-[#0F2C59] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    <FileDown className="w-3.5 h-3.5" />
                    <span>ดาวน์โหลดเอกสาร</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* OIT Detail Modal */}
      {readingOit && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
          onClick={() => setReadingOit(null)}
        >
          <div
            className="bg-white border border-slate-200 rounded-2xl max-w-xl w-full max-h-[88vh] overflow-y-auto p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-xs text-slate-500 tabular-nums">
                  {readingOit.oit_code} · {readingOit.legal_section_label}
                </div>
                <h3 className="text-base sm:text-lg font-bold text-slate-900 mt-1">
                  {readingOit.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setReadingOit(null)}
                className="p-2 rounded-lg border border-slate-200 text-slate-500 hover:text-slate-900 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-sm text-slate-700 leading-relaxed">{readingOit.summary}</p>
            <div className="text-xs text-slate-500 space-y-1 tabular-nums">
              <div>เลขที่หนังสือ: {readingOit.document_no} · ปีงบประมาณ {readingOit.fiscal_year}</div>
              <div>หน่วยงานรับผิดชอบ: {readingOit.responsible_unit}</div>
            </div>
            <div className="flex items-center justify-between gap-3 pt-3 border-t border-slate-100 flex-wrap">
              {readingOit.external_url ? (
                <a
                  href={readingOit.external_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs font-semibold text-[#0F2C59] hover:underline flex items-center gap-1"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>เปิดระบบ E-GP</span>
                </a>
              ) : (
                <span className="text-xs text-slate-500">เปิดเผยตาม พ.ร.บ. ข้อมูลข่าวสารฯ พ.ศ. 2540</span>
              )}
              <button
                type="button"
                onClick={() => handleDownloadOit(readingOit)}
                className="px-4 py-2 rounded-lg bg-[#0F2C59] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <FileDown className="w-3.5 h-3.5" />
                <span>ดาวน์โหลดเอกสาร PDF</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
