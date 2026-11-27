import React, { useState, useEffect } from 'react';
import {
  Landmark,
  FileText,
  Boxes,
  Plus,
  CheckCircle2,
  Clock,
} from 'lucide-react';
import type { EnrichedAuthUser } from './AuthLoginView.tsx';

interface RayongPaoNetworkModuleProps {
  currentUser: EnrichedAuthUser;
  onShowToast?: (message: string, type?: 'success' | 'error') => void;
}

interface PaoSubmission {
  id: string;
  docNo: string;
  subject: string;
  targetDept: 'กองการศึกษาฯ อบจ.ระยอง' | 'กองคลัง อบจ.ระยอง' | 'กองการเจ้าหน้าที่ อบจ.ระยอง' | 'สถานศึกษาในสังกัด อบจ.ระยอง';
  sentDate: string;
  status: 'อนุมัติแล้ว' | 'อยู่ระหว่างพิจารณา' | 'ส่งเรื่องแล้ว';
}

const STORAGE_PAO_DOCS = 'trct_rayong_pao_network_v1';

const INITIAL_SUBMISSIONS: PaoSubmission[] = [
  {
    id: 'PAO-01',
    docNo: 'รย 51002.1/104',
    subject: 'ขออนุมัติโอนจัดสรรงบประมาณโครงการจัดซื้อครุภัณฑ์ห้องปฏิบัติการ AI',
    targetDept: 'กองคลัง อบจ.ระยอง',
    sentDate: '2026-02-14',
    status: 'อนุมัติแล้ว',
  },
  {
    id: 'PAO-02',
    docNo: 'รย 51002.1/118',
    subject: 'รายงานผลการประเมินคุณภาพการศึกษาประจำปี (SAR) และสถิติผู้สำเร็จการศึกษา',
    targetDept: 'กองการศึกษาฯ อบจ.ระยอง',
    sentDate: '2026-02-20',
    status: 'อยู่ระหว่างพิจารณา',
  },
  {
    id: 'PAO-03',
    docNo: 'รย 51002.1/125',
    subject: 'ขอความอนุเคราะห์ยืมรถบัสปรับอากาศสำหรับกิจกรรมแนะแนวสัญจร (แลกเปลี่ยนทรัพยากร)',
    targetDept: 'สถานศึกษาในสังกัด อบจ.ระยอง',
    sentDate: '2026-02-24',
    status: 'ส่งเรื่องแล้ว',
  },
];

const PAO_UNITS = [
  { name: 'กองการศึกษา ศาสนาและวัฒนธรรม อบจ.ระยอง', role: 'กำกับดูแลนโยบายและแผนการศึกษา' },
  { name: 'กองคลัง อบจ.ระยอง', role: 'งบประมาณ พัสดุ และการเบิกจ่าย' },
  { name: 'กองการเจ้าหน้าที่ อบจ.ระยอง', role: 'อัตรากำลัง สรรหา และเลื่อนขั้นเงินเดือน' },
  { name: 'สถานศึกษาในสังกัด อบจ.ระยอง (โรงเรียนมัธยมตากสินระยอง ฯลฯ)', role: 'แลกเปลี่ยนทรัพยากร ครู และสถานที่' },
];

export const RayongPaoNetworkModule: React.FC<RayongPaoNetworkModuleProps> = ({
  currentUser,
  onShowToast,
}) => {
  // Strictly place all React Hooks at the top of the component
  const [submissions, setSubmissions] = useState<PaoSubmission[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_PAO_DOCS);
      return saved ? JSON.parse(saved) : INITIAL_SUBMISSIONS;
    } catch {
      return INITIAL_SUBMISSIONS;
    }
  });

  const [docNo, setDocNo] = useState('');
  const [subject, setSubject] = useState('');
  const [targetDept, setTargetDept] = useState<PaoSubmission['targetDept']>('กองการศึกษาฯ อบจ.ระยอง');

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_PAO_DOCS, JSON.stringify(submissions));
    } catch {
      // ignore
    }
  }, [submissions]);

  const handleAddSubmission = (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim()) return;
    const item: PaoSubmission = {
      id: `PAO-${Date.now()}`,
      docNo: docNo.trim() || `รย 51002.1/${130 + submissions.length}`,
      subject: subject.trim(),
      targetDept,
      sentDate: new Date().toISOString().slice(0, 10),
      status: 'ส่งเรื่องแล้ว',
    };
    setSubmissions((prev) => [item, ...prev]);
    setDocNo('');
    setSubject('');
    onShowToast?.(`บันทึกหนังสือส่ง ${item.targetDept} เรียบร้อยแล้ว`, 'success');
  };

  const cycleStatus = (id: string) => {
    const order: PaoSubmission['status'][] = ['ส่งเรื่องแล้ว', 'อยู่ระหว่างพิจารณา', 'อนุมัติแล้ว'];
    setSubmissions((prev) =>
      prev.map((s) => {
        if (s.id !== id) return s;
        const next = order[(order.indexOf(s.status) + 1) % order.length];
        return { ...s, status: next };
      })
    );
  };

  return (
    <div className="space-y-6">
      <div className="bg-gradient-to-r from-blue-950 via-slate-900 to-indigo-950 rounded-2xl p-6 text-white shadow-lg">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
            <Landmark className="w-6 h-6 text-sky-200" />
          </div>
          <div>
            <h1 className="text-xl lg:text-2xl font-bold tracking-tight">
              ศูนย์เชื่อมโยงหน่วยงานภายใน อบจ.ระยอง และสถานศึกษาในสังกัด
            </h1>
            <p className="text-sm text-sky-100/90 mt-1">
              กองการศึกษาฯ • กองคลัง • กองการเจ้าหน้าที่ • ติดตามหนังสือเสนอ/รายงานส่ง อบจ. &amp; แลกเปลี่ยนทรัพยากร | ผู้ปฏิบัติงาน: {currentUser.full_name}
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {PAO_UNITS.map((u) => (
          <div key={u.name} className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
            <div className="font-bold text-slate-900 text-sm">{u.name}</div>
            <div className="text-xs text-slate-500 mt-1">{u.role}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <form
          onSubmit={handleAddSubmission}
          className="xl:col-span-4 bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-3.5 h-fit"
        >
          <h3 className="font-bold text-slate-900 border-b pb-2 flex items-center gap-2">
            <Plus className="w-4 h-4 text-blue-600" />
            บันทึกหนังสือเสนอ / รายงานส่ง อบจ.ระยอง
          </h3>
          <input
            type="text"
            value={docNo}
            onChange={(e) => setDocNo(e.target.value)}
            placeholder="เลขที่หนังสือ (เช่น รย 51002.1/xxx)"
            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
          />
          <select
            value={targetDept}
            onChange={(e) => setTargetDept(e.target.value as PaoSubmission['targetDept'])}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
          >
            <option value="กองการศึกษาฯ อบจ.ระยอง">กองการศึกษาฯ อบจ.ระยอง</option>
            <option value="กองคลัง อบจ.ระยอง">กองคลัง อบจ.ระยอง</option>
            <option value="กองการเจ้าหน้าที่ อบจ.ระยอง">กองการเจ้าหน้าที่ อบจ.ระยอง</option>
            <option value="สถานศึกษาในสังกัด อบจ.ระยอง">สถานศึกษาในสังกัด อบจ.ระยอง</option>
          </select>
          <textarea
            rows={3}
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="เรื่องที่เสนอ / รายงาน / ขอแลกเปลี่ยนทรัพยากร..."
            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            required
          />
          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white font-semibold text-sm"
          >
            ส่งเรื่องและติดตามสถานะ
          </button>
        </form>

        <div className="xl:col-span-8 bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-3">
          <h3 className="font-bold text-slate-900 flex items-center gap-2">
            <FileText className="w-4 h-4 text-blue-600" />
            ติดตามหนังสือเสนอ / รายงานส่ง อบจ.ระยอง ({submissions.length})
          </h3>
          <div className="space-y-3">
            {submissions.map((s) => (
              <div
                key={s.id}
                className="border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-blue-700">{s.docNo}</span>
                    <span className="text-xs px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                      {s.targetDept}
                    </span>
                    <span className="text-xs text-slate-500">{s.sentDate}</span>
                  </div>
                  <div className="font-semibold text-slate-900 text-sm mt-1">{s.subject}</div>
                </div>
                <button
                  type="button"
                  onClick={() => cycleStatus(s.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1 shrink-0 ${
                    s.status === 'อนุมัติแล้ว'
                      ? 'bg-emerald-100 text-emerald-800'
                      : s.status === 'อยู่ระหว่างพิจารณา'
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-blue-100 text-blue-800'
                  }`}
                >
                  {s.status === 'อนุมัติแล้ว' ? (
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  ) : (
                    <Clock className="w-3.5 h-3.5" />
                  )}
                  {s.status}
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
