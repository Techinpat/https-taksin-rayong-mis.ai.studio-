/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * โมดูล: ประชาสัมพันธ์และศูนย์ข้อมูลข่าวสาร (OIT / พ.ร.บ. ข้อมูลข่าวสารของราชการ พ.ศ. 2540)
 * 1. ระบบลงประกาศประชาสัมพันธ์ (News & Announcements) — โพสต์ข่าว, แทรกรูปภาพ, แนบไฟล์ PDF, ปักหมุดขึ้นหน้าแรก
 * 2. ศูนย์ข้อมูลข่าวสารตาม พ.ร.บ. ข้อมูลข่าวสารของราชการ พ.ศ. 2540 (มาตรา 7 และ มาตรา 9) — 5 หมวดหมู่หลัก
 */

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import type { EnrichedAuthUser } from '../../App.tsx';
import {
  PrNewsAnnouncement,
  OitDisclosureItem,
  NewsCategory,
  OitCategory,
  OitLegalSection,
  OIT_CATEGORY_META,
  resolveNewsCoverImage,
  formatThaiDate,
  triggerOfficialFileDownload
} from './prOitAssets.ts';
import {
  Megaphone,
  Scale,
  Pin,
  PinOff,
  Plus,
  Search,
  FileDown,
  Eye,
  Trash2,
  X,
  Image as ImageIcon,
  FileText,
  ExternalLink,
  RefreshCw,
  Upload,
  BookOpen
} from 'lucide-react';

interface PrOitCenterViewProps {
  currentUser: EnrichedAuthUser;
  onShowToast: (msg: string, type?: 'success' | 'error') => void;
}

const NEWS_CATEGORY_TABS: { id: 'ALL' | 'PINNED' | NewsCategory; label: string }[] = [
  { id: 'ALL', label: 'ข่าวทั้งหมด' },
  { id: 'PINNED', label: 'ปักหมุดหน้าแรก' },
  { id: 'ADMISSION', label: 'ประกาศรับสมัครเรียน' },
  { id: 'ACTIVITY', label: 'ข่าวสารและกิจกรรม' },
  { id: 'ORDER', label: 'คำสั่งและประกาศ' },
  { id: 'GENERAL', label: 'ประชาสัมพันธ์ทั่วไป' }
];

export const PrOitCenterView: React.FC<PrOitCenterViewProps> = ({
  currentUser,
  onShowToast
}) => {
  // All Hooks strictly at the top of the component
  const [activeSection, setActiveSection] = useState<'NEWS' | 'OIT'>('NEWS');
  const [newsList, setNewsList] = useState<PrNewsAnnouncement[]>([]);
  const [oitList, setOitList] = useState<OitDisclosureItem[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [newsCategoryFilter, setNewsCategoryFilter] = useState<'ALL' | 'PINNED' | NewsCategory>('ALL');
  const [newsSearch, setNewsSearch] = useState('');
  const [oitCategoryFilter, setOitCategoryFilter] = useState<'ALL' | OitCategory>('ALL');
  const [oitSectionFilter, setOitSectionFilter] = useState<'ALL' | OitLegalSection>('ALL');
  const [oitSearch, setOitSearch] = useState('');

  // Reader Modals
  const [selectedNews, setSelectedNews] = useState<PrNewsAnnouncement | null>(null);
  const [selectedOit, setSelectedOit] = useState<OitDisclosureItem | null>(null);

  // Create News Modal State
  const [showCreateNewsModal, setShowCreateNewsModal] = useState(false);
  const [newsCategory, setNewsCategory] = useState<NewsCategory>('ACTIVITY');
  const [newsTitle, setNewsTitle] = useState('');
  const [newsDocRef, setNewsDocRef] = useState('');
  const [newsSummary, setNewsSummary] = useState('');
  const [newsContent, setNewsContent] = useState('');
  const [newsPinned, setNewsPinned] = useState(true);
  const [newsCoverUrl, setNewsCoverUrl] = useState<string>('preset:admission');
  const [newsCoverFileName, setNewsCoverFileName] = useState<string>('');
  const [newsPdfName, setNewsPdfName] = useState<string>('');
  const [newsPdfDataUrl, setNewsPdfDataUrl] = useState<string>('');
  const [newsPdfSize, setNewsPdfSize] = useState<string>('');
  const [submittingNews, setSubmittingNews] = useState(false);

  // Create OIT Disclosure Modal State
  const [showCreateOitModal, setShowCreateOitModal] = useState(false);
  const [oitCode, setOitCode] = useState('O23');
  const [oitLegalSection, setOitLegalSection] = useState<OitLegalSection>('SECTION_9');
  const [oitCategory, setOitCategory] = useState<OitCategory>('PROCUREMENT_EGP');
  const [oitTitle, setOitTitle] = useState('');
  const [oitDocNo, setOitDocNo] = useState('');
  const [oitFiscalYear, setOitFiscalYear] = useState('2569');
  const [oitUnit, setOitUnit] = useState(
    currentUser.department?.name_th || 'กลุ่มงานบริหารทรัพยากร'
  );
  const [oitSummary, setOitSummary] = useState('');
  const [oitExternalUrl, setOitExternalUrl] = useState('');
  const [oitPdfName, setOitPdfName] = useState('');
  const [oitPdfDataUrl, setOitPdfDataUrl] = useState('');
  const [oitPdfSize, setOitPdfSize] = useState('');
  const [submittingOit, setSubmittingOit] = useState(false);

  const canPublish = useMemo(() => {
    if (!currentUser || currentUser.login_mode === 'EXTERNAL_GUEST') return false;
    return !['STUDENT', 'PARENT'].includes(currentUser.role_code);
  }, [currentUser]);

  const fetchAllData = useCallback(async () => {
    setLoading(true);
    try {
      const [newsRes, oitRes] = await Promise.all([
        fetch('/api/pr-oit/news').then((r) => r.json()),
        fetch('/api/pr-oit/disclosures').then((r) => r.json())
      ]);
      if (newsRes.success && Array.isArray(newsRes.data)) {
        setNewsList(newsRes.data);
      }
      if (oitRes.success && Array.isArray(oitRes.data)) {
        setOitList(oitRes.data);
      }
    } catch {
      onShowToast('ไม่สามารถโหลดข้อมูลประชาสัมพันธ์และ OIT ได้', 'error');
    } finally {
      setLoading(false);
    }
  }, [onShowToast]);

  useEffect(() => {
    fetchAllData();
  }, [fetchAllData]);

  const filteredNews = useMemo(() => {
    const q = newsSearch.trim().toLowerCase();
    return newsList.filter((item) => {
      if (newsCategoryFilter === 'PINNED' && !item.is_pinned) return false;
      if (
        newsCategoryFilter !== 'ALL' &&
        newsCategoryFilter !== 'PINNED' &&
        item.category !== newsCategoryFilter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q) ||
        item.department_name.toLowerCase().includes(q) ||
        (item.doc_ref_no || '').toLowerCase().includes(q)
      );
    });
  }, [newsList, newsCategoryFilter, newsSearch]);

  const filteredOit = useMemo(() => {
    const q = oitSearch.trim().toLowerCase();
    return oitList.filter((item) => {
      if (oitCategoryFilter !== 'ALL' && item.category !== oitCategoryFilter) return false;
      if (oitSectionFilter !== 'ALL' && item.legal_section !== oitSectionFilter) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.oit_code.toLowerCase().includes(q) ||
        item.document_no.toLowerCase().includes(q) ||
        item.responsible_unit.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q)
      );
    });
  }, [oitList, oitCategoryFilter, oitSectionFilter, oitSearch]);

  const oitCategoryCounts = useMemo(() => {
    const counts: Record<OitCategory, number> = {
      ORG_STRUCTURE: 0,
      PLAN_BUDGET: 0,
      PROCUREMENT_EGP: 0,
      RULES_REGULATIONS: 0,
      PERFORMANCE_REPORT: 0
    };
    for (const item of oitList) {
      counts[item.category] = (counts[item.category] || 0) + 1;
    }
    return counts;
  }, [oitList]);

  const pinnedCount = useMemo(() => newsList.filter((n) => n.is_pinned).length, [newsList]);
  const section7Count = useMemo(
    () => oitList.filter((d) => d.legal_section === 'SECTION_7').length,
    [oitList]
  );
  const section9Count = useMemo(
    () => oitList.filter((d) => d.legal_section === 'SECTION_9').length,
    [oitList]
  );

  // Handlers
  const handleOpenNewsDetail = async (item: PrNewsAnnouncement) => {
    setSelectedNews(item);
    try {
      const res = await fetch(`/api/pr-oit/news/${item.id}/view`, { method: 'POST' });
      const json = await res.json();
      if (json.success && typeof json.data?.view_count === 'number') {
        setNewsList((prev) =>
          prev.map((n) => (n.id === item.id ? { ...n, view_count: json.data.view_count } : n))
        );
        setSelectedNews((prev) =>
          prev && prev.id === item.id ? { ...prev, view_count: json.data.view_count } : prev
        );
      }
    } catch {
      // Non-critical metric update
    }
  };

  const handleDownloadNewsPdf = async (item: PrNewsAnnouncement) => {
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
      const res = await fetch(`/api/pr-oit/news/${item.id}/download`, { method: 'POST' });
      const json = await res.json();
      if (json.success && typeof json.data?.download_count === 'number') {
        setNewsList((prev) =>
          prev.map((n) =>
            n.id === item.id ? { ...n, download_count: json.data.download_count } : n
          )
        );
      }
    } catch {
      // Non-critical
    }
    onShowToast(`ดาวน์โหลดเอกสารแนบ "${item.pdf_file_name || item.news_code}" เรียบร้อย`);
  };

  const handleDownloadOitPdf = async (item: OitDisclosureItem) => {
    triggerOfficialFileDownload({
      fileName: item.pdf_file_name,
      dataUrl: item.pdf_data_url,
      documentTitle: item.title,
      documentNo: `${item.oit_code} / ${item.document_no}`,
      categoryLabel: `${item.category_label} (${item.legal_section === 'SECTION_7' ? 'มาตรา 7' : 'มาตรา 9'})`,
      subtitle: `ศูนย์ข้อมูลข่าวสารตาม พ.ร.บ. ข้อมูลข่าวสารของราชการ พ.ศ. 2540 • ปีงบประมาณ ${item.fiscal_year}`,
      bodyText: `${item.summary}\n\nฐานกฎหมาย: ${item.legal_section_label}${
        item.external_url ? `\nลิงก์อ้างอิงเพิ่มเติม: ${item.external_url}` : ''
      }`,
      responsibleUnit: item.responsible_unit,
      publishedAt: item.published_at
    });
    try {
      const res = await fetch(`/api/pr-oit/disclosures/${item.id}/download`, { method: 'POST' });
      const json = await res.json();
      if (json.success && typeof json.data?.download_count === 'number') {
        setOitList((prev) =>
          prev.map((d) =>
            d.id === item.id ? { ...d, download_count: json.data.download_count } : d
          )
        );
      }
    } catch {
      // Non-critical
    }
    onShowToast(`ดาวน์โหลดเอกสาร OIT (${item.oit_code}) เรียบร้อย`);
  };

  const handleTogglePin = async (item: PrNewsAnnouncement) => {
    try {
      const res = await fetch(`/api/pr-oit/news/${item.id}/pin`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ is_pinned: !item.is_pinned })
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'อัปเดตสถานะปักหมุดไม่สำเร็จ');
      }
      onShowToast(
        !item.is_pinned
          ? 'ปักหมุดข่าวสำคัญขึ้นหน้าแรกเรียบร้อยแล้ว'
          : 'ยกเลิกการปักหมุดข่าวจากหน้าแรกแล้ว'
      );
      await fetchAllData();
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'เกิดข้อผิดพลาด', 'error');
    }
  };

  const handleDeleteNews = async (item: PrNewsAnnouncement) => {
    try {
      const res = await fetch(`/api/pr-oit/news/${item.id}`, { method: 'DELETE' });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || 'ลบประกาศไม่สำเร็จ');
      setNewsList((prev) => prev.filter((n) => n.id !== item.id));
      if (selectedNews?.id === item.id) setSelectedNews(null);
      onShowToast('ลบข่าวประชาสัมพันธ์เรียบร้อยแล้ว');
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'เกิดข้อผิดพลาด', 'error');
    }
  };

  const handleDeleteOit = async (item: OitDisclosureItem) => {
    try {
      const res = await fetch(`/api/pr-oit/disclosures/${item.id}`, { method: 'DELETE' });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || 'ลบเอกสาร OIT ไม่สำเร็จ');
      setOitList((prev) => prev.filter((d) => d.id !== item.id));
      if (selectedOit?.id === item.id) setSelectedOit(null);
      onShowToast('ลบรายการเอกสาร OIT เรียบร้อยแล้ว');
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'เกิดข้อผิดพลาด', 'error');
    }
  };

  const handleCoverFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      onShowToast('กรุณาเลือกไฟล์รูปภาพ (JPG, PNG, WEBP)', 'error');
      return;
    }
    if (file.size > 3.5 * 1024 * 1024) {
      onShowToast('ไฟล์รูปภาพต้องมีขนาดไม่เกิน 3.5 MB', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setNewsCoverUrl(reader.result);
        setNewsCoverFileName(file.name);
      }
    };
    reader.readAsDataURL(file);
  };

  const handlePdfFileChange = (
    e: React.ChangeEvent<HTMLInputElement>,
    target: 'NEWS' | 'OIT'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 4.2 * 1024 * 1024) {
      onShowToast('ไฟล์แนบ PDF ต้องมีขนาดไม่เกิน 4.2 MB', 'error');
      return;
    }
    const sizeLabel =
      file.size >= 1024 * 1024
        ? `${(file.size / (1024 * 1024)).toFixed(1)} MB`
        : `${Math.max(1, Math.round(file.size / 1024))} KB`;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        if (target === 'NEWS') {
          setNewsPdfName(file.name);
          setNewsPdfDataUrl(reader.result);
          setNewsPdfSize(sizeLabel);
        } else {
          setOitPdfName(file.name);
          setOitPdfDataUrl(reader.result);
          setOitPdfSize(sizeLabel);
        }
      }
    };
    reader.readAsDataURL(file);
  };

  const handleCreateNewsSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newsTitle.trim()) {
      onShowToast('กรุณาระบุหัวข้อประกาศประชาสัมพันธ์', 'error');
      return;
    }
    setSubmittingNews(true);
    try {
      const res = await fetch('/api/pr-oit/news', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          category: newsCategory,
          title: newsTitle.trim(),
          doc_ref_no: newsDocRef.trim() || null,
          summary: newsSummary.trim(),
          content: newsContent.trim(),
          is_pinned: newsPinned,
          cover_image_url: newsCoverUrl || null,
          pdf_file_name: newsPdfName || null,
          pdf_data_url: newsPdfDataUrl || null,
          pdf_size_label: newsPdfSize || null
        })
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'บันทึกประกาศประชาสัมพันธ์ไม่สำเร็จ');
      }
      setShowCreateNewsModal(false);
      setNewsTitle('');
      setNewsDocRef('');
      setNewsSummary('');
      setNewsContent('');
      setNewsPinned(true);
      setNewsCoverUrl('preset:admission');
      setNewsCoverFileName('');
      setNewsPdfName('');
      setNewsPdfDataUrl('');
      setNewsPdfSize('');
      onShowToast(
        newsPinned
          ? 'ลงประกาศประชาสัมพันธ์และปักหมุดขึ้นหน้าแรกสำเร็จ'
          : 'ลงประกาศประชาสัมพันธ์สำเร็จ'
      );
      await fetchAllData();
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'เกิดข้อผิดพลาด', 'error');
    } finally {
      setSubmittingNews(false);
    }
  };

  const handleCreateOitSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!oitTitle.trim()) {
      onShowToast('กรุณาระบุชื่อเรื่อง/เอกสารเปิดเผยข้อมูลสาธารณะ', 'error');
      return;
    }
    setSubmittingOit(true);
    try {
      const res = await fetch('/api/pr-oit/disclosures', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          oit_code: oitCode.trim(),
          legal_section: oitLegalSection,
          category: oitCategory,
          title: oitTitle.trim(),
          document_no: oitDocNo.trim(),
          fiscal_year: oitFiscalYear.trim() || '2569',
          responsible_unit: oitUnit.trim(),
          summary: oitSummary.trim(),
          external_url: oitExternalUrl.trim() || null,
          pdf_file_name: oitPdfName || undefined,
          pdf_data_url: oitPdfDataUrl || null,
          pdf_size_label: oitPdfSize || undefined
        })
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'เผยแพร่เอกสาร OIT ไม่สำเร็จ');
      }
      setShowCreateOitModal(false);
      setOitTitle('');
      setOitDocNo('');
      setOitSummary('');
      setOitExternalUrl('');
      setOitPdfName('');
      setOitPdfDataUrl('');
      setOitPdfSize('');
      onShowToast('เผยแพร่เอกสารศูนย์ข้อมูลข่าวสาร OIT เรียบร้อยแล้ว');
      await fetchAllData();
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'เกิดข้อผิดพลาด', 'error');
    } finally {
      setSubmittingOit(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="text-xs font-medium text-slate-500">
              บริการกลางและสื่อสารองค์กร · เปิดเผยข้อมูลสาธารณะเพื่อความโปร่งใส (OIT / ITA)
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
              ประชาสัมพันธ์และศูนย์ข้อมูลข่าวสาร (OIT / พ.ร.บ. ข้อมูลข่าวสาร)
            </h1>
            <p className="text-sm text-slate-600 max-w-3xl">
              บริหารจัดการข่าวประชาสัมพันธ์ ปักหมุดประกาศสำคัญขึ้นหน้าแรกอัตโนมัติ และเปิดเผยข้อมูลข่าวสารของราชการตาม พ.ร.บ. ข้อมูลข่าวสารของราชการ พ.ศ. 2540 (มาตรา 7 และมาตรา 9)
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0 flex-wrap">
            <button
              type="button"
              onClick={fetchAllData}
              className="px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>รีเฟรชข้อมูล</span>
            </button>

            {canPublish && activeSection === 'NEWS' && (
              <button
                type="button"
                onClick={() => setShowCreateNewsModal(true)}
                className="px-4 py-2 rounded-lg bg-[#0F2C59] hover:bg-[#193d75] text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>ลงประกาศประชาสัมพันธ์ใหม่</span>
              </button>
            )}

            {canPublish && activeSection === 'OIT' && (
              <button
                type="button"
                onClick={() => setShowCreateOitModal(true)}
                className="px-4 py-2 rounded-lg bg-[#0F2C59] hover:bg-[#193d75] text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>เผยแพร่เอกสาร OIT ใหม่</span>
              </button>
            )}
          </div>
        </div>

        {/* Summary KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mt-6 pt-5 border-t border-slate-100 tabular-nums">
          <div className="space-y-0.5">
            <div className="text-xs text-slate-500">ประกาศประชาสัมพันธ์ทั้งหมด</div>
            <div className="text-2xl font-bold text-slate-900 font-mono">{newsList.length}</div>
            <div className="text-xs text-slate-500">ปักหมุดหน้าแรก {pinnedCount} รายการ</div>
          </div>
          <div className="space-y-0.5">
            <div className="text-xs text-slate-500">เอกสารเปิดเผยสาธารณะ (OIT)</div>
            <div className="text-2xl font-bold text-[#0F2C59] font-mono">{oitList.length}</div>
            <div className="text-xs text-slate-500">ครบทั้ง 5 หมวดหมู่หลัก</div>
          </div>
          <div className="space-y-0.5">
            <div className="text-xs text-slate-500">ข้อมูลตามมาตรา 7</div>
            <div className="text-2xl font-bold text-emerald-700 font-mono">{section7Count}</div>
            <div className="text-xs text-slate-500">โครงสร้าง อำนาจหน้าที่ กฎระเบียบ</div>
          </div>
          <div className="space-y-0.5">
            <div className="text-xs text-slate-500">ข้อมูลตามมาตรา 9</div>
            <div className="text-2xl font-bold text-amber-700 font-mono">{section9Count}</div>
            <div className="text-xs text-slate-500">แผนงบฯ จัดซื้อจัดจ้าง E-GP รายงานผล</div>
          </div>
        </div>

        {/* Primary 2-Module Switcher */}
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg mt-6 w-fit max-w-full overflow-x-auto">
          <button
            type="button"
            onClick={() => setActiveSection('NEWS')}
            className={`px-4 py-2 rounded-md text-xs sm:text-sm font-semibold transition-colors flex items-center gap-2 whitespace-nowrap cursor-pointer ${
              activeSection === 'NEWS'
                ? 'bg-white text-[#0F2C59] shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Megaphone className="w-4 h-4" />
            <span>1. ระบบลงประกาศประชาสัมพันธ์ (News & Announcements)</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveSection('OIT')}
            className={`px-4 py-2 rounded-md text-xs sm:text-sm font-semibold transition-colors flex items-center gap-2 whitespace-nowrap cursor-pointer ${
              activeSection === 'OIT'
                ? 'bg-white text-[#0F2C59] shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Scale className="w-4 h-4" />
            <span>2. ศูนย์ข้อมูลข่าวสาร พ.ร.บ. ข้อมูลข่าวสารฯ พ.ศ. 2540 (OIT)</span>
          </button>
        </div>
      </div>

      {/* ===================================================================== */}
      {/* TAB 1: ระบบลงประกาศประชาสัมพันธ์ (News & Announcements)               */}
      {/* ===================================================================== */}
      {activeSection === 'NEWS' && (
        <div className="space-y-5">
          {/* Filter Bar */}
          <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
              {NEWS_CATEGORY_TABS.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setNewsCategoryFilter(tab.id)}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                    newsCategoryFilter === tab.id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="relative w-full lg:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={newsSearch}
                onChange={(e) => setNewsSearch(e.target.value)}
                placeholder="ค้นหาหัวข้อข่าว เลขที่ประกาศ หน่วยงาน..."
                className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-[#0F2C59]"
              />
            </div>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="bg-white border border-slate-200 rounded-2xl overflow-hidden animate-pulse"
                >
                  <div className="aspect-video bg-slate-100" />
                  <div className="p-5 space-y-3">
                    <div className="h-3 bg-slate-100 rounded w-1/2" />
                    <div className="h-4 bg-slate-100 rounded w-5/6" />
                    <div className="h-3 bg-slate-100 rounded w-full" />
                  </div>
                </div>
              ))}
            </div>
          ) : filteredNews.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-3">
              <p className="text-sm font-semibold text-slate-700">
                ไม่พบข่าวประชาสัมพันธ์ที่ตรงกับเงื่อนไขการค้นหา
              </p>
              {canPublish && (
                <button
                  type="button"
                  onClick={() => setShowCreateNewsModal(true)}
                  className="px-4 py-2 rounded-lg bg-[#0F2C59] text-white text-xs font-semibold cursor-pointer"
                >
                  ลงประกาศประชาสัมพันธ์ใหม่
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
              {filteredNews.map((item) => {
                const resolvedCover = resolveNewsCoverImage(item.cover_image_url);
                return (
                  <article
                    key={item.id}
                    className="bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col justify-between transition-colors hover:border-slate-300"
                  >
                    <div>
                      {/* 16:9 Cover Image with Resilient Fallback */}
                      <div className="aspect-video w-full bg-slate-100 relative overflow-hidden border-b border-slate-100">
                        {resolvedCover ? (
                          <img
                            src={resolvedCover}
                            alt={item.title}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full bg-gradient-to-br from-slate-100 via-sky-50 to-slate-100 flex flex-col items-center justify-center p-4 text-center">
                            <Megaphone className="w-8 h-8 text-[#0F2C59]/40 mb-2" />
                            <span className="text-xs font-semibold text-slate-500">
                              {item.category_label}
                            </span>
                          </div>
                        )}
                      </div>

                      {/* Editorial Content */}
                      <div className="p-5 space-y-2.5">
                        <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-semibold text-[#0F2C59]">
                              {item.category_label}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="tabular-nums">{formatThaiDate(item.published_at)}</span>
                            {item.is_pinned && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-semibold text-amber-700">ปักหมุดหน้าแรก</span>
                              </>
                            )}
                          </div>
                        </div>

                        <h3 className="text-base font-bold text-slate-900 leading-snug line-clamp-2">
                          {item.title}
                        </h3>

                        <p className="text-xs text-slate-600 leading-relaxed line-clamp-3">
                          {item.summary}
                        </p>

                        <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500 tabular-nums">
                          <span className="truncate">{item.department_name}</span>
                          <span className="shrink-0">
                            เข้าชม {item.view_count.toLocaleString('th-TH')} · ดาวน์โหลด{' '}
                            {item.download_count.toLocaleString('th-TH')}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Action Footer */}
                    <div className="px-5 py-3.5 bg-slate-50/70 border-t border-slate-100 flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleOpenNewsDetail(item)}
                          className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:border-slate-300 text-slate-800 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5 text-[#0F2C59]" />
                          <span>อ่านรายละเอียด</span>
                        </button>

                        {item.pdf_file_name && (
                          <button
                            type="button"
                            onClick={() => handleDownloadNewsPdf(item)}
                            className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:border-slate-300 text-slate-700 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                            title={`ดาวน์โหลด ${item.pdf_file_name}`}
                          >
                            <FileDown className="w-3.5 h-3.5 text-emerald-700" />
                            <span>ไฟล์ PDF</span>
                          </button>
                        )}
                      </div>

                      {canPublish && (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleTogglePin(item)}
                            title={item.is_pinned ? 'ยกเลิกปักหมุดหน้าแรก' : 'ปักหมุดขึ้นหน้าแรก'}
                            className={`p-1.5 rounded-lg border text-xs transition-colors cursor-pointer ${
                              item.is_pinned
                                ? 'bg-amber-50 border-amber-200 text-amber-800 hover:bg-amber-100'
                                : 'bg-white border-slate-200 text-slate-500 hover:text-slate-900'
                            }`}
                          >
                            {item.is_pinned ? (
                              <PinOff className="w-3.5 h-3.5" />
                            ) : (
                              <Pin className="w-3.5 h-3.5" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteNews(item)}
                            title="ลบประกาศข่าว"
                            className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-500 hover:text-rose-700 hover:border-rose-200 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 2: ศูนย์ข้อมูลข่าวสารตาม พ.ร.บ. ข้อมูลข่าวสารของราชการ พ.ศ. 2540 */}
      {/* ===================================================================== */}
      {activeSection === 'OIT' && (
        <div className="space-y-5">
          {/* Category Filter + Legal Section Filter + Search */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
                {(
                  [
                    { id: 'ALL', label: `ทุกมาตรา (${oitList.length})` },
                    { id: 'SECTION_7', label: `มาตรา 7 (${section7Count})` },
                    { id: 'SECTION_9', label: `มาตรา 9 (${section9Count})` }
                  ] as const
                ).map((sec) => (
                  <button
                    key={sec.id}
                    type="button"
                    onClick={() => setOitSectionFilter(sec.id)}
                    className={`px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap tabular-nums transition-colors cursor-pointer ${
                      oitSectionFilter === sec.id
                        ? 'bg-white text-[#0F2C59] shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {sec.label}
                  </button>
                ))}
              </div>

              <div className="relative w-full lg:w-80">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={oitSearch}
                  onChange={(e) => setOitSearch(e.target.value)}
                  placeholder="ค้นหารหัส OIT ชื่อเอกสาร เลขที่หนังสือ..."
                  className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-[#0F2C59]"
                />
              </div>
            </div>

            {/* 5 Mandatory OIT Categories */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setOitCategoryFilter('ALL')}
                className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                  oitCategoryFilter === 'ALL'
                    ? 'bg-[#0F2C59] text-white border-[#0F2C59]'
                    : 'bg-slate-50 hover:bg-slate-100/80 text-slate-800 border-slate-200'
                }`}
              >
                <div className="text-xs font-bold">ทุกหมวดหมู่ OIT</div>
                <div
                  className={`text-xs mt-1 tabular-nums ${
                    oitCategoryFilter === 'ALL' ? 'text-sky-200' : 'text-slate-500'
                  }`}
                >
                  {oitList.length} เอกสาร
                </div>
              </button>

              {OIT_CATEGORY_META.map((cat) => {
                const active = oitCategoryFilter === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setOitCategoryFilter(cat.id)}
                    className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#0F2C59] text-white border-[#0F2C59]'
                        : 'bg-slate-50 hover:bg-slate-100/80 text-slate-800 border-slate-200'
                    }`}
                  >
                    <div className="text-xs font-bold leading-snug">{cat.shortLabel}</div>
                    <div
                      className={`text-[11px] mt-1 tabular-nums ${
                        active ? 'text-sky-200' : 'text-slate-500'
                      }`}
                    >
                      {oitCategoryCounts[cat.id] || 0} รายการ · {cat.sectionHint.split('·')[0]}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* High-Density Official OIT Table */}
          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
              <div className="text-sm font-bold text-slate-900">
                ทะเบียนเปิดเผยข้อมูลข่าวสารสาธารณะ ({filteredOit.length} รายการ)
              </div>
              <div className="text-xs text-slate-500">
                อ้างอิง พ.ร.บ. ข้อมูลข่าวสารของราชการ พ.ศ. 2540
              </div>
            </div>

            {filteredOit.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500">
                ไม่พบรายการข้อมูลสาธารณะตามเงื่อนไขที่เลือก
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                      <th className="py-3 px-4 w-24">รหัส / มาตรา</th>
                      <th className="py-3 px-4">รายการข้อมูลข่าวสารสาธารณะ</th>
                      <th className="py-3 px-4 w-44">หมวดหมู่</th>
                      <th className="py-3 px-4 w-44">หน่วยงานรับผิดชอบ</th>
                      <th className="py-3 px-4 w-28 text-right">เผยแพร่ / โหลด</th>
                      <th className="py-3 px-4 w-40 text-right">ดำเนินการ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {filteredOit.map((item) => (
                      <tr key={item.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-3.5 px-4 align-top tabular-nums">
                          <div className="font-mono font-bold text-[#0F2C59]">{item.oit_code}</div>
                          <div className="text-slate-500 mt-0.5">
                            {item.legal_section === 'SECTION_7' ? 'มาตรา 7' : 'มาตรา 9'}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 align-top">
                          <div className="font-semibold text-slate-900 text-sm leading-snug">
                            {item.title}
                          </div>
                          <p className="text-xs text-slate-600 mt-1 line-clamp-2">{item.summary}</p>
                          <div className="text-xs text-slate-500 mt-1.5 tabular-nums">
                            เลขที่ {item.document_no} · ปีงบประมาณ {item.fiscal_year} · ไฟล์{' '}
                            {item.pdf_file_name} ({item.pdf_size_label})
                          </div>
                        </td>
                        <td className="py-3.5 px-4 align-top text-slate-700 font-medium">
                          {item.category_label}
                        </td>
                        <td className="py-3.5 px-4 align-top text-slate-600">
                          {item.responsible_unit}
                        </td>
                        <td className="py-3.5 px-4 align-top text-right tabular-nums text-slate-600">
                          <div>{formatThaiDate(item.published_at)}</div>
                          <div className="text-slate-500 mt-0.5">
                            {item.download_count.toLocaleString('th-TH')} ครั้ง
                          </div>
                        </td>
                        <td className="py-3.5 px-4 align-top text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => setSelectedOit(item)}
                              title="ดูรายละเอียดเอกสาร"
                              className="p-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 cursor-pointer"
                            >
                              <BookOpen className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDownloadOitPdf(item)}
                              title="ดาวน์โหลดเอกสาร PDF"
                              className="px-2.5 py-2 rounded-lg bg-[#0F2C59] hover:bg-[#193d75] text-white font-semibold flex items-center gap-1 whitespace-nowrap cursor-pointer"
                            >
                              <FileDown className="w-3.5 h-3.5" />
                              <span>โหลด</span>
                            </button>
                            {canPublish && (
                              <button
                                type="button"
                                onClick={() => handleDeleteOit(item)}
                                title="ลบรายการ"
                                className="p-2 rounded-lg border border-slate-200 bg-white hover:border-rose-200 hover:text-rose-700 text-slate-500 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODAL 1: อ่านรายละเอียดข่าวประชาสัมพันธ์                              */}
      {/* ===================================================================== */}
      {selectedNews && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
          onClick={() => setSelectedNews(null)}
        >
          <div
            className="bg-white border border-slate-200 rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            {resolveNewsCoverImage(selectedNews.cover_image_url) && (
              <div className="aspect-video w-full bg-slate-100 overflow-hidden border-b border-slate-200">
                <img
                  src={resolveNewsCoverImage(selectedNews.cover_image_url) || ''}
                  alt={selectedNews.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            )}

            <div className="p-6 space-y-4">
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-1">
                  <div className="text-xs text-slate-500 tabular-nums">
                    {selectedNews.category_label} · {selectedNews.news_code} · เผยแพร่{' '}
                    {formatThaiDate(selectedNews.published_at)}
                    {selectedNews.is_pinned ? ' · ปักหมุดหน้าแรก' : ''}
                  </div>
                  <h2 className="text-lg sm:text-xl font-bold text-slate-900 leading-snug">
                    {selectedNews.title}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedNews(null)}
                  className="p-2 rounded-lg border border-slate-200 text-slate-500 hover:text-slate-900 cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="text-xs text-slate-600 pb-3 border-b border-slate-100 flex flex-wrap gap-x-4 gap-y-1">
                <span>หน่วยงาน: {selectedNews.department_name}</span>
                <span>ผู้ประกาศ: {selectedNews.author_name}</span>
                {selectedNews.doc_ref_no && <span>อ้างอิง: {selectedNews.doc_ref_no}</span>}
              </div>

              <div className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                {selectedNews.content}
              </div>

              {selectedNews.pdf_file_name && (
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <FileText className="w-5 h-5 text-[#0F2C59] shrink-0" />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-900 truncate">
                        {selectedNews.pdf_file_name}
                      </div>
                      <div className="text-xs text-slate-500 tabular-nums">
                        เอกสารแนบประกาศ · ขนาด {selectedNews.pdf_size_label || 'เอกสารราชการ'}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDownloadNewsPdf(selectedNews)}
                    className="px-4 py-2 rounded-lg bg-[#0F2C59] hover:bg-[#193d75] text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer shrink-0"
                  >
                    <FileDown className="w-4 h-4" />
                    <span>ดาวน์โหลดเอกสารแนบ</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODAL 2: อ่านรายละเอียดเอกสาร OIT                                    */}
      {/* ===================================================================== */}
      {selectedOit && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
          onClick={() => setSelectedOit(null)}
        >
          <div
            className="bg-white border border-slate-200 rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1">
                <div className="text-xs text-slate-500 tabular-nums">
                  รหัส {selectedOit.oit_code} · {selectedOit.legal_section_label} · ปีงบประมาณ{' '}
                  {selectedOit.fiscal_year}
                </div>
                <h2 className="text-lg font-bold text-slate-900 leading-snug">
                  {selectedOit.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOit(null)}
                className="p-2 rounded-lg border border-slate-200 text-slate-500 hover:text-slate-900 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs">
              <div>
                <div className="text-slate-500">หมวดหมู่การเปิดเผยข้อมูล</div>
                <div className="font-semibold text-slate-900 mt-0.5">{selectedOit.category_label}</div>
              </div>
              <div>
                <div className="text-slate-500">เลขที่หนังสือ / เอกสาร</div>
                <div className="font-semibold text-slate-900 mt-0.5 tabular-nums">
                  {selectedOit.document_no}
                </div>
              </div>
              <div>
                <div className="text-slate-500">หน่วยงานรับผิดชอบ</div>
                <div className="font-semibold text-slate-900 mt-0.5">
                  {selectedOit.responsible_unit}
                </div>
              </div>
              <div>
                <div className="text-slate-500">วันที่เผยแพร่</div>
                <div className="font-semibold text-slate-900 mt-0.5 tabular-nums">
                  {formatThaiDate(selectedOit.published_at)}
                </div>
              </div>
            </div>

            <p className="text-sm text-slate-700 leading-relaxed">{selectedOit.summary}</p>

            <div className="flex items-center justify-between gap-3 pt-3 border-t border-slate-100 flex-wrap">
              {selectedOit.external_url ? (
                <a
                  href={selectedOit.external_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs font-semibold text-[#0F2C59] hover:underline flex items-center gap-1"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>เปิดระบบจัดซื้อจัดจ้างภาครัฐ (E-GP)</span>
                </a>
              ) : (
                <span className="text-xs text-slate-500 tabular-nums">
                  ยอดดาวน์โหลด {selectedOit.download_count.toLocaleString('th-TH')} ครั้ง
                </span>
              )}

              <button
                type="button"
                onClick={() => handleDownloadOitPdf(selectedOit)}
                className="px-4 py-2 rounded-lg bg-[#0F2C59] hover:bg-[#193d75] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <FileDown className="w-4 h-4" />
                <span>ดาวน์โหลดไฟล์ {selectedOit.pdf_file_name}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODAL 3: สร้างประกาศประชาสัมพันธ์ใหม่ (Staff / Admin)                  */}
      {/* ===================================================================== */}
      {showCreateNewsModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
          onClick={() => setShowCreateNewsModal(false)}
        >
          <div
            className="bg-white border border-slate-200 rounded-2xl max-w-2xl w-full max-h-[92vh] overflow-y-auto p-6 space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h2 className="text-lg font-bold text-slate-900">ลงประกาศประชาสัมพันธ์ใหม่</h2>
                <p className="text-xs text-slate-500">
                  รองรับการแทรกรูปภาพหน้าปก แนบไฟล์ PDF และปักหมุดขึ้นหน้าแรกอัตโนมัติ
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowCreateNewsModal(false)}
                className="p-2 rounded-lg border border-slate-200 text-slate-500 hover:text-slate-900 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateNewsSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    ประเภทประกาศ
                  </label>
                  <select
                    value={newsCategory}
                    onChange={(e) => setNewsCategory(e.target.value as NewsCategory)}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 bg-white focus:outline-none focus:border-[#0F2C59]"
                  >
                    <option value="ADMISSION">ประกาศรับสมัครเรียน</option>
                    <option value="ACTIVITY">ข่าวสารและกิจกรรมวิทยาลัยฯ</option>
                    <option value="ORDER">คำสั่งและประกาศวิทยาลัยฯ</option>
                    <option value="GENERAL">ประชาสัมพันธ์ทั่วไป</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    เลขที่ประกาศ / เลขที่คำสั่ง (ถ้ามี)
                  </label>
                  <input
                    type="text"
                    value={newsDocRef}
                    onChange={(e) => setNewsDocRef(e.target.value)}
                    placeholder="เช่น ประกาศ วอท.ตากสินระยอง ที่ 15/2569"
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 focus:outline-none focus:border-[#0F2C59]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  หัวข้อข่าวประชาสัมพันธ์ *
                </label>
                <input
                  type="text"
                  required
                  value={newsTitle}
                  onChange={(e) => setNewsTitle(e.target.value)}
                  placeholder="ระบุหัวข้อข่าว กิจกรรม ประกาศรับสมัครเรียน หรือคำสั่งวิทยาลัยฯ"
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 focus:outline-none focus:border-[#0F2C59]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  ข้อความสรุปย่อ (แสดงบนการ์ดข่าวหน้าแรก)
                </label>
                <input
                  type="text"
                  value={newsSummary}
                  onChange={(e) => setNewsSummary(e.target.value)}
                  placeholder="สรุปใจความสำคัญ 1–2 บรรทัด"
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 focus:outline-none focus:border-[#0F2C59]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  รายละเอียดข่าวประชาสัมพันธ์ *
                </label>
                <textarea
                  rows={4}
                  required
                  value={newsContent}
                  onChange={(e) => setNewsContent(e.target.value)}
                  placeholder="รายละเอียดเนื้อหาข่าว กำหนดการ สถานที่ หรือเงื่อนไขการรับสมัคร..."
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 focus:outline-none focus:border-[#0F2C59]"
                />
              </div>

              {/* Cover Image Upload or Preset */}
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="text-xs font-semibold text-slate-800 flex items-center gap-1.5">
                    <ImageIcon className="w-4 h-4 text-[#0F2C59]" />
                    <span>รูปภาพประกอบข่าว</span>
                  </div>
                  <label className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:border-slate-300 text-xs font-semibold text-slate-700 flex items-center gap-1.5 cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    <span>อัปโหลดรูปภาพใหม่</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleCoverFileChange}
                      className="hidden"
                    />
                  </label>
                </div>

                <div className="flex items-center gap-2 flex-wrap text-xs">
                  {(
                    [
                      { id: 'preset:admission', label: 'ภาพอาคารวิทยาลัยฯ' },
                      { id: 'preset:workshop', label: 'ภาพห้องปฏิบัติการวิชาชีพ' },
                      { id: 'preset:ceremony', label: 'ภาพหอประชุม/พิธีลงนาม' }
                    ] as const
                  ).map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => {
                        setNewsCoverUrl(preset.id);
                        setNewsCoverFileName('');
                      }}
                      className={`px-2.5 py-1 rounded-md border cursor-pointer ${
                        newsCoverUrl === preset.id
                          ? 'bg-[#0F2C59] text-white border-[#0F2C59]'
                          : 'bg-white text-slate-600 border-slate-200'
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                  {newsCoverFileName && (
                    <span className="text-emerald-700 font-semibold">
                      อัปโหลดแล้ว: {newsCoverFileName}
                    </span>
                  )}
                </div>
              </div>

              {/* PDF Attachment Upload */}
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <div className="text-xs font-semibold text-slate-800 flex items-center gap-1.5">
                    <FileText className="w-4 h-4 text-emerald-700" />
                    <span>แนบไฟล์เอกสาร PDF ประกาศ/คำสั่ง (ไม่เกิน 4 MB)</span>
                  </div>
                  <div className="text-xs text-slate-500">
                    {newsPdfName ? `${newsPdfName} (${newsPdfSize})` : 'ยังไม่ได้เลือกไฟล์ PDF แนบ'}
                  </div>
                </div>
                <label className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:border-slate-300 text-xs font-semibold text-slate-700 flex items-center gap-1.5 cursor-pointer self-start sm:self-center shrink-0">
                  <Upload className="w-3.5 h-3.5" />
                  <span>เลือกไฟล์ PDF</span>
                  <input
                    type="file"
                    accept="application/pdf,.pdf"
                    onChange={(e) => handlePdfFileChange(e, 'NEWS')}
                    className="hidden"
                  />
                </label>
              </div>

              {/* Pin to Home Toggle */}
              <label className="flex items-center gap-2.5 p-3.5 rounded-xl border border-slate-200 bg-white cursor-pointer">
                <input
                  type="checkbox"
                  checked={newsPinned}
                  onChange={(e) => setNewsPinned(e.target.checked)}
                  className="w-4 h-4 accent-[#0F2C59]"
                />
                <div>
                  <div className="text-xs font-bold text-slate-900">
                    ปักหมุดข่าวสำคัญขึ้นหน้าแรก (Pin to Home)
                  </div>
                  <div className="text-xs text-slate-500">
                    แสดงข่าวนี้บนหน้าแรกก่อนเข้าสู่ระบบ และหน้าหลักพื้นที่ปฏิบัติงานทันที
                  </div>
                </div>
              </label>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowCreateNewsModal(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={submittingNews}
                  className="px-5 py-2 rounded-lg bg-[#0F2C59] hover:bg-[#193d75] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                >
                  {submittingNews ? 'กำลังบันทึกประกาศ...' : 'เผยแพร่ประกาศประชาสัมพันธ์'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODAL 4: เผยแพร่เอกสาร OIT ใหม่ (Staff / Admin)                        */}
      {/* ===================================================================== */}
      {showCreateOitModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
          onClick={() => setShowCreateOitModal(false)}
        >
          <div
            className="bg-white border border-slate-200 rounded-2xl max-w-2xl w-full max-h-[92vh] overflow-y-auto p-6 space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  เผยแพร่ข้อมูลสาธารณะ (OIT / พ.ร.บ. ข้อมูลข่าวสารฯ)
                </h2>
                <p className="text-xs text-slate-500">
                  จัดหมวดหมู่ตามมาตรา 7 หรือมาตรา 9 เพื่อความโปร่งใสและตรวจสอบได้
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowCreateOitModal(false)}
                className="p-2 rounded-lg border border-slate-200 text-slate-500 hover:text-slate-900 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateOitSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    รหัสตัวชี้วัด OIT
                  </label>
                  <input
                    type="text"
                    value={oitCode}
                    onChange={(e) => setOitCode(e.target.value)}
                    placeholder="เช่น O17, O23"
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 font-mono focus:outline-none focus:border-[#0F2C59]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    มาตราตาม พ.ร.บ. 2540
                  </label>
                  <select
                    value={oitLegalSection}
                    onChange={(e) => setOitLegalSection(e.target.value as OitLegalSection)}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 bg-white focus:outline-none focus:border-[#0F2C59]"
                  >
                    <option value="SECTION_7">มาตรา 7 (โครงสร้าง/อำนาจหน้าที่/กฎ)</option>
                    <option value="SECTION_9">มาตรา 9 (แผน/งบ/E-GP/รายงานผล)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    ปีงบประมาณ
                  </label>
                  <input
                    type="text"
                    value={oitFiscalYear}
                    onChange={(e) => setOitFiscalYear(e.target.value)}
                    placeholder="2569"
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 font-mono focus:outline-none focus:border-[#0F2C59]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    หมวดหมู่การเปิดเผยข้อมูล
                  </label>
                  <select
                    value={oitCategory}
                    onChange={(e) => setOitCategory(e.target.value as OitCategory)}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 bg-white focus:outline-none focus:border-[#0F2C59]"
                  >
                    {OIT_CATEGORY_META.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    เลขที่เอกสาร / ประกาศ
                  </label>
                  <input
                    type="text"
                    value={oitDocNo}
                    onChange={(e) => setOitDocNo(e.target.value)}
                    placeholder="เช่น พด. 025/2569"
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 focus:outline-none focus:border-[#0F2C59]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  ชื่อเรื่อง / เอกสารเปิดเผยข้อมูลสาธารณะ *
                </label>
                <input
                  type="text"
                  required
                  value={oitTitle}
                  onChange={(e) => setOitTitle(e.target.value)}
                  placeholder="ระบุชื่อประกาศ แผนงาน งบประมาณ หรือรายงานผล"
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 focus:outline-none focus:border-[#0F2C59]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    หน่วยงานรับผิดชอบ
                  </label>
                  <input
                    type="text"
                    value={oitUnit}
                    onChange={(e) => setOitUnit(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 focus:outline-none focus:border-[#0F2C59]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    ลิงก์ภายนอก / ระบบ E-GP (ถ้ามี)
                  </label>
                  <input
                    type="url"
                    value={oitExternalUrl}
                    onChange={(e) => setOitExternalUrl(e.target.value)}
                    placeholder="https://process3.gprocurement.go.th"
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 focus:outline-none focus:border-[#0F2C59]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  สรุปรายละเอียดข้อมูลสาธารณะ
                </label>
                <textarea
                  rows={3}
                  value={oitSummary}
                  onChange={(e) => setOitSummary(e.target.value)}
                  placeholder="ระบุสาระสำคัญของเอกสารเพื่อความชัดเจนในการตรวจสอบของประชาชน"
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 focus:outline-none focus:border-[#0F2C59]"
                />
              </div>

              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-semibold text-slate-800">
                    แนบไฟล์เอกสาร PDF ต้นฉบับ (ไม่เกิน 4 MB)
                  </div>
                  <div className="text-xs text-slate-500">
                    {oitPdfName ? `${oitPdfName} (${oitPdfSize})` : 'ไม่แนบไฟล์ระบบจะสร้างเอกสารมาตรฐานให้อัตโนมัติ'}
                  </div>
                </div>
                <label className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:border-slate-300 text-xs font-semibold text-slate-700 flex items-center gap-1.5 cursor-pointer self-start sm:self-center shrink-0">
                  <Upload className="w-3.5 h-3.5" />
                  <span>เลือกไฟล์ PDF</span>
                  <input
                    type="file"
                    accept="application/pdf,.pdf"
                    onChange={(e) => handlePdfFileChange(e, 'OIT')}
                    className="hidden"
                  />
                </label>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowCreateOitModal(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={submittingOit}
                  className="px-5 py-2 rounded-lg bg-[#0F2C59] hover:bg-[#193d75] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                >
                  {submittingOit ? 'กำลังเผยแพร่...' : 'เผยแพร่ข้อมูลสู่ศูนย์ OIT'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
