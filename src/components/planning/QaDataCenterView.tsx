/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * โมดูล: ระบบฐานข้อมูลประกันคุณภาพการศึกษา (QA Data Center)
 * กลุ่มงานแผนงานและงบประมาณ — แยก 2 แท็บชัดเจน:
 * 1) การประกันคุณภาพภายใน (IQA)
 * 2) การประกันคุณภาพภายนอก (สมศ. / EQA)
 * พร้อมระบบอัปโหลดหลักฐานประกอบตัวบ่งชี้และตารางสรุปผลคะแนนประเมิน
 */

import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  Award,
  Upload,
  FileText,
  ExternalLink,
  Trash2,
  RefreshCw,
  Plus,
  Pencil,
  Download,
  CheckCircle2,
  X
} from 'lucide-react';
import type { EnrichedAuthUser } from '../../App.tsx';

type QaScopeType = 'IQA' | 'EQA';

interface QaEvidenceFile {
  id: string;
  title: string;
  file_name: string;
  mime_type: string;
  size_bytes: number;
  data_url?: string | null;
  external_url?: string | null;
  uploaded_by: string;
  uploaded_at: string;
}

interface QaIndicatorItem {
  id: string;
  scope: QaScopeType;
  academic_year: string;
  standard_no: string;
  standard_title: string;
  indicator_code: string;
  indicator_name: string;
  target_metric: string;
  actual_metric: string;
  max_score: number;
  score: number;
  quality_level: string;
  responsible_dept: string;
  evaluator_note?: string | null;
  evidences: QaEvidenceFile[];
  updated_at: string;
}

interface QaDataCenterViewProps {
  currentUser: EnrichedAuthUser;
  onShowToast: (msg: string, type?: 'success' | 'error') => void;
}

const DEPT_OPTIONS = [
  'กลุ่มงานแผนและงบประมาณ',
  'กลุ่มงานวิชาการ',
  'กลุ่มงานบริหารทรัพยากร',
  'กลุ่มงานพัฒนานักเรียน นักศึกษา',
  'กลุ่มงานกลยุทธ์และความร่วมมือ'
];

function formatFileSize(bytes: number): string {
  if (!bytes) return 'ลิงก์อ้างอิง';
  if (bytes >= 1_000_000) return `${(bytes / 1_000_000).toFixed(2)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export const QaDataCenterView: React.FC<QaDataCenterViewProps> = ({
  onShowToast
}) => {
  // ===== React Hooks strictly at top level =====
  const [indicators, setIndicators] = useState<QaIndicatorItem[]>([]);
  const [canScore, setCanScore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [activeScope, setActiveScope] = useState<QaScopeType>('IQA');

  // Modals
  const [uploadTarget, setUploadTarget] = useState<QaIndicatorItem | null>(null);
  const [scoreTarget, setScoreTarget] = useState<QaIndicatorItem | null>(null);
  const [showAddIndicatorModal, setShowAddIndicatorModal] = useState(false);

  // Evidence upload state
  const [evTitle, setEvTitle] = useState('');
  const [evFileName, setEvFileName] = useState('');
  const [evMimeType, setEvMimeType] = useState('');
  const [evSizeBytes, setEvSizeBytes] = useState(0);
  const [evDataUrl, setEvDataUrl] = useState<string | null>(null);
  const [evExternalUrl, setEvExternalUrl] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Score modal state
  const [editScore, setEditScore] = useState(4.5);
  const [editActualMetric, setEditActualMetric] = useState('');
  const [editEvaluatorNote, setEditEvaluatorNote] = useState('');

  // Add indicator state
  const [newStdNo, setNewStdNo] = useState('มาตรฐานที่ 1');
  const [newStdTitle, setNewStdTitle] = useState('');
  const [newCode, setNewCode] = useState('');
  const [newName, setNewName] = useState('');
  const [newTarget, setNewTarget] = useState('');
  const [newDept, setNewDept] = useState('กลุ่มงานวิชาการ');
  const [newScore, setNewScore] = useState(4.0);

  const fetchQaData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/planning-budget/qa', { credentials: 'include' });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'ไม่สามารถโหลดข้อมูลประกันคุณภาพการศึกษาได้');
      }
      setIndicators(json.data?.indicators || []);
      setCanScore(Boolean(json.data?.can_score));
    } catch (err: any) {
      onShowToast(err?.message || 'เกิดข้อผิดพลาดในการโหลดข้อมูลประกันคุณภาพ', 'error');
    } finally {
      setLoading(false);
    }
  }, [onShowToast]);

  useEffect(() => {
    fetchQaData();
  }, [fetchQaData]);

  const scopeIndicators = useMemo(
    () => indicators.filter((item) => item.scope === activeScope),
    [indicators, activeScope]
  );

  const scopeSummary = useMemo(() => {
    const count = scopeIndicators.length;
    const avgScore =
      count > 0 ? scopeIndicators.reduce((s, item) => s + item.score, 0) / count : 0;
    const totalEvidences = scopeIndicators.reduce((s, item) => s + item.evidences.length, 0);
    const withEvidenceCount = scopeIndicators.filter((item) => item.evidences.length > 0).length;
    const qualityBand =
      avgScore >= 4.5
        ? 'ยอดเยี่ยม (ระดับ 5)'
        : avgScore >= 4.0
        ? 'ดีเลิศ (ระดับ 4)'
        : avgScore >= 3.5
        ? 'ดี (ระดับ 3)'
        : avgScore >= 3.0
        ? 'ปานกลาง (ระดับ 2)'
        : 'กำลังพัฒนา (ระดับ 1)';
    return { count, avgScore, totalEvidences, withEvidenceCount, qualityBand };
  }, [scopeIndicators]);

  const standardScoreTable = useMemo(() => {
    const groups = new Map<
      string,
      { standard_no: string; standard_title: string; count: number; sumScore: number; evidenceCount: number }
    >();
    for (const item of scopeIndicators) {
      const key = item.standard_no;
      const cur = groups.get(key) || {
        standard_no: item.standard_no,
        standard_title: item.standard_title,
        count: 0,
        sumScore: 0,
        evidenceCount: 0
      };
      cur.count += 1;
      cur.sumScore += item.score;
      cur.evidenceCount += item.evidences.length;
      groups.set(key, cur);
    }
    return Array.from(groups.values()).map((g) => {
      const avg = g.count > 0 ? g.sumScore / g.count : 0;
      const level =
        avg >= 4.5 ? 'ยอดเยี่ยม' : avg >= 4.0 ? 'ดีเลิศ' : avg >= 3.5 ? 'ดี' : avg >= 3.0 ? 'ปานกลาง' : 'กำลังพัฒนา';
      return { ...g, avg, level };
    });
  }, [scopeIndicators]);

  const handleFileChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;
      if (file.size > 3 * 1024 * 1024) {
        onShowToast('ขนาดไฟล์ต้องไม่เกิน 3 MB (หากไฟล์ใหญ่แนะนำแนบเป็นลิงก์ Google Drive)', 'error');
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setEvDataUrl(reader.result);
          setEvFileName(file.name);
          setEvMimeType(file.type || 'application/octet-stream');
          setEvSizeBytes(file.size);
          setEvTitle((prev) => prev || file.name.replace(/\.[^.]+$/, ''));
        }
      };
      reader.readAsDataURL(file);
    },
    [onShowToast]
  );

  const handleUploadEvidence = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      if (!uploadTarget) return;
      setSubmitting(true);
      try {
        const res = await fetch(`/api/planning-budget/qa/indicators/${uploadTarget.id}/evidence`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({
            title: evTitle,
            file_name: evFileName || (evExternalUrl ? 'External_Link_Document' : 'evidence.pdf'),
            mime_type: evMimeType || 'application/pdf',
            size_bytes: evSizeBytes,
            data_url: evDataUrl,
            external_url: evExternalUrl.trim() || null
          })
        });
        const json = await res.json();
        if (!res.ok || !json.success) {
          throw new Error(json.error || 'ไม่สามารถอัปโหลดหลักฐานได้');
        }
        onShowToast(json.message || 'อัปโหลดหลักฐานประกอบตัวบ่งชี้เรียบร้อยแล้ว', 'success');
        setUploadTarget(null);
        setEvTitle('');
        setEvFileName('');
        setEvDataUrl(null);
        setEvExternalUrl('');
        setEvSizeBytes(0);
        await fetchQaData();
      } catch (err: any) {
        onShowToast(err?.message || 'เกิดข้อผิดพลาดในการอัปโหลดหลักฐาน', 'error');
      } finally {
        setSubmitting(false);
      }
    },
    [uploadTarget, evTitle, evFileName, evMimeType, evSizeBytes, evDataUrl, evExternalUrl, fetchQaData, onShowToast]
  );

  const handleDeleteEvidence = useCallback(
    async (indicatorId: string, evId: string) => {
      try {
        const res = await fetch(`/api/planning-budget/qa/indicators/${indicatorId}/evidence/${evId}`, {
          method: 'DELETE',
          credentials: 'include'
        });
        const json = await res.json();
        if (!res.ok || !json.success) {
          throw new Error(json.error || 'ไม่สามารถลบหลักฐานได้');
        }
        onShowToast('ลบไฟล์หลักฐานเรียบร้อยแล้ว', 'success');
        await fetchQaData();
      } catch (err: any) {
        onShowToast(err?.message || 'เกิดข้อผิดพลาดในการลบหลักฐาน', 'error');
      }
    },
    [fetchQaData, onShowToast]
  );

  const handleOpenScoreModal = useCallback((item: QaIndicatorItem) => {
    setScoreTarget(item);
    setEditScore(item.score);
    setEditActualMetric(item.actual_metric);
    setEditEvaluatorNote(item.evaluator_note || '');
  }, []);

  const handleSaveScore = useCallback(async () => {
    if (!scoreTarget) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/planning-budget/qa/indicators/${scoreTarget.id}/score`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          score: Number(editScore),
          actual_metric: editActualMetric,
          evaluator_note: editEvaluatorNote
        })
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'ไม่สามารถบันทึกคะแนนประเมินได้');
      }
      onShowToast(json.message || 'บันทึกผลคะแนนประเมินเรียบร้อยแล้ว', 'success');
      setScoreTarget(null);
      await fetchQaData();
    } catch (err: any) {
      onShowToast(err?.message || 'เกิดข้อผิดพลาดในการบันทึกคะแนน', 'error');
    } finally {
      setSubmitting(false);
    }
  }, [scoreTarget, editScore, editActualMetric, editEvaluatorNote, fetchQaData, onShowToast]);

  const handleCreateIndicator = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      setSubmitting(true);
      try {
        const res = await fetch('/api/planning-budget/qa/indicators', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({
            scope: activeScope,
            standard_no: newStdNo,
            standard_title: newStdTitle,
            indicator_code: newCode,
            indicator_name: newName,
            target_metric: newTarget,
            responsible_dept: newDept,
            score: Number(newScore)
          })
        });
        const json = await res.json();
        if (!res.ok || !json.success) {
          throw new Error(json.error || 'ไม่สามารถเพิ่มตัวบ่งชี้ได้');
        }
        onShowToast(json.message || 'เพิ่มตัวบ่งชี้ประกันคุณภาพเรียบร้อยแล้ว', 'success');
        setNewCode('');
        setNewName('');
        setNewTarget('');
        setShowAddIndicatorModal(false);
        await fetchQaData();
      } catch (err: any) {
        onShowToast(err?.message || 'เกิดข้อผิดพลาดในการเพิ่มตัวบ่งชี้', 'error');
      } finally {
        setSubmitting(false);
      }
    },
    [activeScope, newStdNo, newStdTitle, newCode, newName, newTarget, newDept, newScore, fetchQaData, onShowToast]
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <p className="text-xs font-medium text-slate-500">
            กลุ่มงานแผนงานและงบประมาณ · ศูนย์ประกันคุณภาพการศึกษาและมาตรฐานอาชีวศึกษา
          </p>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight mt-1">
            ระบบฐานข้อมูลประกันคุณภาพการศึกษา (QA Data Center)
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            ศูนย์จัดเก็บสถิติ ตัวชี้วัด และหลักฐานประกอบตัวบ่งชี้แยกชัดเจนระหว่างการประกันคุณภาพภายใน (IQA) และการประกันคุณภาพภายนอก (สมศ. / EQA)
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={fetchQaData}
            disabled={loading}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-200 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50 cursor-pointer whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            รีเฟรช
          </button>
          {canScore && (
            <button
              type="button"
              onClick={() => {
                setNewStdNo(activeScope === 'IQA' ? 'มาตรฐานที่ 1' : 'ด้านที่ 1 (สมศ.)');
                setShowAddIndicatorModal(true);
              }}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              เพิ่มตัวบ่งชี้ ({activeScope})
            </button>
          )}
        </div>
      </div>

      {/* 2 Distinct QA Tabs: IQA vs EQA */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <button
          type="button"
          onClick={() => setActiveScope('IQA')}
          className={`text-left p-5 rounded-xl border transition-colors cursor-pointer ${
            activeScope === 'IQA'
              ? 'bg-emerald-700 text-white border-emerald-700'
              : 'bg-white text-slate-800 border-slate-200 hover:bg-slate-50'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-base font-bold">1. การประกันคุณภาพภายใน (IQA)</span>
            <span className={`text-xs font-mono font-bold ${activeScope === 'IQA' ? 'text-emerald-100' : 'text-emerald-700'}`}>
              Internal QA
            </span>
          </div>
          <p className={`text-xs mt-1 ${activeScope === 'IQA' ? 'text-emerald-100' : 'text-slate-500'}`}>
            มาตรฐานการอาชีวศึกษา พ.ศ. 2561 (มาตรฐานที่ 1–3) · รายงานการประเมินตนเอง (SAR) ประจำปีการศึกษา 2569
          </p>
        </button>

        <button
          type="button"
          onClick={() => setActiveScope('EQA')}
          className={`text-left p-5 rounded-xl border transition-colors cursor-pointer ${
            activeScope === 'EQA'
              ? 'bg-emerald-700 text-white border-emerald-700'
              : 'bg-white text-slate-800 border-slate-200 hover:bg-slate-50'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-base font-bold">2. การประกันคุณภาพภายนอก (สมศ. / EQA)</span>
            <span className={`text-xs font-mono font-bold ${activeScope === 'EQA' ? 'text-emerald-100' : 'text-emerald-700'}`}>
              ONESQA / External QA
            </span>
          </div>
          <p className={`text-xs mt-1 ${activeScope === 'EQA' ? 'text-emerald-100' : 'text-slate-500'}`}>
            กรอบการประเมินคุณภาพภายนอก สมศ. รอบที่ 5 ด้านคุณภาพผู้เรียน การบริหารจัดการ และการจัดการเรียนการสอน
          </p>
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">คะแนนประเมินเฉลี่ย ({activeScope})</p>
          <p className="text-2xl font-bold text-emerald-700 tabular-nums mt-1">
            {scopeSummary.avgScore.toFixed(2)}{' '}
            <span className="text-xs font-normal text-slate-500">/ 5.00</span>
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">ระดับคุณภาพภาพรวม</p>
          <p className="text-base font-bold text-slate-900 mt-1.5">{scopeSummary.qualityBand}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">ตัวบ่งชี้ที่มีหลักฐานครบแล้ว</p>
          <p className="text-2xl font-bold text-slate-900 tabular-nums mt-1">
            {scopeSummary.withEvidenceCount}{' '}
            <span className="text-xs font-normal text-slate-500">/ {scopeSummary.count} ตัวบ่งชี้</span>
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">เอกสารหลักฐานในคลัง ({activeScope})</p>
          <p className="text-2xl font-bold text-blue-700 tabular-nums mt-1">
            {scopeSummary.totalEvidences}{' '}
            <span className="text-xs font-normal text-slate-500">รายการ</span>
          </p>
        </div>
      </div>

      {/* Evaluation Score Summary Table by Standard */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100">
          <h2 className="text-sm font-bold text-slate-900">
            ตารางสรุปผลคะแนนประเมิน — {activeScope === 'IQA' ? 'การประกันคุณภาพภายใน (IQA)' : 'การประกันคุณภาพภายนอก (สมศ. / EQA)'}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            สรุปคะแนนเฉลี่ยรายมาตรฐาน/รายด้าน ระดับคุณภาพ และจำนวนหลักฐานประกอบที่อัปโหลดในระบบ
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold text-slate-500">
                <th className="py-3 px-4 whitespace-nowrap">มาตรฐาน / ด้านประเมิน</th>
                <th className="py-3 px-4">ชื่อมาตรฐานการประเมิน</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">จำนวนตัวบ่งชี้</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">หลักฐานแนบ</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">คะแนนเฉลี่ย (เต็ม 5.00)</th>
                <th className="py-3 px-4 whitespace-nowrap">ระดับคุณภาพ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {standardScoreTable.map((row) => (
                <tr key={row.standard_no} className="hover:bg-slate-50/60">
                  <td className="py-3 px-4 font-bold text-slate-900 whitespace-nowrap">{row.standard_no}</td>
                  <td className="py-3 px-4 text-slate-700">{row.standard_title}</td>
                  <td className="py-3 px-4 text-right tabular-nums text-slate-700 whitespace-nowrap">{row.count}</td>
                  <td className="py-3 px-4 text-right tabular-nums text-slate-700 whitespace-nowrap">
                    {row.evidenceCount} ไฟล์
                  </td>
                  <td className="py-3 px-4 text-right tabular-nums font-bold text-emerald-700 whitespace-nowrap">
                    {row.avg.toFixed(2)}
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap">
                    <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                      <CheckCircle2 className="w-3.5 h-3.5" /> {row.level}
                    </span>
                  </td>
                </tr>
              ))}
              {standardScoreTable.length > 0 && (
                <tr className="bg-slate-50 font-bold text-slate-900">
                  <td className="py-3 px-4" colSpan={2}>
                    รวมผลประเมินภาพรวมทั้งสถานศึกษา ({activeScope})
                  </td>
                  <td className="py-3 px-4 text-right tabular-nums">{scopeSummary.count}</td>
                  <td className="py-3 px-4 text-right tabular-nums">{scopeSummary.totalEvidences} ไฟล์</td>
                  <td className="py-3 px-4 text-right tabular-nums text-emerald-800">
                    {scopeSummary.avgScore.toFixed(2)}
                  </td>
                  <td className="py-3 px-4 text-emerald-800">{scopeSummary.qualityBand}</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Indicators & Evidence Repository */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100">
          <h2 className="text-sm font-bold text-slate-900">
            คลังตัวบ่งชี้และหลักฐานประกอบการประเมิน ({activeScope})
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            อัปโหลดเอกสารหลักฐาน (PDF, Word, Excel, รูปภาพ หรือลิงก์อ้างอิง) และบันทึกคะแนนผลการประเมินรายตัวบ่งชี้
          </p>
        </div>

        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-24 bg-slate-100 rounded-lg animate-pulse" />
            ))}
          </div>
        ) : scopeIndicators.length === 0 ? (
          <div className="py-12 text-center">
            <Award className="w-8 h-8 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-semibold text-slate-700">ยังไม่มีตัวบ่งชี้ในหมวด {activeScope}</p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {scopeIndicators.map((item) => (
              <div key={item.id} className="p-5 space-y-3 hover:bg-slate-50/40">
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center flex-wrap gap-x-2 text-xs">
                      <span className="font-mono font-bold text-emerald-800">{item.indicator_code}</span>
                      <span aria-hidden="true" className="text-slate-300">·</span>
                      <span className="font-semibold text-slate-700">{item.standard_no}</span>
                      <span aria-hidden="true" className="text-slate-300">·</span>
                      <span className="text-slate-500">{item.responsible_dept}</span>
                    </div>
                    <h3 className="text-sm font-bold text-slate-900">{item.indicator_name}</h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs pt-1">
                      <p className="text-slate-600">
                        ค่าเป้าหมาย: <span className="font-medium text-slate-800">{item.target_metric}</span>
                      </p>
                      <p className="text-slate-600">
                        ผลดำเนินงานจริง: <span className="font-semibold text-emerald-800">{item.actual_metric}</span>
                      </p>
                    </div>
                    {item.evaluator_note && (
                      <p className="text-xs text-slate-500 pt-0.5">ข้อเสนอแนะผู้ประเมิน: {item.evaluator_note}</p>
                    )}
                  </div>

                  <div className="flex flex-row lg:flex-col items-center lg:items-end justify-between gap-2 shrink-0">
                    <div className="lg:text-right">
                      <div className="text-lg font-bold text-emerald-700 tabular-nums">
                        {item.score.toFixed(2)}{' '}
                        <span className="text-xs font-normal text-slate-500">/ {item.max_score.toFixed(2)}</span>
                      </div>
                      <div className="text-xs font-semibold text-slate-700">{item.quality_level}</div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setUploadTarget(item);
                          setEvTitle('');
                          setEvFileName('');
                          setEvDataUrl(null);
                          setEvExternalUrl('');
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 cursor-pointer whitespace-nowrap"
                      >
                        <Upload className="w-3.5 h-3.5" /> อัปโหลดหลักฐาน
                      </button>
                      {canScore && (
                        <button
                          type="button"
                          onClick={() => handleOpenScoreModal(item)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50 cursor-pointer whitespace-nowrap"
                        >
                          <Pencil className="w-3.5 h-3.5" /> บันทึกคะแนน
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* Attached Evidence List */}
                <div className="bg-slate-50/80 border border-slate-200/80 rounded-lg p-3">
                  <div className="text-[11px] font-semibold text-slate-500 mb-2">
                    หลักฐานประกอบตัวบ่งชี้ ({item.evidences.length} รายการ)
                  </div>
                  {item.evidences.length === 0 ? (
                    <p className="text-xs text-slate-400">
                      ยังไม่มีไฟล์หลักฐาน — คลิก "อัปโหลดหลักฐาน" เพื่อแนบเอกสารประกอบ SAR / สมศ.
                    </p>
                  ) : (
                    <div className="space-y-1.5">
                      {item.evidences.map((ev) => (
                        <div
                          key={ev.id}
                          className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-white border border-slate-200/80 rounded-md px-3 py-2 text-xs"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <FileText className="w-4 h-4 text-emerald-700 shrink-0" />
                            <div className="min-w-0">
                              <div className="font-semibold text-slate-800 truncate">{ev.title}</div>
                              <div className="text-[11px] text-slate-500 truncate">
                                {ev.file_name} · {formatFileSize(ev.size_bytes)} · โดย {ev.uploaded_by}
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            {ev.data_url && (
                              <a
                                href={ev.data_url}
                                download={ev.file_name}
                                className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:underline whitespace-nowrap"
                              >
                                <Download className="w-3.5 h-3.5" /> ดาวน์โหลด
                              </a>
                            )}
                            {ev.external_url && (
                              <a
                                href={ev.external_url}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:underline whitespace-nowrap"
                              >
                                <ExternalLink className="w-3.5 h-3.5" /> เปิดลิงก์
                              </a>
                            )}
                            <button
                              type="button"
                              onClick={() => handleDeleteEvidence(item.id, ev.id)}
                              className="p-1 rounded text-slate-400 hover:text-rose-600 cursor-pointer"
                              title="ลบหลักฐาน"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Upload Evidence Modal */}
      {uploadTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-lg shadow-xl">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  อัปโหลดหลักฐานประกอบ ({uploadTarget.indicator_code})
                </h2>
                <p className="text-xs text-slate-500 mt-0.5 line-clamp-1">{uploadTarget.indicator_name}</p>
              </div>
              <button
                type="button"
                onClick={() => setUploadTarget(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleUploadEvidence} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  ชื่อเอกสารหลักฐาน <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={evTitle}
                  onChange={(e) => setEvTitle(e.target.value)}
                  placeholder="เช่น รายงานสรุปผลการทดสอบมาตรฐานวิชาชีพ ปีการศึกษา 2569"
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-900"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  อัปโหลดไฟล์จากเครื่อง (PDF, DOCX, XLSX, รูปภาพ · สูงสุด 3 MB)
                </label>
                <input ref={fileInputRef} type="file" onChange={handleFileChange} className="hidden" />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full flex items-center justify-center gap-2 px-4 py-3.5 rounded-lg border border-dashed border-slate-300 bg-slate-50 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  <Upload className="w-4 h-4 text-slate-500" />
                  {evFileName ? `เลือกไฟล์แล้ว: ${evFileName} (${formatFileSize(evSizeBytes)})` : 'คลิกเพื่อเลือกไฟล์หลักฐาน'}
                </button>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  หรือแนบลิงก์เอกสารออนไลน์ (Google Drive / SharePoint / OneDrive)
                </label>
                <input
                  type="url"
                  value={evExternalUrl}
                  onChange={(e) => setEvExternalUrl(e.target.value)}
                  placeholder="https://drive.google.com/..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-900"
                />
              </div>

              <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setUploadTarget(null)}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-lg bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 disabled:opacity-50 cursor-pointer"
                >
                  {submitting ? 'กำลังอัปโหลด...' : 'บันทึกหลักฐานเข้าคลัง QA'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Score Evaluation Modal */}
      {scoreTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md shadow-xl">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                บันทึกผลคะแนนประเมิน ({scoreTarget.indicator_code})
              </h3>
              <button
                type="button"
                onClick={() => setScoreTarget(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <p className="text-xs font-semibold text-slate-800">{scoreTarget.indicator_name}</p>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  คะแนนผลการประเมิน (0.00 – {scoreTarget.max_score.toFixed(2)})
                </label>
                <input
                  type="number"
                  step="0.05"
                  min={0}
                  max={scoreTarget.max_score}
                  value={editScore}
                  onChange={(e) => setEditScore(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-900 tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">ผลดำเนินงานจริงตามตัวชี้วัด</label>
                <input
                  type="text"
                  value={editActualMetric}
                  onChange={(e) => setEditActualMetric(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">ข้อเสนอแนะคณะกรรมการประเมิน</label>
                <textarea
                  rows={2}
                  value={editEvaluatorNote}
                  onChange={(e) => setEditEvaluatorNote(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-900"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setScoreTarget(null)}
                  className="px-3.5 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleSaveScore}
                  className="px-4 py-2 rounded-lg bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 disabled:opacity-50 cursor-pointer"
                >
                  บันทึกผลคะแนน
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add Custom Indicator Modal */}
      {showAddIndicatorModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-xl shadow-xl">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">เพิ่มตัวบ่งชี้ใหม่ ({activeScope})</h2>
              <button
                type="button"
                onClick={() => setShowAddIndicatorModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateIndicator} className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">มาตรฐาน / ด้าน *</label>
                  <input
                    type="text"
                    required
                    value={newStdNo}
                    onChange={(e) => setNewStdNo(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">รหัสตัวบ่งชี้ *</label>
                  <input
                    type="text"
                    required
                    value={newCode}
                    onChange={(e) => setNewCode(e.target.value)}
                    placeholder={activeScope === 'IQA' ? 'เช่น IQA-2.2' : 'เช่น EQA-04'}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-900"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">ชื่อมาตรฐาน</label>
                  <input
                    type="text"
                    value={newStdTitle}
                    onChange={(e) => setNewStdTitle(e.target.value)}
                    placeholder="ชื่อเต็มของมาตรฐาน/ด้านการประเมิน"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-900"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">ชื่อตัวบ่งชี้ *</label>
                  <input
                    type="text"
                    required
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-900"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">เกณฑ์ค่าเป้าหมาย</label>
                  <input
                    type="text"
                    value={newTarget}
                    onChange={(e) => setNewTarget(e.target.value)}
                    placeholder="เช่น ผ่านเกณฑ์ร้อยละ 85 ขึ้นไป"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">กลุ่มงานรับผิดชอบ</label>
                  <select
                    value={newDept}
                    onChange={(e) => setNewDept(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-900"
                  >
                    {DEPT_OPTIONS.map((d) => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">คะแนนตั้งต้น (0–5)</label>
                  <input
                    type="number"
                    step="0.05"
                    min={0}
                    max={5}
                    value={newScore}
                    onChange={(e) => setNewScore(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-900 tabular-nums"
                  />
                </div>
              </div>
              <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddIndicatorModal(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-lg bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 disabled:opacity-50 cursor-pointer"
                >
                  บันทึกตัวบ่งชี้
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
