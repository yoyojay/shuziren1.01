import armory289Raw from './armory289Data.json';
import { AisleZone, DigitalEmployee, DivisionMeta, StarterPack, ZoneId } from '../types/armory';

export const DEFAULT_REPO_OWNER = 'yoyojay';
export const DEFAULT_REPO_NAME = 'ai-agent-armory';
export const DEFAULT_REPO_BRANCH = 'main';
export const DEFAULT_REPO_URL = `https://github.com/${DEFAULT_REPO_OWNER}/${DEFAULT_REPO_NAME}`;

export const DIVISION_TO_ZONE: Record<string, ZoneId> = {
  engineering: 'engineering',
  design: 'product',
  product: 'product',
  'game-development': 'product',
  'spatial-computing': 'product',
  academic: 'data',
  finance: 'data',
  gis: 'data',
  healthcare: 'data',
  research: 'data',
  marketing: 'growth',
  'paid-media': 'growth',
  sales: 'growth',
  security: 'security',
  testing: 'security',
  'project-management': 'security',
  support: 'security',
  strategy: 'security',
  specialized: 'orchestration',
};

export const AISLE_ZONES: AisleZone[] = [
  {
    id: 'engineering',
    code: 'A1',
    name: '开发工程区',
    enName: 'Engineering',
    description: '全栈开发、架构设计、AI/RAG 工程、移动端与基础设施研发',
    accentHex: '#d97706',
    accentNum: 0xd97706,
    side: 'west',
    rowIndex: 0,
    cameraPos: [-5.2, 2.75, -11.5],
    cameraTarget: [-11.6, 2.35, -11.5],
  },
  {
    id: 'product',
    code: 'A2',
    name: '视觉产品与游戏区',
    enName: 'Design · Product · Game · Spatial',
    description: '视觉设计、产品管理、游戏研发与空间计算方向',
    accentHex: '#2563eb',
    accentNum: 0x2563eb,
    side: 'east',
    rowIndex: 0,
    cameraPos: [5.2, 2.75, -11.5],
    cameraTarget: [11.6, 2.35, -11.5],
  },
  {
    id: 'data',
    code: 'A3',
    name: '科研金融与地理区',
    enName: 'Academic · Finance · GIS · Health',
    description: '学术研究、财务金融、地理空间 GIS、医疗健康与深度研究',
    accentHex: '#059669',
    accentNum: 0x059669,
    side: 'west',
    rowIndex: 1,
    cameraPos: [-5.2, 2.75, -0.5],
    cameraTarget: [-11.6, 2.35, -0.5],
  },
  {
    id: 'growth',
    code: 'A4',
    name: '增长投放与销售区',
    enName: 'Marketing · Paid Media · Sales',
    description: '增长营销、自媒体内容矩阵、付费投放与销售转化方向',
    accentHex: '#dc2626',
    accentNum: 0xdc2626,
    side: 'east',
    rowIndex: 1,
    cameraPos: [5.2, 2.75, -0.5],
    cameraTarget: [11.6, 2.35, -0.5],
  },
  {
    id: 'security',
    code: 'A5',
    name: '安全测试与作战区',
    enName: 'Security · Testing · Strategy · Ops',
    description: '安全合规、测试质量、作战手册、项目交付与客户支持',
    accentHex: '#4f46e5',
    accentNum: 0x4f46e5,
    side: 'west',
    rowIndex: 2,
    cameraPos: [-5.2, 2.75, 10.5],
    cameraTarget: [-11.6, 2.35, 10.5],
  },
  {
    id: 'orchestration',
    code: 'A6',
    name: '垂直行业专精区',
    enName: 'Specialized Verticals',
    description: '覆盖各垂直业务与专业岗位的 58 位领域专家智能体',
    accentHex: '#0d9488',
    accentNum: 0x0d9488,
    side: 'east',
    rowIndex: 2,
    cameraPos: [5.2, 2.75, 10.5],
    cameraTarget: [11.6, 2.35, 10.5],
  },
];

export const ZONE_MAP: Record<string, AisleZone> = Object.fromEntries(
  AISLE_ZONES.map((z) => [z.id, z]),
);

interface Raw289Entry {
  code: string;
  slug: string;
  name: string;
  roleTitle: string;
  divisionId: string;
  divisionName: string;
  summary: string;
  enDescription: string;
  isFreeOpen: boolean;
  sourcePath: string;
  fullPrompt: string | null;
}

interface Raw289File {
  divisions: Array<{ id: string; nameZh: string; count: number }>;
  entries: Raw289Entry[];
}

const rawCatalog = armory289Raw as Raw289File;

export const ARMORY_DIVISIONS: DivisionMeta[] = rawCatalog.divisions.map((d) => ({
  id: d.id,
  nameZh: d.nameZh,
  count: d.count,
  zoneId: DIVISION_TO_ZONE[d.id] || 'orchestration',
}));

function buildDefaultToolsForDivision(divisionId: string): string[] {
  switch (divisionId) {
    case 'engineering':
      return ['filesystem', 'terminal', 'git', 'code-search'];
    case 'design':
    case 'spatial-computing':
    case 'game-development':
      return ['design-spec', 'filesystem', 'asset-brief'];
    case 'marketing':
    case 'paid-media':
    case 'sales':
      return ['docs-writer', 'web-search', 'analytics-read'];
    case 'security':
    case 'testing':
      return ['git-read', 'test-runner', 'audit-scanner'];
    case 'finance':
    case 'gis':
    case 'academic':
    case 'research':
      return ['web-search', 'python-sandbox', 'table-builder'];
    default:
      return ['filesystem', 'docs-writer', 'web-search'];
  }
}

function buildCapabilitiesFromSummary(entry: Raw289Entry): string[] {
  const parts = entry.summary
    .split(/[，,、；;。\s]+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 2 && s.length <= 24);
  if (parts.length >= 2) {
    return parts.slice(0, 4);
  }
  return [
    `${entry.divisionName}专精执行`,
    entry.roleTitle,
    '标准化工作流与交付物清单',
  ];
}

function buildCatalogPromptFallback(entry: Raw289Entry): string {
  return `---
code: "${entry.code}"
name: ${entry.slug}
title: ${entry.name}
role: ${entry.roleTitle}
division: ${entry.divisionId}
status: catalog-locked
---

# #${entry.code} ${entry.name} (${entry.roleTitle})

## 所属方向
${entry.divisionName} · \`${entry.divisionId}\`

## 核心定位
${entry.summary}

## English Specification
${entry.enDescription || entry.roleTitle}

## 资产说明
- 本条为 AI Agent Armory 289 全目录选购编号 **#${entry.code}** 的标准结构化配置。
- 如需完整深度人格文件（含完整红线规则、SOP 与示例模板），可凭选购编号 **#${entry.code}** 解锁，或在「导入仓库」中直接拖入你的完整私有仓库 ZIP 压缩包自动替换为全文。`;
}

export const DEFAULT_EMPLOYEES: DigitalEmployee[] = rawCatalog.entries.map((entry) => {
  const zoneId = DIVISION_TO_ZONE[entry.divisionId] || 'orchestration';
  const promptText = entry.fullPrompt || buildCatalogPromptFallback(entry);
  return {
    id: `armory-${entry.code}`,
    code: entry.code,
    slug: entry.slug,
    name: entry.name,
    roleTitle: entry.roleTitle,
    zoneId,
    divisionId: entry.divisionId,
    divisionName: entry.divisionName,
    isFreeOpen: entry.isFreeOpen,
    summary: entry.summary,
    capabilities: buildCapabilitiesFromSummary(entry),
    tools: buildDefaultToolsForDivision(entry.divisionId),
    recommendedModel: 'Claude Sonnet / Gemini Pro',
    sourcePath: entry.sourcePath,
    sourceOrigin: 'vault-default',
    tokenEstimate: Math.max(260, Math.round(promptText.length / 3)),
    systemPrompt: promptText,
  };
});

export const STARTER_PACKS: StarterPack[] = [
  {
    id: 'pack-free-10',
    name: '免费开放 10 强开箱包',
    subtitle: '仓库公开的 10 位完整深度人格提示词，开箱即用',
    employeeIds: [
      'armory-008',
      'armory-011',
      'armory-015',
      'armory-018',
      'armory-023',
      'armory-130',
      'armory-149',
      'armory-152',
      'armory-176',
      'armory-179',
    ],
    orchestrationMode: 'orchestrator',
  },
  {
    id: 'pack-growth-matrix',
    name: '爆款内容与流量增长战队',
    subtitle: '小红书、抖音、公众号、视觉叙事与引流钩子全闭环',
    employeeIds: [
      'armory-152',
      'armory-130',
      'armory-149',
      'armory-008',
      'armory-015',
      'armory-179',
    ],
    orchestrationMode: 'pipeline',
  },
  {
    id: 'pack-fullstack-qa',
    name: '全栈工程与严格验收组',
    subtitle: '软件架构、前后端、AI 工程、代码审查与现实检查官',
    employeeIds: [
      'armory-018',
      'armory-023',
      'armory-039',
      'armory-065',
      'armory-283',
      'armory-285',
    ],
    orchestrationMode: 'orchestrator',
  },
  {
    id: 'pack-b2b-deal',
    name: 'B2B 成单与商业变现战队',
    subtitle: '产品设计、成单策略、引流 Offer 与战略参谋协同',
    employeeIds: [
      'armory-011',
      'armory-176',
      'armory-179',
      'armory-014',
      'armory-289',
    ],
    orchestrationMode: 'parallel',
  },
];
