/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * โมดูล: ศูนย์ดาวน์โหลดแบบฟอร์มเอกสาร (Document & Form Center)
 * คลังจัดเก็บไฟล์แบบฟอร์มราชการแยกตาม 4 หมวดหมู่:
 * 1) แบบฟอร์มงานบุคคล / ใบลา
 * 2) แบบฟอร์มงานพัสดุ / ใบเบิก
 * 3) แบบฟอร์มโครงการ / การเงิน
 * 4) แบบฟอร์มงานวิชาการ / ทะเบียน
 * พร้อมช่องค้นหาและปุ่มกดดาวน์โหลดทันที (รองรับอัปโหลดแบบฟอร์มเพิ่มสำหรับแอดมิน/หัวหน้ากลุ่มงาน)
 */

import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  FileDown,
  FileText,
  Search,
  RefreshCw,
  Upload,
  Trash2,
  FolderOpen,
  Edit3,
  X
} from 'lucide-react';
import type { EnrichedAuthUser } from '../../App.tsx';

type DocumentFormCategory =
  | 'HR_LEAVE'
  | 'PROCUREMENT'
  | 'PROJECT_FINANCE'
  | 'ACADEMIC_REGISTRAR';

interface OfficialFormDocument {
  id: string;
  form_code: string;
  category: DocumentFormCategory;
  category_label: string;
  title: string;
  description: string;
  file_type: 'DOCX' | 'PDF' | 'XLSX';
  file_name: string;
  mime_type: string;
  file_size_label: string;
  department_owner: string;
  download_count: number;
  data_url?: string | null;
  template_fields?: string[];
  updated_at: string;
}

interface DocumentFormCenterViewProps {
  currentUser: EnrichedAuthUser;
  onShowToast: (msg: string, type?: 'success' | 'error') => void;
}

const CATEGORY_TABS: { id: 'ALL' | DocumentFormCategory; label: string }[] = [
  { id: 'ALL', label: 'ทั้งหมด' },
  { id: 'HR_LEAVE', label: 'แบบฟอร์มงานบุคคล / ใบลา' },
  { id: 'PROCUREMENT', label: 'แบบฟอร์มงานพัสดุ / ใบเบิก' },
  { id: 'PROJECT_FINANCE', label: 'แบบฟอร์มโครงการ / การเงิน' },
  { id: 'ACADEMIC_REGISTRAR', label: 'แบบฟอร์มงานวิชาการ / ทะเบียน' }
];

function buildOfficialThaiDocBlob(doc: OfficialFormDocument): Blob {
  const fieldsHtml = (doc.template_fields || [])
    .map(
      (f, idx) =>
        `<tr><td style="border:1px solid #444;padding:8px;width:35%;font-weight:bold;background:#f8fafc;">${idx + 1}. ${f}</td><td style="border:1px solid #444;padding:8px;height:36px;">....................................................................................................</td></tr>`
    )
    .join('');

  const html = `<!DOCTYPE html>
<html lang="th">
<head>
<meta charset="UTF-8" />
<title>${doc.title}</title>
</head>
<body style="font-family:'TH SarabunPSK','Sarabun',sans-serif;font-size:16pt;line-height:1.5;color:#111;margin:32px;">
  <div style="text-align:center;border-bottom:2px solid #111;padding-bottom:12px;margin-bottom:20px;">
    <div style="font-size:18pt;font-weight:bold;">วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง องค์การบริหารส่วนจังหวัดระยอง</div>
    <div style="font-size:16pt;font-weight:bold;margin-top:4px;">${doc.title}</div>
    <div style="font-size:13pt;color:#444;">รหัสแบบฟอร์ม: ${doc.form_code} | หน่วยงานเจ้าของเรื่อง: ${doc.department_owner}</div>
  </div>
  <p style="text-align:right;">วันที่ ........ เดือน ............................ พ.ศ. 2569</p>
  <p><strong>เรื่อง</strong> ${doc.title}</p>
  <p><strong>เรียน</strong> ผู้อำนวยการวิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง</p>
  <p style="text-indent:48px;">${doc.description}</p>
  <table style="width:100%;border-collapse:collapse;margin-top:16px;font-size:14pt;">
    <tbody>${fieldsHtml}</tbody>
  </table>
  <p style="margin-top:24px;text-indent:48px;">จึงเรียนมาเพื่อโปรดพิจารณาอนุญาต / อนุมัติ</p>
  <table style="width:100%;margin-top:48px;text-align:center;font-size:15pt;">
    <tr>
      <td style="width:50%;">
        ลงชื่อ .......................................................<br/>
        (.......................................................)<br/>
        ผู้ยื่นคำร้อง / ผู้ขอเบิก
      </td>
      <td style="width:50%;">
        ลงชื่อ .......................................................<br/>
        (.......................................................)<br/>
        หัวหน้ากลุ่มงาน / ผู้อนุมัติ
      </td>
    </tr>
  </table>
</body>
</html>`;

  return new Blob(['\ufeff', html], { type: 'application/msword;charset=utf-8' });
}

export const DocumentFormCenterView: React.FC<DocumentFormCenterViewProps> = ({
  onShowToast
}) => {
  // ===== React Hooks strictly at top level =====
  const [documents, setDocuments] = useState<OfficialFormDocument[]>([]);
  const [canUpload, setCanUpload] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [activeCategory, setActiveCategory] = useState<'ALL' | DocumentFormCategory>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [editingDoc, setEditingDoc] = useState<OfficialFormDocument | null>(null);

  // Upload / Edit form state
  const [upCategory, setUpCategory] = useState<DocumentFormCategory>('HR_LEAVE');
  const [upTitle, setUpTitle] = useState('');
  const [upDesc, setUpDesc] = useState('');
  const [upDeptOwner, setUpDeptOwner] = useState('กลุ่มงานบริหารทรัพยากร');
  const [upTemplateFieldsText, setUpTemplateFieldsText] = useState('');
  const [upFileName, setUpFileName] = useState('');
  const [upMimeType, setUpMimeType] = useState('application/msword');
  const [upSizeLabel, setUpSizeLabel] = useState('64 KB');
  const [upDataUrl, setUpDataUrl] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const fetchDocuments = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/college-services/documents', { credentials: 'include' });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'ไม่สามารถโหลดคลังแบบฟอร์มเอกสารได้');
      }
      setDocuments(json.data?.documents || []);
      setCanUpload(Boolean(json.data?.can_upload));
    } catch (err: any) {
      onShowToast(err?.message || 'เกิดข้อผิดพลาดในการโหลดคลังแบบฟอร์มเอกสาร', 'error');
    } finally {
      setLoading(false);
    }
  }, [onShowToast]);

  useEffect(() => {
    fetchDocuments();
  }, [fetchDocuments]);

  const categoryCounts = useMemo(() => {
    const counts: Record<'ALL' | DocumentFormCategory, number> = {
      ALL: documents.length,
      HR_LEAVE: 0,
      PROCUREMENT: 0,
      PROJECT_FINANCE: 0,
      ACADEMIC_REGISTRAR: 0
    };
    for (const d of documents) {
      counts[d.category] = (counts[d.category] || 0) + 1;
    }
    return counts;
  }, [documents]);

  const filteredDocuments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return documents.filter((d) => {
      if (activeCategory !== 'ALL' && d.category !== activeCategory) return false;
      if (!q) return true;
      return (
        d.title.toLowerCase().includes(q) ||
        d.form_code.toLowerCase().includes(q) ||
        d.description.toLowerCase().includes(q) ||
        d.department_owner.toLowerCase().includes(q)
      );
    });
  }, [documents, activeCategory, searchQuery]);

  const handleDownloadNow = useCallback(
    async (doc: OfficialFormDocument) => {
      try {
        // Trigger real immediate file download
        const link = document.createElement('a');
        if (doc.data_url) {
          link.href = doc.data_url;
          link.download = doc.file_name;
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
        } else {
          const blob = buildOfficialThaiDocBlob(doc);
          const url = URL.createObjectURL(blob);
          link.href = url;
          link.download = doc.file_name;
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
          setTimeout(() => URL.revokeObjectURL(url), 1000);
        }

        // Increment download count in PostgreSQL
        const res = await fetch(`/api/college-services/documents/${doc.id}/download`, {
          method: 'POST',
          credentials: 'include'
        });
        const json = await res.json();
        if (res.ok && json.success && json.data) {
          setDocuments((prev) => prev.map((item) => (item.id === doc.id ? json.data : item)));
        }
        onShowToast(`กำลังดาวน์โหลด "${doc.file_name}" เรียบร้อยแล้ว`, 'success');
      } catch {
        onShowToast('ไม่สามารถดาวน์โหลดไฟล์ได้ในขณะนี้', 'error');
      }
    },
    [onShowToast]
  );

  const handleSelectUploadFile = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;
      if (file.size > 3 * 1024 * 1024) {
        onShowToast('ขนาดไฟล์แบบฟอร์มต้องไม่เกิน 3 MB', 'error');
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setUpDataUrl(reader.result);
          setUpFileName(file.name);
          setUpMimeType(file.type || 'application/octet-stream');
          setUpSizeLabel(
            file.size >= 1_000_000
              ? `${(file.size / 1_000_000).toFixed(2)} MB`
              : `${Math.max(1, Math.round(file.size / 1024))} KB`
          );
          setUpTitle((prev) => prev || file.name.replace(/\.[^.]+$/, ''));
        }
      };
      reader.readAsDataURL(file);
    },
    [onShowToast]
  );

  const handleOpenCreateModal = useCallback(() => {
    setEditingDoc(null);
    setUpCategory('HR_LEAVE');
    setUpTitle('');
    setUpDesc('');
    setUpDeptOwner('กลุ่มงานบริหารทรัพยากร');
    setUpTemplateFieldsText('');
    setUpFileName('');
    setUpMimeType('application/msword');
    setUpSizeLabel('64 KB');
    setUpDataUrl(null);
    setShowUploadModal(true);
  }, []);

  const handleOpenEditModal = useCallback((doc: OfficialFormDocument) => {
    setEditingDoc(doc);
    setUpCategory(doc.category);
    setUpTitle(doc.title);
    setUpDesc(doc.description || '');
    setUpDeptOwner(doc.department_owner || 'กลุ่มงานบริหารทรัพยากร');
    setUpTemplateFieldsText((doc.template_fields || []).join('\n'));
    setUpFileName(doc.file_name || '');
    setUpMimeType(doc.mime_type || 'application/msword');
    setUpSizeLabel(doc.file_size_label || '64 KB');
    setUpDataUrl(null);
    setShowUploadModal(true);
  }, []);

  const handleUploadForm = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      setSubmitting(true);
      try {
        const parsedFields = upTemplateFieldsText
          .split('\n')
          .map((line) => line.trim())
          .filter(Boolean);

        if (editingDoc) {
          const res = await fetch(`/api/college-services/documents/${editingDoc.id}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({
              category: upCategory,
              title: upTitle,
              description: upDesc,
              department_owner: upDeptOwner,
              ...(parsedFields.length > 0 ? { template_fields: parsedFields } : {}),
              ...(upDataUrl
                ? {
                    file_name: upFileName || editingDoc.file_name,
                    mime_type: upMimeType,
                    file_size_label: upSizeLabel,
                    data_url: upDataUrl
                  }
                : {})
            })
          });
          const json = await res.json();
          if (!res.ok || !json.success) {
            throw new Error(json.error || 'ไม่สามารถแก้ไขแบบฟอร์มเอกสารได้');
          }
          onShowToast(json.message || 'อัปเดตแบบฟอร์มเอกสารเรียบร้อยแล้ว', 'success');
        } else {
          const res = await fetch('/api/college-services/documents', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({
              category: upCategory,
              title: upTitle,
              description: upDesc,
              department_owner: upDeptOwner,
              file_name: upFileName || `${upTitle.slice(0, 40)}.doc`,
              mime_type: upMimeType,
              file_size_label: upSizeLabel,
              data_url: upDataUrl
            })
          });
          const json = await res.json();
          if (!res.ok || !json.success) {
            throw new Error(json.error || 'ไม่สามารถเพิ่มแบบฟอร์มเอกสารได้');
          }
          onShowToast(json.message || 'เพิ่มแบบฟอร์มเอกสารเรียบร้อยแล้ว', 'success');
        }

        setEditingDoc(null);
        setUpTitle('');
        setUpDesc('');
        setUpTemplateFieldsText('');
        setUpFileName('');
        setUpDataUrl(null);
        setShowUploadModal(false);
        await fetchDocuments();
      } catch (err: any) {
        onShowToast(err?.message || 'เกิดข้อผิดพลาดในการบันทึกแบบฟอร์ม', 'error');
      } finally {
        setSubmitting(false);
      }
    },
    [
      editingDoc,
      upCategory,
      upTitle,
      upDesc,
      upDeptOwner,
      upTemplateFieldsText,
      upFileName,
      upMimeType,
      upSizeLabel,
      upDataUrl,
      fetchDocuments,
      onShowToast
    ]
  );

  const handleDeleteForm = useCallback(
    async (docId: string) => {
      try {
        const res = await fetch(`/api/college-services/documents/${docId}`, {
          method: 'DELETE',
          credentials: 'include'
        });
        const json = await res.json();
        if (!res.ok || !json.success) {
          throw new Error(json.error || 'ไม่สามารถลบแบบฟอร์มได้');
        }
        onShowToast('ลบแบบฟอร์มเอกสารเรียบร้อยแล้ว', 'success');
        await fetchDocuments();
      } catch (err: any) {
        onShowToast(err?.message || 'เกิดข้อผิดพลาดในการลบแบบฟอร์ม', 'error');
      }
    },
    [fetchDocuments, onShowToast]
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <p className="text-xs font-medium text-slate-500">
            บริการกลางและสื่อสารองค์กร · คลังแบบฟอร์มมาตรฐานราชการวิทยาลัยฯ
          </p>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight mt-1">
            ศูนย์ดาวน์โหลดแบบฟอร์มเอกสาร (Document &amp; Form Center)
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            ค้นหาและดาวน์โหลดแบบฟอร์มราชการแยกตามหมวดหมู่ งานบุคคล/ใบลา งานพัสดุ/ใบเบิก งานโครงการ/การเงิน และงานวิชาการ/ทะเบียน
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={fetchDocuments}
            disabled={loading}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-200 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50 cursor-pointer whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            รีเฟรช
          </button>
          {canUpload && (
            <button
              type="button"
              onClick={handleOpenCreateModal}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Upload className="w-4 h-4" />
              เพิ่มแบบฟอร์มใหม่
            </button>
          )}
        </div>
      </div>

      {/* Category Filter Strip + Search */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {CATEGORY_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveCategory(tab.id)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  activeCategory === tab.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}{' '}
                <span className="tabular-nums text-slate-400">({categoryCounts[tab.id]})</span>
              </button>
            ))}
          </div>

          <div className="relative shrink-0">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ค้นหาชื่อแบบฟอร์ม, รหัสเอกสาร, หน่วยงาน..."
              className="pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 text-xs text-slate-800 w-full xl:w-64 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
            />
          </div>
        </div>

        {/* Forms List Table */}
        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-16 bg-slate-100 rounded-lg animate-pulse" />
            ))}
          </div>
        ) : filteredDocuments.length === 0 ? (
          <div className="py-12 text-center">
            <FolderOpen className="w-8 h-8 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-semibold text-slate-700">ไม่พบแบบฟอร์มเอกสารที่ตรงกับคำค้นหา</p>
            <p className="text-xs text-slate-500 mt-1">ลองเปลี่ยนหมวดหมู่หรือล้างคำค้นหา</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold text-slate-500">
                  <th className="py-3 px-4 whitespace-nowrap">รหัสแบบฟอร์ม</th>
                  <th className="py-3 px-4">ชื่อแบบฟอร์มราชการและรายละเอียด</th>
                  <th className="py-3 px-4 whitespace-nowrap">หมวดหมู่ / เจ้าของเรื่อง</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">ไฟล์ / ยอดดาวน์โหลด</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">ดาวน์โหลด</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredDocuments.map((doc) => (
                  <tr key={doc.id} className="hover:bg-slate-50/60">
                    <td className="py-3.5 px-4 align-top font-mono font-bold text-slate-700 whitespace-nowrap">
                      {doc.form_code}
                    </td>
                    <td className="py-3.5 px-4 align-top">
                      <div className="flex items-start gap-2">
                        <FileText className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                        <div>
                          <div className="font-bold text-slate-900">{doc.title}</div>
                          <div className="text-slate-600 mt-0.5 leading-relaxed">{doc.description}</div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 align-top whitespace-nowrap">
                      <div className="font-semibold text-emerald-800">{doc.category_label}</div>
                      <div className="text-slate-500 mt-0.5">{doc.department_owner}</div>
                    </td>
                    <td className="py-3.5 px-4 align-top text-right whitespace-nowrap tabular-nums">
                      <div className="font-mono font-semibold text-slate-700">
                        {doc.file_type} · {doc.file_size_label}
                      </div>
                      <div className="text-slate-500 mt-0.5">{doc.download_count.toLocaleString('th-TH')} ครั้ง</div>
                    </td>
                    <td className="py-3.5 px-4 align-top text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleDownloadNow(doc)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <FileDown className="w-3.5 h-3.5" /> ดาวน์โหลดทันที
                        </button>
                        {canUpload && (
                          <button
                            type="button"
                            onClick={() => handleOpenEditModal(doc)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-amber-50 hover:border-amber-300 hover:text-amber-800 text-xs font-semibold cursor-pointer whitespace-nowrap"
                            title="แก้ไข / อัปเดตแบบฟอร์ม"
                          >
                            <Edit3 className="w-3.5 h-3.5" /> แก้ไข
                          </button>
                        )}
                        {canUpload && doc.id.startsWith('frm-17') && (
                          <button
                            type="button"
                            onClick={() => handleDeleteForm(doc.id)}
                            className="p-1.5 rounded-lg border border-slate-200 text-slate-400 hover:text-rose-600 cursor-pointer"
                            title="ลบแบบฟอร์ม"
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
      </section>

      {/* Upload / Edit Official Form Modal */}
      {showUploadModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-lg shadow-xl my-8">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  {editingDoc
                    ? `แก้ไข / อัปเดตแบบฟอร์ม (${editingDoc.form_code})`
                    : 'เพิ่มแบบฟอร์มเอกสารเข้าคลังกลาง'}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {editingDoc
                    ? 'ปรับปรุงข้อมูลแบบฟอร์ม ช่องกรอกมาตรฐาน หรืออัปโหลดไฟล์เวอร์ชันใหม่แทนที่ไฟล์เดิม'
                    : 'อัปโหลดไฟล์แบบฟอร์มราชการ (PDF, DOCX, XLSX) ให้บุคลากรดาวน์โหลดได้ทันที'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowUploadModal(false);
                  setEditingDoc(null);
                }}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleUploadForm} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">หมวดหมู่แบบฟอร์ม *</label>
                <select
                  required
                  value={upCategory}
                  onChange={(e) => setUpCategory(e.target.value as DocumentFormCategory)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-900"
                >
                  <option value="HR_LEAVE">1. แบบฟอร์มงานบุคคล / ใบลา</option>
                  <option value="PROCUREMENT">2. แบบฟอร์มงานพัสดุ / ใบเบิก</option>
                  <option value="PROJECT_FINANCE">3. แบบฟอร์มโครงการ / การเงิน</option>
                  <option value="ACADEMIC_REGISTRAR">4. แบบฟอร์มงานวิชาการ / ทะเบียน</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">ชื่อแบบฟอร์มราชการ *</label>
                <input
                  type="text"
                  required
                  value={upTitle}
                  onChange={(e) => setUpTitle(e.target.value)}
                  placeholder="เช่น แบบคำขออนุญาตเดินทางไปราชการ"
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">คำอธิบายการใช้งาน</label>
                <textarea
                  rows={2}
                  value={upDesc}
                  onChange={(e) => setUpDesc(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">หน่วยงานเจ้าของแบบฟอร์ม</label>
                <input
                  type="text"
                  value={upDeptOwner}
                  onChange={(e) => setUpDeptOwner(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-900"
                />
              </div>
              {editingDoc && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    หัวข้อช่องกรอกในแบบฟอร์มมาตรฐาน (บรรทัดละ 1 รายการ)
                  </label>
                  <textarea
                    rows={3}
                    value={upTemplateFieldsText}
                    onChange={(e) => setUpTemplateFieldsText(e.target.value)}
                    placeholder="เช่น ชื่อ-สกุล / ตำแหน่ง / สังกัด"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs text-slate-900"
                  />
                </div>
              )}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  {editingDoc
                    ? 'อัปโหลดไฟล์ใหม่ทับไฟล์เดิม (PDF, DOCX, XLSX · เว้นว่างหากคงไฟล์เดิม)'
                    : 'แนบไฟล์ต้นฉบับ (PDF, DOCX, XLSX · ไม่บังคับ หากไม่แนบระบบสร้างแบบฟอร์มมาตรฐานให้อัตโนมัติ)'}
                </label>
                <input ref={fileInputRef} type="file" onChange={handleSelectUploadFile} className="hidden" />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-lg border border-dashed border-slate-300 bg-slate-50 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  <Upload className="w-4 h-4 text-slate-500" />
                  {upDataUrl
                    ? `เลือกไฟล์ใหม่แล้ว: ${upFileName} (${upSizeLabel})`
                    : editingDoc
                    ? `ไฟล์ปัจจุบัน: ${editingDoc.file_name} (คลิกเพื่ออัปโหลดไฟล์ใหม่)`
                    : upFileName
                    ? `เลือกไฟล์แล้ว: ${upFileName} (${upSizeLabel})`
                    : 'คลิกเพื่อเลือกไฟล์จากเครื่อง'}
                </button>
              </div>
              <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowUploadModal(false);
                    setEditingDoc(null);
                  }}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-lg bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 disabled:opacity-50 cursor-pointer"
                >
                  {submitting
                    ? 'กำลังบันทึก...'
                    : editingDoc
                    ? 'บันทึกการแก้ไขแบบฟอร์ม'
                    : 'เพิ่มเข้าศูนย์ดาวน์โหลด'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
