export type ZoneId =
  | 'engineering'
  | 'product'
  | 'data'
  | 'growth'
  | 'security'
  | 'orchestration';

export type OrchestrationMode = 'orchestrator' | 'pipeline' | 'parallel';

export type TargetRuntime =
  | 'claude-cursor'
  | 'multi-agent-framework'
  | 'mcp-json'
  | 'universal-markdown';

export interface DivisionMeta {
  id: string;
  nameZh: string;
  count: number;
  zoneId: ZoneId;
}

export interface AisleZone {
  id: ZoneId;
  code: string; // A1..A6
  name: string;
  enName: string;
  description: string;
  accentHex: string;
  accentNum: number;
  side: 'west' | 'east';
  rowIndex: number; // 0, 1, 2
  cameraPos: [number, number, number];
  cameraTarget: [number, number, number];
}

export interface DigitalEmployee {
  id: string;
  code?: string; // e.g., "001" .. "289"
  slug: string;
  name: string;
  roleTitle: string;
  zoneId: ZoneId;
  divisionId?: string;
  divisionName?: string;
  isFreeOpen?: boolean;
  summary: string;
  capabilities: string[];
  tools: string[];
  recommendedModel: string;
  sourcePath: string;
  sourceOrigin: 'vault-default' | 'github-sync' | 'local-import' | 'custom';
  tokenEstimate: number;
  systemPrompt: string;
}

export interface StarterPack {
  id: string;
  name: string;
  subtitle: string;
  employeeIds: string[];
  orchestrationMode: OrchestrationMode;
}

export interface BundleConfig {
  name: string;
  description: string;
  runtime: TargetRuntime;
  orchestrationMode: OrchestrationMode;
  includeInstallScript: boolean;
}

export interface SavedBundle {
  id: string;
  name: string;
  description: string;
  employeeIds: string[];
  runtime: TargetRuntime;
  orchestrationMode: OrchestrationMode;
  createdAt: string;
}

export interface RepoSourceState {
  owner: string;
  repo: string;
  branch: string;
  sourceLabel: string;
  mode: 'default-catalog' | 'github-live' | 'local-folder';
  lastSyncedAt: string | null;
  itemCount: number;
}

export interface MatchPersonaInput {
  persona: string;
  need: string;
  teamSize: 'lean' | 'standard' | 'full';
  preferFreeOpen: boolean;
}

export interface PickListItem {
  employeeId: string;
  reason: string;
  roleInSquad: string;
  matchScore: number;
}

export interface RequisitionSlip {
  id: string;
  title: string;
  persona: string;
  need: string;
  summary: string;
  createdAt: string;
  items: PickListItem[];
}

export type CameraPresetId = 'overview' | 'reception' | 'packaging' | ZoneId;
