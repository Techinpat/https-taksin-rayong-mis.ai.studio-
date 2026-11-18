/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { DataRecord, SystemModule, Department, RecordType } from '../types/schema.ts';
import {
  Database,
  Plus,
  Search,
  Filter,
  CheckCircle,
  FileCode,
  Tag,
  Calendar,
  Layers,
  ArrowRight
} from 'lucide-react';

interface DecoupledDataRecordsViewProps {
  records: DataRecord[];
  modules: SystemModule[];
  departments: Department[];
  onOpenNewRecordModal: () => void;
  onOpenTransferModal: (moduleId?: string) => void;
}

export const DecoupledDataRecordsView: React.FC<DecoupledDataRecordsViewProps> = ({
  records,
  modules,
  departments,
  onOpenNewRecordModal,
  onOpenTransferModal
}) => {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('ALL');
  const [moduleFilter, setModuleFilter] = useState<string>('ALL');
  const [selectedRecordForDetail, setSelectedRecordForDetail] = useState<DataRecord | null>(null);

  const filteredRecords = records.filter((r) => {
    const matchesSearch =
      r.title.toLowerCase().includes(search.toLowerCase()) ||
      r.record_code.toLowerCase().includes(search.toLowerCase()) ||
      (r.description && r.description.toLowerCase().includes(search.toLowerCase()));
    const matchesType = typeFilter === 'ALL' || r.record_type === typeFilter;
    const matchesModule = moduleFilter === 'ALL' || r.module_id === moduleFilter;
    return matchesSearch && matchesType && matchesModule;
  });

  const getRecordTypeBadge = (type: RecordType) => {
    switch (type) {
      case 'PROJECT':
        return 'bg-sky-50 text-sky-700 border-sky-200';
      case 'BUDGET_ENCUMBRANCE':
        return 'bg-amber-50 text-amber-800 border-amber-200';
      case 'STUDENT_RECORD':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      case 'SARABAN_DOCUMENT':
        return 'bg-indigo-50 text-indigo-700 border-indigo-200';
      case 'ASSET_ITEM':
        return 'bg-purple-50 text-purple-700 border-purple-200';
      case 'OFFICIAL_ORDER':
        return 'bg-rose-50 text-rose-700 border-rose-200';
      default:
        return 'bg-slate-100 text-slate-700 border-slate-200';
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Banner Explaining the Decoupled Proof */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 shadow-sm">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-md text-xs font-bold tracking-wider uppercase bg-emerald-50 text-emerald-700 border border-emerald-200">
              Zero Coupling with dept_id
            </span>
            <span className="text-xs text-slate-500 font-mono">Table: data_records</span>
          </div>
          <h3 className="text-lg font-bold text-slate-900 mt-1">
            คลังข้อมูลธุรกรรม (Decoupled Data Records Explorer)
          </h3>
          <p className="text-xs text-slate-600 mt-0.5 max-w-2xl">
            ข้อมูลธุรกรรมทั้งหมดผูกกับ <code className="text-sky-700 bg-sky-50 px-1 rounded font-semibold">module_id</code> เท่านั้น หากแอดมินสั่งย้ายโมดูลข้ามกลุ่มงาน สังกัดของข้อมูลชุดนี้จะเปลี่ยนตามโมดูลอัตโนมัติ โดยไม่ต้องแก้หรือแตะต้องตารางธุรกรรมเลย
          </p>
        </div>

        <button
          onClick={onOpenNewRecordModal}
          className="flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm transition shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>เพิ่มธุรกรรมใหม่ (Decoupled)</span>
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200 text-xs shadow-xs">
        <div className="flex items-center gap-2 bg-slate-50 px-3 py-1.5 rounded-lg border border-slate-200 flex-1 max-w-md">
          <Search className="w-3.5 h-3.5 text-slate-400" />
          <input
            type="text"
            placeholder="ค้นหารหัสธุรกรรม, ชื่อเรื่อง..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-transparent text-slate-900 placeholder-slate-400 focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-1.5 text-slate-600 font-semibold">
            <Filter className="w-3.5 h-3.5" />
            <span>ประเภท:</span>
          </div>
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-slate-800 font-medium focus:outline-none focus:border-sky-500"
          >
            <option value="ALL">ทุกประเภท ({records.length})</option>
            <option value="PROJECT">PROJECT (งานโครงการ)</option>
            <option value="BUDGET_ENCUMBRANCE">BUDGET (การกันเงิน)</option>
            <option value="STUDENT_RECORD">STUDENT (ทะเบียนนักเรียน)</option>
            <option value="SARABAN_DOCUMENT">SARABAN (หนังสือราชการ)</option>
            <option value="ASSET_ITEM">ASSET (ครุภัณฑ์)</option>
            <option value="OFFICIAL_ORDER">OFFICIAL_ORDER (คำสั่งราชการ)</option>
          </select>

          <select
            value={moduleFilter}
            onChange={(e) => setModuleFilter(e.target.value)}
            className="bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-slate-800 font-medium focus:outline-none focus:border-sky-500"
          >
            <option value="ALL">ทุกโมดูลงาน</option>
            {modules.map((m) => (
              <option key={m.id} value={m.id}>
                {m.code}: {m.name_th}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Records Table */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-slate-700 bg-slate-50">
                <th className="py-3 px-4 font-bold">รหัสธุรกรรม</th>
                <th className="py-3 px-4 font-bold">ชื่อรายการ / หัวข้อ</th>
                <th className="py-3 px-4 font-bold">โมดูลงาน (Strict FK)</th>
                <th className="py-3 px-4 font-bold">กลุ่มงานที่สังเคราะห์ได้ (Dynamic Resolution)</th>
                <th className="py-3 px-4 font-bold">มูลค่า / สถานะ</th>
                <th className="py-3 px-4 font-bold text-center">จัดการ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredRecords.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-500">
                    ไม่พบข้อมูลธุรกรรมตามเงื่อนไขที่เลือก
                  </td>
                </tr>
              ) : (
                filteredRecords.map((record) => {
                  return (
                    <tr key={record.id} className="hover:bg-sky-50/30 transition group">
                      <td className="py-3 px-4 font-mono">
                        <span className="font-bold text-sky-700 block">{record.record_code}</span>
                        <span
                          className={`inline-block mt-0.5 px-1.5 py-0.5 rounded text-[10px] font-sans font-semibold border ${getRecordTypeBadge(
                            record.record_type
                          )}`}
                        >
                          {record.record_type}
                        </span>
                      </td>

                      <td className="py-3 px-4 max-w-sm">
                        <div className="font-bold text-slate-900 line-clamp-1">{record.title}</div>
                        {record.description && (
                          <div className="text-xs text-slate-600 line-clamp-1 mt-0.5">
                            {record.description}
                          </div>
                        )}
                        <div className="text-[11px] text-slate-400 mt-1 flex items-center gap-1">
                          <Calendar className="w-3 h-3" />
                          <span>บันทึกเมื่อ: {new Date(record.created_at).toLocaleDateString('th-TH')}</span>
                        </div>
                      </td>

                      {/* Foreign Key: module_id */}
                      <td className="py-3 px-4">
                        <div className="bg-slate-50 p-2 rounded-lg border border-slate-200">
                          <div className="font-mono text-xs font-bold text-sky-700">
                            {record.module_info?.code || record.module_id}
                          </div>
                          <div className="text-xs text-slate-800 line-clamp-1">
                            {record.module_info?.name_th}
                          </div>
                          <div className="text-[11px] text-emerald-700 mt-0.5 font-mono font-semibold">
                            FK: system_modules.id
                          </div>
                        </div>
                      </td>

                      {/* Dynamically Resolved Department */}
                      <td className="py-3 px-4">
                        {record.current_department ? (
                          <div
                            className="p-2 rounded-lg border text-xs bg-white"
                            style={{
                              backgroundColor: `${record.current_department.color}12`,
                              borderColor: `${record.current_department.color}45`
                            }}
                          >
                            <span className="text-[11px] font-mono font-bold block" style={{ color: record.current_department.color }}>
                              {record.current_department.code}
                            </span>
                            <span className="text-slate-900 font-semibold line-clamp-1">
                              {record.current_department.name_th}
                            </span>
                            <span className="text-[11px] text-slate-500 block mt-0.5 font-sans">
                              (JOIN module_assignments ACTIVE)
                            </span>
                          </div>
                        ) : (
                          <span className="text-slate-500 italic">ไม่พบการสังกัด</span>
                        )}
                      </td>

                      <td className="py-3 px-4">
                        {record.amount && record.amount > 0 ? (
                          <div className="font-mono font-bold text-amber-700">
                            ฿{record.amount.toLocaleString('th-TH', { minimumFractionDigits: 2 })}
                          </div>
                        ) : (
                          <span className="text-slate-400 font-mono text-xs">-</span>
                        )}
                        <span className="inline-flex items-center gap-1 mt-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                          <CheckCircle className="w-2.5 h-2.5" />
                          {record.status}
                        </span>
                      </td>

                      <td className="py-3 px-4 text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            onClick={() => setSelectedRecordForDetail(record)}
                            className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs transition"
                            title="ดู JSON Payload ภายใน"
                          >
                            <FileCode className="w-3.5 h-3.5 text-sky-600" />
                          </button>
                          <button
                            onClick={() => onOpenTransferModal(record.module_id)}
                            className="px-2 py-1 rounded-lg bg-sky-50 hover:bg-sky-600 text-sky-700 hover:text-white text-xs transition border border-sky-200"
                            title="ทดสอบย้ายโมดูลของเรคคอร์ดนี้"
                          >
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* JSON Payload Inspector Modal */}
      {selectedRecordForDetail && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-xl p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <FileCode className="w-5 h-5 text-sky-600" />
                <div>
                  <h4 className="font-bold text-slate-900 text-sm">
                    JSONB Payload: {selectedRecordForDetail.record_code}
                  </h4>
                  <p className="text-xs text-slate-600">{selectedRecordForDetail.title}</p>
                </div>
              </div>
              <button
                onClick={() => setSelectedRecordForDetail(null)}
                className="text-slate-600 hover:text-slate-900 text-xs font-semibold px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200"
              >
                ปิด
              </button>
            </div>

            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 font-mono text-xs text-emerald-800 overflow-x-auto max-h-72">
              <pre>{JSON.stringify(selectedRecordForDetail.payload, null, 2)}</pre>
            </div>

            <div className="text-xs text-slate-600 flex items-center justify-between">
              <span>Foreign Key: module_id = <code className="text-sky-700 font-bold">{selectedRecordForDetail.module_id}</code></span>
              <span className="text-emerald-700 font-bold">Decoupled Valid</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
