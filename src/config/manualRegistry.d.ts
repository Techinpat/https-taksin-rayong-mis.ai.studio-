export interface ManualStepItem {
  stepNumber: number;
  title: string;
  detail: string;
}

export interface ModuleManualEntry {
  moduleId: string;
  menuName: string;
  group: string;
  targetRoles: string[];
  description: string;
  steps: ManualStepItem[];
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

export function registerModuleManual(entry: Partial<ModuleManualEntry> & { moduleId: string; menuName: string }): void;

export function resolveModuleManual(
  moduleId: string,
  dynamicExternalModules?: DynamicExternalModuleInput[]
): ModuleManualEntry;

export function formatManualKnowledgeForAi(
  activeModuleId?: string,
  dynamicExternalModules?: DynamicExternalModuleInput[]
): string;
