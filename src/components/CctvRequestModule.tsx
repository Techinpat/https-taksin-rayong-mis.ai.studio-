import React, { useState, useEffect } from 'react';
import {
  Camera,
  ShieldCheck,
  Printer,
  Plus,
  CheckCircle2,
  X,
} from 'lucide-react';
import type { EnrichedAuthUser } from './AuthLoginView.tsx';
import {
  COLLEGE_LOGO_SRC,
  handleCollegeLogoError,
} from '../constants/brandingAssets.ts';

interface CctvRequestModuleProps {
  currentUser: EnrichedAuthUser;
  onShowToast?: (message: string, type?: 'success' | 'error') => void;
}

type CctvStatus = 'รออนุมัติ (PDPA)' | 'อนุมัติแล้ว / รอส่งมอบไฟล์' | 'ส่งมอบไฟล์ภาพแล้ว';

interface CctvRequest {
  id: string;
  reqNo: string;
  requesterName: string;
  requesterPhone: string;
  requestType: 'ขอดูภาพย้อนหลัง' | 'ขอสำเนาไฟล์ภาพ CCTV';
  cameraZone: string;
  incidentDate: string;
  incidentTimeRange: string;
  reason: string;
  pdpaConsent: boolean;
  status: CctvStatus;
}

const STORAGE_CCTV_REQ = 'trct_cctv_requests_v1';

const INITIAL_REQUESTS: CctvRequest[] = [
  {
    id: 'CCTV-01',
    reqNo: 'CCTV-69-001',
    requesterName: 'นายกิตติภพ วงศ์สวัสดิ์',
    requesterPhone: '089-412-8891',
    requestType: 'ขอดูภาพย้อนหลัง',
    cameraZone: 'ลานจอดรถจักรยานยนต์ อาคาร 2',
    incidentDate: '2026-02-20',
    incidentTimeRange: '12:00 - 13:30 น.',
    reason: 'ตรวจสอบกรณีรถจักรยานยนต์ถูกเฉี่ยวชน',
    pdpaConsent: true,
    status: 'ส่งมอบไฟล์ภาพแล้ว',
  },
  {
    id: 'CCTV-02',
    reqNo: 'CCTV-69-002',
    requesterName: 'ร.ต.อ. สมหมาย (สภ.เมืองระยอง)',
    requesterPhone: '038-611-111',
    requestType: 'ขอสำเนาไฟล์ภาพ CCTV',
    cameraZone: 'ประตู 1 หน้าวิทยาลัยฯ',
    incidentDate: '2026-02-24',
    incidentTimeRange: '16:15 - 16:45 น.',
    reason: 'ประกอบสำนวนการสืบสวนอุบัติเหตุหน้าวิทยาลัยฯ',
    pdpaConsent: true,
    status: 'รออนุมัติ (PDPA)',
  },
];

export const CctvRequestModule: React.FC<CctvRequestModuleProps> = ({
  currentUser,
  onShowToast,
}) => {
  // Strictly place all React Hooks at the top of the component
  const [requests, setRequests] = useState<CctvRequest[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_CCTV_REQ);
      return saved ? JSON.parse(saved) : INITIAL_REQUESTS;
    } catch {
      return INITIAL_REQUESTS;
    }
  });

  const [reqName, setReqName] = useState('');
  const [reqPhone, setReqPhone] = useState('');
  const [reqType, setReqType] = useState<CctvRequest['requestType']>('ขอดูภาพย้อนหลัง');
  const [zone, setZone] = useState('ประตู 1 หน้าวิทยาลัยฯ');
  const [incDate, setIncDate] = useState(new Date().toISOString().slice(0, 10));
  const [incTime, setIncTime] = useState('08:00 - 12:00 น.');
  const [reason, setReason] = useState('');
  const [pdpaOk, setPdpaOk] = useState(true);

  const [printReq, setPrintReq] = useState<CctvRequest | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_CCTV_REQ, JSON.stringify(requests));
    } catch {
      // ignore
    }
  }, [requests]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reqName.trim() || !reason.trim() || !pdpaOk) {
      onShowToast?.('กรุณากรอกข้อมูลให้ครบและยืนยันข้อตกลง PDPA', 'error');
      return;
    }
    const item: CctvRequest = {
      id: `CCTV-${Date.now()}`,
      reqNo: `CCTV-69-${String(requests.length + 1).padStart(3, '0')}`,
      requesterName: reqName.trim(),
      requesterPhone: reqPhone.trim() || '-',
      requestType: reqType,
      cameraZone: zone,
      incidentDate: incDate,
      incidentTimeRange: incTime,
      reason: reason.trim(),
      pdpaConsent: pdpaOk,
      status: 'รออนุมัติ (PDPA)',
    };
    setRequests((prev) => [item, ...prev]);
    setReqName('');
    setReqPhone('');
    setReason('');
    onShowToast?.(`ยื่นคำร้อง CCTV เลขที่ ${item.reqNo} เรียบร้อยแล้ว`, 'success');
  };

  const handleAdvanceStatus = (id: string) => {
    setRequests((prev) =>
      prev.map((r) => {
        if (r.id !== id) return r;
        const next: CctvStatus =
          r.status === 'รออนุมัติ (PDPA)'
            ? 'อนุมัติแล้ว / รอส่งมอบไฟล์'
            : 'ส่งมอบไฟล์ภาพแล้ว';
        return { ...r, status: next };
      })
    );
    onShowToast?.('อัปเดตสถานะคำร้อง CCTV เรียบร้อยแล้ว', 'success');
  };

  return (
    <div className="space-y-6">
      <div className="print:hidden bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 rounded-2xl p-6 text-white shadow-lg">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
            <Camera className="w-6 h-6 text-indigo-200" />
          </div>
          <div>
            <h1 className="text-xl lg:text-2xl font-bold tracking-tight">
              ระบบยื่นคำร้องขอดู / ขอสำเนาภาพกล้อง CCTV (มาตรฐาน PDPA)
            </h1>
            <p className="text-sm text-indigo-100/90 mt-1">
              ขั้นตอนอนุมัติตาม พ.ร.บ. คุ้มครองข้อมูลส่วนบุคคล (PDPA) • พิมพ์ใบคำร้อง/ใบรับมอบไฟล์ภาพ A4 | ผู้ปฏิบัติงาน: {currentUser.full_name}
            </p>
          </div>
        </div>
      </div>

      <div className="print:hidden grid grid-cols-1 xl:grid-cols-12 gap-6">
        <form
          onSubmit={handleSubmit}
          className="xl:col-span-4 bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-3.5 h-fit"
        >
          <h3 className="font-bold text-slate-900 border-b pb-2 flex items-center gap-2">
            <Plus className="w-4 h-4 text-indigo-600" />
            ยื่นคำร้องขอข้อมูลภาพ CCTV
          </h3>
          <input
            type="text"
            value={reqName}
            onChange={(e) => setReqName(e.target.value)}
            placeholder="ชื่อ-นามสกุลผู้ยื่นคำร้อง"
            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            required
          />
          <input
            type="text"
            value={reqPhone}
            onChange={(e) => setReqPhone(e.target.value)}
            placeholder="เบอร์โทรศัพท์ติดต่อ"
            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
          />
          <select
            value={reqType}
            onChange={(e) => setReqType(e.target.value as CctvRequest['requestType'])}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
          >
            <option value="ขอดูภาพย้อนหลัง">ขอดูภาพย้อนหลัง</option>
            <option value="ขอสำเนาไฟล์ภาพ CCTV">ขอสำเนาไฟล์ภาพ CCTV</option>
          </select>
          <select
            value={zone}
            onChange={(e) => setZone(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
          >
            <option value="ประตู 1 หน้าวิทยาลัยฯ">ประตู 1 หน้าวิทยาลัยฯ</option>
            <option value="ลานจอดรถจักรยานยนต์ อาคาร 2">ลานจอดรถจักรยานยนต์ อาคาร 2</option>
            <option value="อาคารอำนวยการและโรงอาหาร">อาคารอำนวยการและโรงอาหาร</option>
            <option value="อาคารปฏิบัติการช่างอุตสาหกรรม">อาคารปฏิบัติการช่างอุตสาหกรรม</option>
          </select>
          <div className="grid grid-cols-2 gap-3">
            <input
              type="date"
              value={incDate}
              onChange={(e) => setIncDate(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 text-xs"
            />
            <input
              type="text"
              value={incTime}
              onChange={(e) => setIncTime(e.target.value)}
              placeholder="ช่วงเวลา"
              className="px-3 py-2 rounded-xl border border-slate-200 text-xs"
            />
          </div>
          <textarea
            rows={2}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="เหตุผลความจำเป็นในการขอข้อมูลภาพ..."
            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            required
          />
          <label className="flex items-start gap-2 text-xs text-slate-700 bg-slate-50 p-3 rounded-xl border border-slate-200">
            <input
              type="checkbox"
              checked={pdpaOk}
              onChange={(e) => setPdpaOk(e.target.checked)}
              className="mt-0.5"
            />
            <span>
              ข้าพเจ้ารับรองว่าจะนำข้อมูลภาพ CCTV ไปใช้ตามวัตถุประสงค์ที่ระบุเท่านั้น และปฏิบัติตาม พ.ร.บ. PDPA อย่างเคร่งครัด
            </span>
          </label>
          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm"
          >
            ส่งคำร้องตามขั้นตอน PDPA
          </button>
        </form>

        <div className="xl:col-span-8 space-y-3">
          {requests.map((r) => (
            <div
              key={r.id}
              className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-bold px-2 py-0.5 rounded bg-indigo-100 text-indigo-800">
                    {r.reqNo}
                  </span>
                  <span className="text-xs px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                    {r.requestType}
                  </span>
                  <span
                    className={`text-xs font-semibold px-2 py-0.5 rounded ${
                      r.status === 'ส่งมอบไฟล์ภาพแล้ว'
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {r.status}
                  </span>
                </div>
                <div className="font-bold text-slate-900">{r.requesterName}</div>
                <div className="text-xs text-slate-600">
                  จุดกล้อง: {r.cameraZone} • วันที่ {r.incidentDate} ({r.incidentTimeRange})
                </div>
                <div className="text-xs text-slate-500">เหตุผล: {r.reason}</div>
              </div>
              <div className="flex flex-wrap gap-2 shrink-0">
                {r.status !== 'ส่งมอบไฟล์ภาพแล้ว' && (
                  <button
                    type="button"
                    onClick={() => handleAdvanceStatus(r.id)}
                    className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-semibold flex items-center gap-1"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" /> อนุมัติ/ส่งมอบ
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setPrintReq(r)}
                  className="px-3 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-semibold flex items-center gap-1"
                >
                  <Printer className="w-3.5 h-3.5" /> ใบคำร้อง/รับมอบ A4
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* PRINT A4 */}
      {printReq && (
        <div className="fixed inset-0 z-50 bg-slate-900/70 flex items-center justify-center p-4 overflow-y-auto print:static print:bg-white print:p-0">
          <div className="bg-white rounded-2xl shadow-2xl max-w-[210mm] w-full p-6 print:shadow-none">
            <div className="print:hidden flex items-center justify-between border-b pb-3 mb-4">
              <h3 className="font-bold text-slate-900">ใบคำร้องและใบรับมอบไฟล์ภาพกล้องวงจรปิด (A4)</h3>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-semibold flex items-center gap-1.5"
                >
                  <Printer className="w-4 h-4" /> พิมพ์ (A4)
                </button>
                <button
                  type="button"
                  onClick={() => setPrintReq(null)}
                  className="p-2 rounded-xl border border-slate-200"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="p-8 space-y-4 text-slate-900 text-sm border border-slate-300 print:border-0">
              <div className="flex items-center gap-4 border-b-2 border-slate-800 pb-3">
                <img
                  src={COLLEGE_LOGO_SRC}
                  alt="TRCT Logo"
                  onError={handleCollegeLogoError}
                  className="w-14 h-14 object-contain"
                />
                <div>
                  <h2 className="text-lg font-bold">
                    แบบคำร้องขอตรวจสอบ / ขอสำเนาข้อมูลภาพกล้องวงจรปิด (PDPA)
                  </h2>
                  <p className="text-xs text-slate-600">
                    เลขที่คำร้อง: {printReq.reqNo} • วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง
                  </p>
                </div>
              </div>
              <div>ผู้ยื่นคำร้อง: <span className="font-bold">{printReq.requesterName}</span> (โทร {printReq.requesterPhone})</div>
              <div>ประเภทคำขอ: {printReq.requestType}</div>
              <div>บริเวณกล้องที่ขอ: {printReq.cameraZone} • วันที่ {printReq.incidentDate} เวลา {printReq.incidentTimeRange}</div>
              <div>เหตุผลความจำเป็น: {printReq.reason}</div>
              <div>สถานะการดำเนินการ: {printReq.status}</div>
              <div className="grid grid-cols-2 gap-8 pt-12 text-center text-xs">
                <div>
                  <div className="border-b border-dotted border-slate-600 w-44 mx-auto mb-1 h-8" />
                  <div>({printReq.requesterName})</div>
                  <div className="text-slate-600">ผู้ยื่นคำร้อง / ผู้รับมอบไฟล์</div>
                </div>
                <div>
                  <div className="border-b border-dotted border-slate-600 w-44 mx-auto mb-1 h-8" />
                  <div>({currentUser.full_name})</div>
                  <div className="text-slate-600">เจ้าหน้าที่ผู้รับผิดชอบ / ผู้อนุมัติ</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
