/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * ประวัติและไทม์ไลน์การก่อตั้งวิทยาลัยฯ (TRCT Heritage & Timeline)
 * - ประวัติความเป็นมาวิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง สังกัด อบจ.ระยอง
 * - Interactive Vertical Timeline ตั้งแต่เริ่มก่อตั้ง พัฒนาการหลักสูตร 10 สาขาวิชา และความสำเร็จ
 * - ทำเนียบผู้บริหารตั้งแต่อดีตจนถึงปัจจุบัน + ปุ่มให้แอดมินเพิ่มเหตุการณ์สำคัญในอนาคต
 */

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Landmark,
  History,
  Award,
  BookOpen,
  Users,
  Plus,
  RefreshCw,
  X,
  CalendarDays
} from 'lucide-react';
import type { EnrichedAuthUser } from '../AuthLoginView.tsx';

type TimelineCategory = 'FOUNDING' | 'CURRICULUM' | 'LEADERSHIP' | 'ACHIEVEMENT';

interface HeritageTimelineEvent {
  id: string;
  year_be: string;
  date_label: string;
  category: TimelineCategory;
  category_label: string;
  title: string;
  description: string;
  highlight_metric?: string | null;
  created_by?: string;
  created_at: string;
}

interface ExecutiveLineageItem {
  order: number;
  full_name: string;
  position_title: string;
  term_period: string;
  key_legacy: string;
  is_current: boolean;
}

interface TrctHeritageTimelineViewProps {
  currentUser: EnrichedAuthUser;
  onShowToast: (msg: string, type?: 'success' | 'error') => void;
}

const CATEGORY_FILTERS: { id: 'ALL' | TimelineCategory; label: string }[] = [
  { id: 'ALL', label: 'ทุกเหตุการณ์สำคัญ' },
  { id: 'FOUNDING', label: 'การก่อตั้งองค์กร' },
  { id: 'CURRICULUM', label: 'หลักสูตรและสาขาวิชา' },
  { id: 'LEADERSHIP', label: 'ผู้บริหารและนโยบาย' },
  { id: 'ACHIEVEMENT', label: 'เกียรติประวัติและรางวัล' }
];

export const TrctHeritageTimelineView: React.FC<TrctHeritageTimelineViewProps> = ({
  currentUser,
  onShowToast
}) => {
  // All React Hooks strictly at top level
  const [events, setEvents] = useState<HeritageTimelineEvent[]>([]);
  const [executives, setExecutives] = useState<ExecutiveLineageItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState<'ALL' | TimelineCategory>('ALL');

  // Add Milestone Modal
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [yearBe, setYearBe] = useState('2570');
  const [dateLabel, setDateLabel] = useState('พฤษภาคม 2570');
  const [category, setCategory] = useState<TimelineCategory>('ACHIEVEMENT');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [highlightMetric, setHighlightMetric] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const isAdmin = useMemo(
    () => ['SUPER_ADMIN', 'DEPUTY_ADMIN', 'DEPARTMENT_ADMIN'].includes(currentUser.role_code),
    [currentUser.role_code]
  );

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetch('/api/heritage/state');
      const json = await res.json();
      if (json?.success && json.data) {
        setEvents(Array.isArray(json.data.events) ? json.data.events : []);
        setExecutives(Array.isArray(json.data.executives) ? json.data.executives : []);
      } else {
        onShowToast(json?.error || 'ไม่สามารถโหลดประวัติและไทม์ไลน์วิทยาลัยฯ ได้', 'error');
      }
    } catch {
      onShowToast('เชื่อมต่อข้อมูลประวัติวิทยาลัยฯ ไม่สำเร็จ', 'error');
    } finally {
      setIsLoading(false);
    }
  }, [onShowToast]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const filteredEvents = useMemo(() => {
    if (selectedCategory === 'ALL') return events;
    return events.filter((e) => e.category === selectedCategory);
  }, [events, selectedCategory]);

  const handleAddMilestone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !description.trim()) {
      onShowToast('กรุณากรอกชื่อเหตุการณ์และรายละเอียดให้ครบถ้วน', 'error');
      return;
    }
    setIsSaving(true);
    try {
      const res = await fetch('/api/heritage/events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          year_be: yearBe.trim(),
          date_label: dateLabel.trim(),
          category,
          title: title.trim(),
          description: description.trim(),
          highlight_metric: highlightMetric.trim()
        })
      });
      const json = await res.json();
      if (json?.success && json.data) {
        setEvents((prev) =>
          [...prev, json.data].sort((a, b) => Number(a.year_be) - Number(b.year_be))
        );
        setIsAddOpen(false);
        setTitle('');
        setDescription('');
        setHighlightMetric('');
        onShowToast('บันทึกเหตุการณ์สำคัญลงไทม์ไลน์วิทยาลัยฯ เรียบร้อยแล้ว', 'success');
      } else {
        onShowToast(json?.error || 'ไม่สามารถบันทึกเหตุการณ์สำคัญได้', 'error');
      }
    } catch {
      onShowToast('เกิดข้อผิดพลาดในการบันทึกเหตุการณ์สำคัญ', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Institutional Heritage Header */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-12 h-12 rounded-xl bg-[#0F2C59] text-white flex items-center justify-center shrink-0">
              <Landmark className="w-6 h-6" />
            </div>
            <div>
              <div className="text-xs font-semibold text-slate-500">
                คลังประวัติศาสตร์องค์กร • สังกัดองค์การบริหารส่วนจังหวัดระยอง
              </div>
              <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 mt-0.5">
                ประวัติและไทม์ไลน์การก่อตั้งวิทยาลัยฯ (TRCT Heritage &amp; Timeline)
              </h1>
              <p className="text-sm text-slate-600 mt-1 max-w-3xl">
                บันทึกพัฒนาการของวิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง ตั้งแต่เริ่มก่อตั้ง การขยายหลักสูตรอาชีวศึกษาครบ 10 สาขาวิชา ทำเนียบผู้บริหาร และเกียรติประวัติสำคัญ
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isAdmin && (
              <button
                type="button"
                onClick={() => setIsAddOpen(true)}
                className="px-4 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                <span>เพิ่มเหตุการณ์สำคัญ</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => void loadData()}
              disabled={isLoading}
              className="p-2.5 rounded-xl border border-slate-200 bg-white text-slate-600 hover:text-[#0F2C59] cursor-pointer"
              title="รีเฟรชข้อมูล"
            >
              <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {/* Institutional Background Summary */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 pt-5 border-t border-slate-100 text-xs">
          <div className="lg:col-span-2 rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2">
            <div className="font-extrabold text-sm text-[#0F2C59]">
              ความเป็นมาของวิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง (อบจ.ระยอง)
            </div>
            <p className="text-slate-700 leading-relaxed">
              วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง ก่อตั้งขึ้นโดยองค์การบริหารส่วนจังหวัดระยอง เพื่อขยายโอกาสทางการศึกษาสายอาชีพให้แก่บุตรหลานชาวระยองและพื้นที่ภาคตะวันออก มุ่งเน้นการผลิตกำลังคนอาชีวศึกษาสมรรถนะสูงระดับ ปวช. และ ปวส. ทั้งประเภทวิชาอุตสาหกรรมและพณิชยกรรมที่สอดคล้องกับอุตสาหกรรมเป้าหมายในเขตพัฒนาพิเศษภาคตะวันออก (EEC) ควบคู่คุณธรรม จริยธรรม และเทคโนโลยีดิจิทัล
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4 flex flex-col justify-between gap-2.5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <span className="text-slate-500">ปีที่ประกาศจัดตั้ง</span>
              <span className="font-extrabold text-slate-900 tabular-nums">พ.ศ. 2559</span>
            </div>
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <span className="text-slate-500">หลักสูตรที่เปิดสอน</span>
              <span className="font-extrabold text-slate-900 tabular-nums">ปวช. / ปวส. (10 สาขาวิชา)</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500">เหตุการณ์บนไทม์ไลน์</span>
              <span className="font-extrabold text-emerald-800 tabular-nums">{events.length} หมุดหมาย</span>
            </div>
          </div>
        </div>
      </div>

      {/* Interactive Vertical Timeline */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-100 pb-4">
          <h2 className="text-base sm:text-lg font-extrabold text-slate-900 flex items-center gap-2">
            <History className="w-5 h-5 text-[#0F2C59]" />
            <span>เส้นเวลาเหตุการณ์สำคัญ (Interactive Vertical Timeline)</span>
          </h2>

          <div className="flex flex-wrap items-center gap-1.5">
            {CATEGORY_FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setSelectedCategory(f.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                  selectedCategory === f.id
                    ? 'bg-[#0F2C59] text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        <div className="relative pl-6 sm:pl-10 space-y-6 before:content-[''] before:absolute before:left-2.5 sm:before:left-4 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-200">
          {filteredEvents.map((ev) => (
            <div key={ev.id} className="relative">
              <div className="absolute -left-[22px] sm:-left-[32px] top-1.5 w-4 h-4 rounded-full bg-[#0F2C59] ring-4 ring-white" />
              <div className="rounded-xl border border-slate-200 bg-white hover:border-slate-300 transition p-4 sm:p-5 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-extrabold text-[#0F2C59] tabular-nums">
                      {ev.date_label}
                    </span>
                    <span className="text-slate-300">·</span>
                    <span className="font-semibold text-emerald-800">{ev.category_label}</span>
                  </div>
                  {ev.highlight_metric && (
                    <span className="text-[11px] font-bold text-amber-900 bg-amber-50 border border-amber-200 px-2.5 py-0.5 rounded-md">
                      {ev.highlight_metric}
                    </span>
                  )}
                </div>

                <h3 className="text-base font-extrabold text-slate-900">{ev.title}</h3>
                <p className="text-sm text-slate-600 leading-relaxed">{ev.description}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Executive Lineage (ทำเนียบผู้บริหารอดีต - ปัจจุบัน) */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
        <div className="border-b border-slate-100 pb-3">
          <h2 className="text-base sm:text-lg font-extrabold text-slate-900 flex items-center gap-2">
            <Users className="w-5 h-5 text-emerald-700" />
            <span>ทำเนียบผู้บริหารและคณะผู้พัฒนาสถานศึกษาตั้งแต่อดีตจนถึงปัจจุบัน</span>
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {executives.map((exec) => (
            <div
              key={exec.order}
              className={`rounded-xl border p-4 space-y-2 ${
                exec.is_current ? 'border-emerald-300 bg-emerald-50/40' : 'border-slate-200 bg-slate-50/50'
              }`}
            >
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-500 tabular-nums">ยุคที่ {exec.order}</span>
                <span className="font-mono font-bold text-[#0F2C59] tabular-nums">{exec.term_period}</span>
              </div>
              <div className="text-sm font-extrabold text-slate-900">{exec.full_name}</div>
              <div className="text-xs font-semibold text-emerald-800">{exec.position_title}</div>
              <p className="text-xs text-slate-600 leading-relaxed pt-1 border-t border-slate-200/70">
                {exec.key_legacy}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* ADD MILESTONE MODAL (ADMIN) */}
      {isAddOpen && isAdmin && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleAddMilestone}
            className="bg-white rounded-2xl border border-slate-200 w-full max-w-lg shadow-xl overflow-hidden"
          >
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                <CalendarDays className="w-4 h-4 text-[#0F2C59]" />
                <span>เพิ่มเหตุการณ์สำคัญในไทม์ไลน์วิทยาลัยฯ</span>
              </h3>
              <button
                type="button"
                onClick={() => setIsAddOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-3.5 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">ปี พ.ศ. *</label>
                  <input
                    type="text"
                    required
                    value={yearBe}
                    onChange={(e) => setYearBe(e.target.value)}
                    placeholder="2570"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">ช่วงเวลาที่แสดงผล</label>
                  <input
                    type="text"
                    value={dateLabel}
                    onChange={(e) => setDateLabel(e.target.value)}
                    placeholder="เช่น พฤษภาคม 2570"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">หมวดหมู่เหตุการณ์</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as TimelineCategory)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-white"
                >
                  <option value="FOUNDING">การก่อตั้งและโครงสร้างองค์กร</option>
                  <option value="CURRICULUM">หลักสูตรและการเปิดสาขาวิชา</option>
                  <option value="LEADERSHIP">ทำเนียบผู้บริหารและนโยบาย</option>
                  <option value="ACHIEVEMENT">เกียรติประวัติและความสำเร็จ</option>
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">หัวข้อเหตุการณ์สำคัญ *</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="เช่น เปิดศูนย์ฝึกอบรมยานยนต์ไฟฟ้า EV มาตรฐานสากล"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">จุดเด่น / ตัวเลขความสำเร็จ (ถ้ามี)</label>
                <input
                  type="text"
                  value={highlightMetric}
                  onChange={(e) => setHighlightMetric(e.target.value)}
                  placeholder="เช่น ความร่วมมือ 15 สถานประกอบการ"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">รายละเอียดเหตุการณ์ *</label>
                <textarea
                  rows={4}
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsAddOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 font-bold text-slate-700 cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-extrabold cursor-pointer"
                >
                  {isSaving ? 'กำลังบันทึก...' : 'บันทึกเหตุการณ์'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
