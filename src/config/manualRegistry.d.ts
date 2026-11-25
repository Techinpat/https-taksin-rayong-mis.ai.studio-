export interface ManualStepItem {
  stepNumber: number;
  title: string;
  detail: string;
  /** CSS Selector หรือ Element ID สำหรับชี้จุด Spotlight Tour โดยไม่ต้องแก้ไขโค้ดโมดูลเดิม (เช่น "#btn-save", ".form-input") */
  selector?: string;
}

export interface TourSelectorItem {
  step: number;
  selector: string;
  title: string;
  text: string;
}

export interface ModuleManualEntry {
  moduleId: string;
  menuName: string;
  group: string;
  targetRoles: string[];
  description: string;
  steps: ManualStepItem[];
  /** รายการชี้จุด Interactive Tour ผ่าน CSS Selector / Element ID (ไม่กระทบโค้ดเดิม) */
  tourSelectors?: TourSelectorItem[];
  tips?: string;
  keywords?: string[];
}

export interface DynamicExternalModuleInput {
  id: string;
  title?: string;
  short_label?: string;
  group_name?: string;
  description?: string;
  allowed_roles?: string[];
}

export const MANUAL_REGISTRY: Record<string, ModuleManualEntry>;

export function registerModuleManual(
  entry: Partial<ModuleManualEntry> & { moduleId: string; menuName: string }
): void;

export function resolveModuleManual(
  moduleId: string,
  dynamicExternalModules?: DynamicExternalModuleInput[]
): ModuleManualEntry;

export function formatManualKnowledgeForAi(
  activeModuleId?: string,
  dynamicExternalModules?: DynamicExternalModuleInput[]
): string;
