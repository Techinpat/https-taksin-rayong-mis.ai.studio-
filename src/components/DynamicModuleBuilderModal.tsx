/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * Taksin Rayong College of Technology and Vocational Education, Rayong PAO
 * MIS & ERP System - Dynamic Module Builder Wizard (Prompt 7)
 */

import React, { useState } from 'react';
import {
  Layers,
  Plus,
  Trash2,
  Sparkles,
  Check,
  X,
  ChevronRight,
  ChevronLeft
} from 'lucide-react';
import { Department, User, ModuleCustomField } from '../types/schema';

interface DynamicModuleBuilderModalProps {
  isOpen: boolean;
  onClose: () => void;
  departments: Department[];
  users: User[];
  currentUser: User;
  onModuleCreated: () => void;
}

export const DynamicModuleBuilderModal: React.FC<DynamicModuleBuilderModalProps> = ({
  isOpen,
  onClose,
  departments,
  users,
  currentUser,
  onModuleCreated
}) => {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Form State
  const [code, setCode] = useState('');
  const [nameTh, setNameTh] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('งานตามภารกิจวิทยาลัย');
  const [selectedDeptId, setSelectedDeptId] = useState(
    currentUser.department_id || departments[0]?.id || 'dept-plan'
  );
  const [selectedLeadId, setSelectedLeadId] = useState(currentUser.id);
  const [bubbleColor, setBubbleColor] = useState('#10b981');
  const [iconName] = useState('Layers');

  // Custom Fields Builder
  const [customFields, setCustomFields] = useState<ModuleCustomField[]>([
    {
      id: 'fld-1',
      field_name: 'project_budget',
      field_label: 'วงเงินงบประมาณที่ขอจัดสรร (บาท)',
      field_type: 'CURRENCY',
      required: true,
      placeholder: 'เช่น 250,000'
    },
    {
      id: 'fld-2',
      field_name: 'target_group',
      field_label: 'กลุ่มเป้าหมายนักศึกษา/บุคลากร',
      field_type: 'TEXT',
      required: true,
      placeholder: 'เช่น นักศึกษาสาขาแมคคาทรอนิกส์ ปวส.2'
    }
  ]);

  const [newFieldName, setNewFieldName] = useState('');
  const [newFieldLabel, setNewFieldLabel] = useState('');
  const [newFieldType, setNewFieldType] = useState<ModuleCustomField['field_type']>('TEXT');
  const [newFieldRequired, setNewFieldRequired] = useState(true);

  if (!isOpen) return null;

  const colorPalette = [
    '#10b981', // Emerald
    '#0ea5e9', // Sky
    '#6366f1', // Indigo
    '#8b5cf6', // Purple
    '#ec4899', // Pink
    '#f59e0b', // Amber
    '#14b8a6', // Teal
    '#f97316'  // Orange
  ];

  const handleAddCustomField = () => {
    if (!newFieldLabel.trim()) return;
    const cleanFieldName = newFieldName.trim() || newFieldLabel.toLowerCase().replace(/[^a-z0-9]/g, '_');
    const newField: ModuleCustomField = {
      id: `fld-${Date.now()}`,
      field_name: cleanFieldName,
      field_label: newFieldLabel.trim(),
      field_type: newFieldType,
      required: newFieldRequired
    };
    setCustomFields([...customFields, newField]);
    setNewFieldName('');
    setNewFieldLabel('');
    setNewFieldType('TEXT');
    setNewFieldRequired(true);
  };

  const handleRemoveField = (id: string) => {
    setCustomFields(customFields.filter((f) => f.id !== id));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await fetch('/api/modules/dynamic-create', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-user-id': currentUser.id
        },
        body: JSON.stringify({
          code: code.trim(),
          name_th: nameTh.trim(),
          name_en: nameEn.trim(),
          description: description.trim(),
          category,
          icon: iconName,
          color: bubbleColor,
          department_id: selectedDeptId,
          lead_user_id: selectedLeadId,
          custom_fields: customFields,
          custom_approval_flow: ['MODULE_LEAD', 'DEPARTMENT_HEAD', 'COLLEGE_DIRECTOR'],
          canvas_position: {
            x: 200 + Math.floor(Math.random() * 200),
            y: 150 + Math.floor(Math.random() * 150)
          }
        })
      });

      const data = await res.json();
      if (data.success) {
        onModuleCreated();
        onClose();
      } else {
        setError(data.error || 'สร้างโมดูลไม่สำเร็จ');
      }
    } catch {
      setError('เกิดข้อผิดพลาดในการเชื่อมต่อเซิร์ฟเวอร์');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs animate-fade-in">
      <div className="bg-white border border-slate-200 rounded-2xl max-w-2xl w-full max-h-[92vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="p-5 border-b border-slate-200 flex items-center justify-between bg-emerald-50/70">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-emerald-100 border border-emerald-200 rounded-xl text-emerald-700">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                ตัวสร้างโมดูลงานใหม่ (Dynamic Module Builder Wizard)
              </h3>
              <p className="text-xs text-slate-600">
                เพิ่มโมดูลงานใหม่ ปรากฏเป็น Bubble บน Canvas และผูกสายการอนุมัติแบบอัตโนมัติ
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-200/70 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Wizard Step Indicator */}
        <div className="px-6 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between text-xs font-medium">
          <div className="flex items-center gap-2">
            <span
              className={`w-6 h-6 rounded-full flex items-center justify-center font-bold text-xs ${
                step === 1 ? 'bg-emerald-600 text-white shadow-xs' : 'bg-slate-200 text-slate-600'
              }`}
            >
              1
            </span>
            <span className={step === 1 ? 'text-slate-900 font-bold' : 'text-slate-500'}>
              ข้อมูลและกลุ่มงาน
            </span>
          </div>
          <ChevronRight className="w-4 h-4 text-slate-400" />
          <div className="flex items-center gap-2">
            <span
              className={`w-6 h-6 rounded-full flex items-center justify-center font-bold text-xs ${
                step === 2 ? 'bg-emerald-600 text-white shadow-xs' : 'bg-slate-200 text-slate-600'
              }`}
            >
              2
            </span>
            <span className={step === 2 ? 'text-slate-900 font-bold' : 'text-slate-500'}>
              สี Bubble & สไตล์
            </span>
          </div>
          <ChevronRight className="w-4 h-4 text-slate-400" />
          <div className="flex items-center gap-2">
            <span
              className={`w-6 h-6 rounded-full flex items-center justify-center font-bold text-xs ${
                step === 3 ? 'bg-emerald-600 text-white shadow-xs' : 'bg-slate-200 text-slate-600'
              }`}
            >
              3
            </span>
            <span className={step === 3 ? 'text-slate-900 font-bold' : 'text-slate-500'}>
              Custom Fields & สรุป
            </span>
          </div>
        </div>

        {error && (
          <div className="mx-6 mt-4 p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-xs font-semibold">
            {error}
          </div>
        )}

        {/* Form Content */}
        <div className="p-6 overflow-y-auto space-y-4 text-xs">
          {/* STEP 1 */}
          {step === 1 && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="font-semibold text-slate-700">รหัสโมดูลงาน (Unique Code) *</label>
                  <input
                    type="text"
                    required
                    placeholder="เช่น MOD-EEC-01"
                    value={code}
                    onChange={(e) => setCode(e.target.value.toUpperCase())}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900 font-mono text-xs focus:outline-none focus:border-emerald-500 focus:bg-white"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="font-semibold text-slate-700">หมวดหมู่งาน</label>
                  <input
                    type="text"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    placeholder="เช่น งานตามภารกิจวิทยาลัย"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900 text-xs focus:outline-none focus:border-emerald-500 focus:bg-white"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="font-semibold text-slate-700">ชื่อโมดูลงาน (ภาษาไทย) *</label>
                <input
                  type="text"
                  required
                  placeholder="เช่น งานพัฒนาทักษะวิชาชีพ EEC และหุ่นยนต์อุตสาหกรรม"
                  value={nameTh}
                  onChange={(e) => setNameTh(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900 text-xs focus:outline-none focus:border-emerald-500 focus:bg-white font-medium"
                />
              </div>

              <div className="space-y-1.5">
                <label className="font-semibold text-slate-700">ชื่อโมดูลงาน (ภาษาอังกฤษ)</label>
                <input
                  type="text"
                  placeholder="e.g. EEC Robotics Skill Development Module"
                  value={nameEn}
                  onChange={(e) => setNameEn(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900 text-xs focus:outline-none focus:border-emerald-500 focus:bg-white"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="font-semibold text-slate-700">กลุ่มงานที่สังกัดเริ่มต้น *</label>
                  <select
                    value={selectedDeptId}
                    onChange={(e) => setSelectedDeptId(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900 text-xs focus:outline-none focus:border-emerald-500 focus:bg-white font-medium"
                  >
                    {departments.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name_th} ({d.code})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="font-semibold text-slate-700">หัวหน้างาน / ผู้รับผิดชอบโมดูล</label>
                  <select
                    value={selectedLeadId}
                    onChange={(e) => setSelectedLeadId(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900 text-xs focus:outline-none focus:border-emerald-500 focus:bg-white"
                  >
                    {users.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.full_name} ({u.position_title})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="font-semibold text-slate-700">คำอธิบายขอบเขตงานและหน้าที่รับผิดชอบ</label>
                <textarea
                  rows={2}
                  placeholder="ระบุหน้าที่ บทบาท และขอบเขตการดำเนินงานของโมดูลนี้..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900 text-xs focus:outline-none focus:border-emerald-500 focus:bg-white resize-none leading-relaxed"
                />
              </div>
            </div>
          )}

          {/* STEP 2 */}
          {step === 2 && (
            <div className="space-y-5">
              <div className="space-y-2">
                <label className="font-semibold text-slate-700">เลือกสี Bubble สำหรับแสดงบน Canvas:</label>
                <div className="flex flex-wrap items-center gap-3">
                  {colorPalette.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setBubbleColor(c)}
                      className={`w-9 h-9 rounded-full flex items-center justify-center transition-all ${
                        bubbleColor === c ? 'ring-4 ring-slate-300 scale-110 shadow-md' : 'opacity-85 hover:opacity-100'
                      }`}
                      style={{ backgroundColor: c }}
                    >
                      {bubbleColor === c && <Check className="w-4 h-4 text-white" />}
                    </button>
                  ))}
                </div>
              </div>

              {/* Live Preview Box */}
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                <span className="text-[11px] font-semibold text-slate-600">ตัวอย่าง Bubble บน Canvas:</span>
                <div className="flex items-center justify-center p-6 bg-white rounded-xl border border-dashed border-slate-300">
                  <div
                    className="px-4 py-2.5 rounded-full flex items-center gap-2.5 shadow-lg text-white font-medium border border-white/40 transition-all scale-105"
                    style={{
                      backgroundColor: bubbleColor,
                      boxShadow: `0 10px 25px -5px ${bubbleColor}50`
                    }}
                  >
                    <div className="p-1.5 bg-black/20 rounded-full">
                      <Layers className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-xs font-bold leading-tight">{nameTh || 'ชื่อโมดูลงานใหม่'}</div>
                      <div className="text-[10px] opacity-90 font-mono leading-tight">{code || 'MOD-CODE'}</div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-800 leading-relaxed text-[11px]">
                <strong>Decoupled Architecture Rule:</strong> ข้อมูลธุรกรรมทั้งหมดที่เกิดขึ้นภายใต้โมดูลนี้
                จะผูกติดกับ <code className="font-bold">module_id</code> เท่านั้น ทำให้ในอนาคตคุณสามารถลากย้าย Bubble นี้
                ข้ามไปยังกลุ่มงานอื่นได้ตลอดเวลา โดยข้อมูลไม่สูญหายและไม่ต้องแก้โค้ดโปรแกรม
              </div>
            </div>
          )}

          {/* STEP 3 */}
          {step === 3 && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="font-bold text-slate-900">ฟิลด์ข้อมูลกำหนดเอง (Custom Form Fields)</h4>
                  <p className="text-[11px] text-slate-500">กำหนดช่องกรอกข้อมูลสำหรับธุรกรรมในโมดูลนี้</p>
                </div>
              </div>

              {/* Fields List */}
              <div className="space-y-2">
                {customFields.map((f, i) => (
                  <div
                    key={f.id}
                    className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between text-xs"
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="w-5 h-5 bg-white border border-slate-300 text-slate-700 font-bold rounded-full flex items-center justify-center text-[10px] font-mono">
                        {i + 1}
                      </span>
                      <div>
                        <span className="font-semibold text-slate-900">{f.field_label}</span>
                        <div className="text-[10px] text-slate-500 font-mono">
                          {f.field_name} • [{f.field_type}] {f.required && '• จำเป็น'}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveField(f.id)}
                      className="p-1.5 text-slate-500 hover:text-rose-600 rounded-lg transition-colors"
                      title="ลบฟิลด์"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              {/* Add New Field Row */}
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2.5">
                <span className="font-semibold text-slate-700 text-[11px]">เพิ่มฟิลด์ใหม่:</span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    type="text"
                    placeholder="ป้ายชื่อฟิลด์ (ภาษาไทย)"
                    value={newFieldLabel}
                    onChange={(e) => setNewFieldLabel(e.target.value)}
                    className="px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs text-slate-900"
                  />
                  <select
                    value={newFieldType}
                    onChange={(e) => setNewFieldType(e.target.value as ModuleCustomField['field_type'])}
                    className="px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs text-slate-900 font-mono"
                  >
                    <option value="TEXT">TEXT (ข้อความสั้น)</option>
                    <option value="NUMBER">NUMBER (ตัวเลข)</option>
                    <option value="CURRENCY">CURRENCY (จำนวนเงิน)</option>
                    <option value="DATE">DATE (วันที่)</option>
                    <option value="FILE">FILE (เอกสารแนบ PDF/ZIP)</option>
                  </select>
                  <button
                    type="button"
                    onClick={handleAddCustomField}
                    className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded text-xs transition-colors flex items-center justify-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    เพิ่มฟิลด์
                  </button>
                </div>
              </div>

              {/* Summary Box */}
              <div className="p-3 bg-sky-50 border border-sky-200 rounded-xl space-y-1 text-slate-700 text-[11px]">
                <div className="font-bold text-slate-900">สายการอนุมัติเอกสารอัตโนมัติ (Default Workflow):</div>
                <div className="text-emerald-700 font-semibold">
                  ผู้ปฏิบัติงาน → หัวหน้างาน ({users.find((u) => u.id === selectedLeadId)?.full_name || 'Module Lead'}) → หัวหน้ากลุ่มงาน ({departments.find((d) => d.id === selectedDeptId)?.name_th}) → ผู้อำนวยการวิทยาลัยฯ
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer Navigation */}
        <div className="p-5 border-t border-slate-200 bg-slate-50 flex items-center justify-between">
          {step > 1 ? (
            <button
              type="button"
              onClick={() => setStep((prev) => (prev - 1) as 1 | 2 | 3)}
              className="px-4 py-2 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 text-xs font-semibold rounded-lg transition-colors flex items-center gap-1.5"
            >
              <ChevronLeft className="w-4 h-4" />
              ย้อนกลับ
            </button>
          ) : (
            <div />
          )}

          <div className="flex items-center gap-2.5">
            {step < 3 ? (
              <button
                type="button"
                disabled={step === 1 && (!code || !nameTh)}
                onClick={() => setStep((prev) => (prev + 1) as 1 | 2 | 3)}
                className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-200 disabled:text-slate-400 text-white text-xs font-semibold rounded-lg shadow-sm transition-all flex items-center gap-1.5"
              >
                <span>ถัดไป</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleSubmit}
                disabled={loading || !code || !nameTh}
                className="px-6 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-200 disabled:text-slate-400 text-white text-xs font-semibold rounded-lg shadow-sm transition-all flex items-center gap-1.5"
              >
                {loading ? 'กำลังสร้างโมดูล...' : 'สร้างโมดูลและขึ้น Bubble ทันที'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
