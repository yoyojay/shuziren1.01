import JSZip from 'jszip';
import { DIVISION_TO_ZONE } from '../data/armoryCatalog';
import { DigitalEmployee, ZoneId } from '../types/armory';

const ZONE_KEYWORDS: Record<ZoneId, string[]> = {
  engineering: [
    'code', 'dev', 'engineer', 'architect', 'frontend', 'backend', 'fullstack',
    'typescript', 'javascript', 'python', 'rust', 'go', 'java', 'cpp', 'swift',
    'kotlin', 'react', 'vue', 'next', 'node', 'review', 'refactor', 'api', 'debug',
    '开发', '研发', '工程', '架构', '代码', '前端', '后端', '编程',
  ],
  product: [
    'product', 'prd', 'design', 'ui', 'ux', 'figma', 'prototype', 'game', 'spatial',
    'visual', 'creative', '3d', 'animation', 'story',
    '产品', '设计', '交互', '需求', '原型', '视觉', '游戏', '空间计算',
  ],
  data: [
    'data', 'sql', 'bi', 'analytics', 'finance', 'gis', 'health', 'academic',
    'research', 'quant', 'stat', 'invest', 'medical',
    '数据', '分析', '科研', '学术', '金融', '财务', '地理', '医疗', '研报',
  ],
  growth: [
    'growth', 'marketing', 'seo', 'copy', 'content', 'social', 'brand', 'sales',
    'paid-media', 'douyin', 'wechat', 'xiaohongshu', 'deal', 'offer', 'lead',
    '增长', '营销', '文案', '内容', '社媒', '运营', '销售', '投放', '抖音', '小红书', '公众号',
  ],
  security: [
    'sec', 'security', 'devops', 'sre', 'audit', 'test', 'qa', 'project', 'support',
    'strategy', 'incident', 'compliance', 'privacy',
    '安全', '运维', '测试', '审计', '合规', '项目', '客服', '作战',
  ],
  orchestration: [
    'specialized', 'vertical', 'orchestr', 'manager', 'workflow', 'knowledge',
    '垂直', '行业', '编排', '总控', '协作',
  ],
};

const VALID_ZONES: ZoneId[] = [
  'engineering',
  'product',
  'data',
  'growth',
  'security',
  'orchestration',
];

function inferZone(path: string, content: string, explicitZone?: string): ZoneId {
  if (explicitZone) {
    const normalized = explicitZone.toLowerCase().trim();
    if (DIVISION_TO_ZONE[normalized]) return DIVISION_TO_ZONE[normalized];
    const direct = VALID_ZONES.find((z) => normalized.includes(z));
    if (direct) return direct;
  }

  const haystack = `${path} ${content.slice(0, 700)}`.toLowerCase();
  let bestZone: ZoneId = 'orchestration';
  let bestScore = 0;

  for (const zone of VALID_ZONES) {
    let score = 0;
    for (const kw of ZONE_KEYWORDS[zone]) {
      if (haystack.includes(kw)) {
        score += path.toLowerCase().includes(kw) ? 3 : 1;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestZone = zone;
    }
  }
  return bestZone;
}

function parseFrontmatter(raw: string): { meta: Record<string, string>; body: string } {
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!match) return { meta: {}, body: raw };
  const meta: Record<string, string> = {};
  for (const line of match[1].split(/\r?\n/)) {
    const idx = line.indexOf(':');
    if (idx > 0) {
      const key = line.slice(0, idx).trim().toLowerCase();
      const val = line.slice(idx + 1).trim().replace(/^["']|["']$/g, '');
      meta[key] = val;
    }
  }
  return { meta, body: match[2] };
}

function parseListValue(value?: string): string[] {
  if (!value) return [];
  const cleaned = value.replace(/^\[|\]$/g, '');
  return cleaned
    .split(/[,，|]/)
    .map((s) => s.trim().replace(/^["']|["']$/g, ''))
    .filter(Boolean);
}

const GENERIC_BASENAMES = new Set([
  'skill',
  'agent',
  'prompt',
  'system',
  'index',
  'readme',
  'definition',
  'profile',
  'persona',
]);

function extractSlugFromPath(path: string): string {
  const parts = path.split('/').filter(Boolean);
  const file = parts[parts.length - 1] || path;
  const base = file.replace(/\.(md|markdown|json|yaml|yml|txt|prompt)$/i, '');
  const baseLower = base.toLowerCase();
  const chosen =
    GENERIC_BASENAMES.has(baseLower) && parts.length >= 2
      ? parts[parts.length - 2]
      : base;

  return (
    chosen
      .toLowerCase()
      .replace(/[^a-z0-9\u4e00-\u9fa5-_]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'agent-unit'
  );
}

function extractLeadingCode(text: string): string | undefined {
  const m = text.match(/^(\d{3})[-_]/);
  return m ? m[1] : undefined;
}

function humanizeSlug(slug: string): string {
  return slug
    .replace(/^\d{3}[-_]/, '')
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

/**
 * Parses a structured Armory catalog.md table (like yoyojay/ai-agent-armory/catalog.md)
 * containing "## 中文名 · division（N）" headers and "| 001 | Name | Intro |" rows.
 */
export function parseCatalogMarkdown(
  rawContent: string,
  sourceOrigin: 'github-sync' | 'local-import',
): DigitalEmployee[] {
  const lines = rawContent.split(/\r?\n/);
  let currentDivZh = '综合能力';
  let currentDivEn = 'specialized';
  const employees: DigitalEmployee[] = [];

  for (const line of lines) {
    const hMatch = line.match(/^##\s+(.+?)\s*·\s*([a-z0-9-]+)\s*[（(](\d+)[）)]/i);
    if (hMatch) {
      currentDivZh = hMatch[1].trim();
      currentDivEn = hMatch[2].trim().toLowerCase();
      continue;
    }

    const rMatch = line.match(/^\|\s*(\d{3})\s*\|\s*(.+?)\s*\|\s*(.+?)\s*\|$/);
    if (rMatch) {
      const code = rMatch[1].trim();
      const rawAgent = rMatch[2].trim();
      const rawIntro = rMatch[3].trim();
      const isFreeOpen = rawAgent.includes('✅');

      const nameClean = rawAgent
        .replace(/✅/g, '')
        .replace(/^[\p{Emoji_Presentation}\p{Extended_Pictographic}\uFE0F\u200D]+\s*/u, '')
        .trim();

      const parts = rawIntro.split(/<br\s*\/?>/i);
      const summaryZh = (parts[0] || '').trim();
      const enPart = (parts[1] || '').trim();
      const enSplit = enPart.split(/\s+[—–-]\s+/);
      const roleEn = (enSplit[0] || nameClean).trim();
      const descEn = (enSplit.slice(1).join(' — ') || enPart).trim();

      const slug = `${code}-${roleEn.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'agent'}`;
      const zoneId = DIVISION_TO_ZONE[currentDivEn] || inferZone(currentDivEn, `${nameClean} ${summaryZh}`);
      const summary = summaryZh || descEn || roleEn;

      const systemPrompt = `---
code: "${code}"
name: ${slug}
title: ${nameClean || roleEn}
role: ${roleEn}
division: ${currentDivEn}
---

# #${code} ${nameClean || roleEn} (${roleEn})

## 所属方向
${currentDivZh} · \`${currentDivEn}\`

## 核心定位
${summary}

${descEn ? `## English Specification\n${descEn}\n` : ''}`;

      employees.push({
        id: `armory-${code}`,
        code,
        slug,
        name: (nameClean || roleEn).slice(0, 32),
        roleTitle: roleEn.slice(0, 44),
        zoneId,
        divisionId: currentDivEn,
        divisionName: currentDivZh,
        isFreeOpen,
        summary: summary.slice(0, 150),
        capabilities: [currentDivZh, roleEn, '标准化交付工作流'],
        tools: ['filesystem', 'docs-writer'],
        recommendedModel: 'Claude Sonnet / Gemini Pro',
        sourcePath: `agents/${currentDivEn}/${slug}.md`,
        sourceOrigin,
        tokenEstimate: Math.max(260, Math.round(systemPrompt.length / 3)),
        systemPrompt,
      });
    }
  }

  return employees;
}

function normalizeJsonObjectToEmployee(
  obj: Record<string, unknown>,
  path: string,
  sourceOrigin: 'github-sync' | 'local-import',
  index: number,
): DigitalEmployee | null {
  const rawSlug = String(obj.slug || obj.id || obj.key || '').trim();
  const slug = rawSlug
    ? rawSlug
        .toLowerCase()
        .replace(/[^a-z0-9\u4e00-\u9fa5-_]+/g, '-')
        .replace(/^-+|-+$/g, '')
    : extractSlugFromPath(path);

  const code = obj.code ? String(obj.code).padStart(3, '0') : extractLeadingCode(slug);
  const name = String(obj.name || obj.title || obj.displayName || humanizeSlug(slug)).trim();
  if (!name) return null;

  const roleTitle = String(
    obj.role || obj.roleTitle || obj.subtitle || obj.category || obj.department || 'Digital Agent',
  ).trim();
  const summary = String(
    obj.description || obj.summary || obj.bio || `来自仓库文件 ${path} 的数字员工能力定义。`,
  ).trim();

  const capRaw = obj.capabilities || obj.skills || obj.tags || obj.abilities;
  const capabilities = Array.isArray(capRaw)
    ? capRaw.map(String).filter(Boolean).slice(0, 6)
    : ['专业领域执行', '结构化交付输出'];

  const toolRaw = obj.tools || obj.mcps || obj.permissions;
  const tools = Array.isArray(toolRaw)
    ? toolRaw.map(String).filter(Boolean).slice(0, 6)
    : ['filesystem', 'context-read'];

  const promptBody = String(
    obj.systemPrompt ||
      obj.system_prompt ||
      obj.prompt ||
      obj.instructions ||
      obj.content ||
      JSON.stringify(obj, null, 2),
  );

  return {
    id: code ? `armory-${code}` : `${sourceOrigin}-${slug}-${index}`,
    code,
    slug,
    name: name.slice(0, 32),
    roleTitle: roleTitle.slice(0, 44),
    zoneId: inferZone(
      path,
      `${name} ${summary} ${roleTitle} ${capabilities.join(' ')}`,
      String(obj.zone || obj.category || obj.department || obj.division || ''),
    ),
    divisionId: obj.division ? String(obj.division) : undefined,
    divisionName: obj.divisionName ? String(obj.divisionName) : undefined,
    isFreeOpen: true,
    summary: summary.slice(0, 150),
    capabilities,
    tools,
    recommendedModel: String(obj.model || obj.recommendedModel || 'Gemini Pro / Claude Sonnet'),
    sourcePath: path,
    sourceOrigin,
    tokenEstimate: Math.max(250, Math.round(promptBody.length / 3)),
    systemPrompt: promptBody,
  };
}

export function parseDocumentToEmployees(
  path: string,
  rawContent: string,
  sourceOrigin: 'github-sync' | 'local-import',
  startIndex: number,
): DigitalEmployee[] {
  const trimmed = rawContent.trim();
  if (!trimmed) return [];

  // Detect catalog.md multi-row table format first!
  if (path.toLowerCase().endsWith('catalog.md') || /^\|\s*001\s*\|/m.test(trimmed)) {
    const tableAgents = parseCatalogMarkdown(trimmed, sourceOrigin);
    if (tableAgents.length >= 5) return tableAgents;
  }

  if (path.toLowerCase().endsWith('.json')) {
    try {
      const parsed = JSON.parse(trimmed) as unknown;
      if (Array.isArray(parsed)) {
        const out: DigitalEmployee[] = [];
        parsed.forEach((item, idx) => {
          if (item && typeof item === 'object' && !Array.isArray(item)) {
            const emp = normalizeJsonObjectToEmployee(
              item as Record<string, unknown>,
              path,
              sourceOrigin,
              startIndex + idx,
            );
            if (emp) out.push(emp);
          }
        });
        return out;
      }

      if (parsed && typeof parsed === 'object') {
        const rec = parsed as Record<string, unknown>;
        const listCandidate =
          rec.agents || rec.employees || rec.skills || rec.items || rec.roster || rec.catalog || rec.entries;
        if (Array.isArray(listCandidate) && listCandidate.length > 0) {
          const out: DigitalEmployee[] = [];
          listCandidate.forEach((item, idx) => {
            if (item && typeof item === 'object' && !Array.isArray(item)) {
              const emp = normalizeJsonObjectToEmployee(
                item as Record<string, unknown>,
                path,
                sourceOrigin,
                startIndex + idx,
              );
              if (emp) out.push(emp);
            }
          });
          if (out.length > 0) return out;
        }
        const single = normalizeJsonObjectToEmployee(rec, path, sourceOrigin, startIndex);
        return single ? [single] : [];
      }
      return [];
    } catch {
      return [];
    }
  }

  const slug = extractSlugFromPath(path);
  const code = extractLeadingCode(slug);
  const { meta, body } = parseFrontmatter(trimmed);
  const headingMatch = body.match(/^#\s+(.+)$/m);
  const cleanHeading = headingMatch?.[1]
    ?.replace(/[*_`]/g, '')
    .replace(/^[\p{Emoji_Presentation}\p{Extended_Pictographic}\uFE0F\u200D]+\s*/u, '')
    .trim();

  const name = meta.title || meta.name || cleanHeading || humanizeSlug(slug);
  const roleTitle = meta.role || meta.category || meta.division || humanizeSlug(slug);

  const paragraphs = body
    .split(/\r?\n\r?\n/)
    .map((p) => p.replace(/^#+\s+.*$/gm, '').trim())
    .filter((p) => p.length > 10 && !p.startsWith('```') && !p.startsWith('---'));

  const summary =
    meta.description ||
    meta.summary ||
    paragraphs[0]?.replace(/\s+/g, ' ').slice(0, 130) ||
    `从 ${path} 解析导入的数字员工能力单元。`;

  const bulletMatches = Array.from(body.matchAll(/^[-*]\s+(.{3,52})$/gm))
    .map((m) => m[1].replace(/\*\*/g, '').trim())
    .slice(0, 4);

  const metaCaps = parseListValue(meta.capabilities || meta.tags || meta.skills);
  const capabilities =
    metaCaps.length > 0
      ? metaCaps.slice(0, 5)
      : bulletMatches.length > 0
        ? bulletMatches
        : ['领域提示词执行', '结构化交付输出'];

  const metaTools = parseListValue(meta.tools || meta.mcps);
  const tools = metaTools.length > 0 ? metaTools.slice(0, 5) : ['filesystem', 'docs-writer'];

  return [
    {
      id: code ? `armory-${code}` : `${sourceOrigin}-${slug}-${startIndex}`,
      code,
      slug,
      name: name.slice(0, 32),
      roleTitle: roleTitle.slice(0, 44),
      zoneId: inferZone(
        path,
        `${name} ${summary} ${body}`,
        meta.zone || meta.category || meta.department || meta.division,
      ),
      divisionId: meta.division || undefined,
      isFreeOpen: true,
      summary,
      capabilities,
      tools,
      recommendedModel: meta.model || 'Claude Sonnet / Gemini Pro',
      sourcePath: path,
      sourceOrigin,
      tokenEstimate: Math.max(250, Math.round(trimmed.length / 3)),
      systemPrompt: trimmed,
    },
  ];
}

/**
 * Merges catalog entries (e.g., 289 rows from catalog.md) with full individual .md files
 * so any matching SKU code (008, 011, 152, etc.) receives its complete full prompt!
 */
function mergeEmployeesByCode(list: DigitalEmployee[]): DigitalEmployee[] {
  const byCode = new Map<string, DigitalEmployee>();
  const noCode: DigitalEmployee[] = [];

  for (const emp of list) {
    if (!emp.code) {
      noCode.push(emp);
      continue;
    }
    const existing = byCode.get(emp.code);
    if (!existing) {
      byCode.set(emp.code, emp);
    } else {
      // Keep the richer prompt (longer systemPrompt) while preserving Chinese division metadata
      const richerPrompt =
        emp.systemPrompt.length > existing.systemPrompt.length
          ? emp.systemPrompt
          : existing.systemPrompt;
      const richerPath =
        emp.systemPrompt.length > existing.systemPrompt.length
          ? emp.sourcePath
          : existing.sourcePath;
      byCode.set(emp.code, {
        ...existing,
        sourcePath: richerPath,
        isFreeOpen: existing.isFreeOpen || emp.isFreeOpen,
        systemPrompt: richerPrompt,
        tokenEstimate: Math.max(existing.tokenEstimate, emp.tokenEstimate),
      });
    }
  }

  return [...Array.from(byCode.values()), ...noCode];
}

const ROOT_ONLY_SKIP = new Set([
  'readme.md',
  'license.md',
  'changelog.md',
  'contributing.md',
  'code_of_conduct.md',
  'security.md',
]);

const ALWAYS_SKIP_FILES = new Set([
  'package.json',
  'package-lock.json',
  'pnpm-lock.yaml',
  'yarn.lock',
  'tsconfig.json',
  'tsconfig.node.json',
  'eslint.config.json',
  '.eslintrc.json',
  '.prettierrc.json',
  'metadata.json',
]);

function isAgentCandidatePath(rawPath: string): boolean {
  const normalized = rawPath.replace(/\\/g, '/').replace(/^\.\//, '');
  const parts = normalized.split('/').filter(Boolean);
  if (parts.length === 0) return false;

  const lower = normalized.toLowerCase();
  const base = parts[parts.length - 1].toLowerCase();

  if (ALWAYS_SKIP_FILES.has(base)) return false;
  if (
    lower.includes('/node_modules/') ||
    lower.startsWith('node_modules/') ||
    lower.includes('/.git/') ||
    lower.startsWith('.git/') ||
    lower.startsWith('.github/') ||
    lower.includes('/__macosx/') ||
    base.startsWith('._')
  ) {
    return false;
  }

  if (ROOT_ONLY_SKIP.has(base) && parts.length <= 2) {
    return false;
  }

  return /\.(md|markdown|json|yaml|yml|txt|prompt)$/i.test(base);
}

export interface RepoSyncProgress {
  loaded: number;
  total: number;
  stage: string;
}

export interface GitHubSyncResult {
  employees: DigitalEmployee[];
  branch: string;
  totalFilesScanned: number;
}

export async function fetchGitHubRepoAgents(
  owner: string,
  repo: string,
  requestedBranch?: string,
  onProgress?: (p: RepoSyncProgress) => void,
): Promise<GitHubSyncResult> {
  const cleanOwner = owner.trim();
  const cleanRepo = repo.trim().replace(/\.git$/, '');

  if (!cleanOwner || !cleanRepo) {
    throw new Error('请输入完整的 GitHub 用户名与仓库名。');
  }

  onProgress?.({ loaded: 0, total: 1, stage: '正在连接 GitHub 仓库...' });

  const repoResp = await fetch(`https://api.github.com/repos/${cleanOwner}/${cleanRepo}`, {
    headers: { Accept: 'application/vnd.github+json' },
  });

  if (repoResp.status === 404) {
    throw new Error(
      `无法公开访问 ${cleanOwner}/${cleanRepo}（返回 404）。请确认仓库名正确且已设为公开，或直接导入仓库 ZIP 压缩包。`,
    );
  }
  if (repoResp.status === 403) {
    throw new Error('GitHub API 公开请求频次暂时受限，建议使用下方「导入 ZIP / 本地文件夹」瞬间加载。');
  }
  if (!repoResp.ok) {
    throw new Error(`连接 GitHub 失败（HTTP ${repoResp.status}）。`);
  }

  const repoMeta = (await repoResp.json()) as { default_branch?: string };
  const branch = requestedBranch?.trim() || repoMeta.default_branch || 'main';

  onProgress?.({ loaded: 0, total: 1, stage: `正在扫描 ${branch} 分支文件树...` });

  const treeResp = await fetch(
    `https://api.github.com/repos/${cleanOwner}/${cleanRepo}/git/trees/${encodeURIComponent(branch)}?recursive=1`,
    { headers: { Accept: 'application/vnd.github+json' } },
  );

  if (!treeResp.ok) {
    throw new Error(`无法读取分支/提交 ${branch} 的目录树（HTTP ${treeResp.status}）。`);
  }

  const treeData = (await treeResp.json()) as {
    tree?: Array<{ path: string; type: string; size?: number }>;
  };

  const candidates = (treeData.tree || [])
    .filter(
      (node) =>
        node.type === 'blob' &&
        isAgentCandidatePath(node.path) &&
        (node.size || 0) < 1_500_000,
    )
    .slice(0, 1000);

  if (candidates.length === 0) {
    throw new Error(`在 ${cleanOwner}/${cleanRepo} (${branch}) 中未检测到数字员工定义文件。`);
  }

  const collected: DigitalEmployee[] = [];
  const batchSize = 12;
  let completed = 0;

  for (let i = 0; i < candidates.length; i += batchSize) {
    const batch = candidates.slice(i, i + batchSize);
    const batchResults = await Promise.all(
      batch.map(async (node, offset) => {
        try {
          const encodedPath = node.path.split('/').map(encodeURIComponent).join('/');
          // Try raw.githubusercontent.com first; fallback to GitHub contents raw API if Varnish 503 occurs
          let fileResp = await fetch(
            `https://raw.githubusercontent.com/${cleanOwner}/${cleanRepo}/${encodeURIComponent(branch)}/${encodedPath}`,
          );
          if (!fileResp.ok) {
            fileResp = await fetch(
              `https://api.github.com/repos/${cleanOwner}/${cleanRepo}/contents/${encodedPath}?ref=${encodeURIComponent(branch)}`,
              { headers: { Accept: 'application/vnd.github.raw+json' } },
            );
          }
          if (!fileResp.ok) return [];
          const text = await fileResp.text();
          return parseDocumentToEmployees(node.path, text, 'github-sync', i + offset);
        } catch {
          return [];
        } finally {
          completed += 1;
          onProgress?.({
            loaded: completed,
            total: candidates.length,
            stage: `正在拉取仓库资产 (${completed} / ${candidates.length})`,
          });
        }
      }),
    );

    for (const list of batchResults) {
      collected.push(...list);
    }
  }

  const employees = mergeEmployeesByCode(collected);
  if (employees.length === 0) {
    throw new Error('已扫描仓库文件，但未能解析出有效的数字员工能力定义。');
  }

  return {
    employees,
    branch,
    totalFilesScanned: candidates.length,
  };
}

export async function parseLocalVaultFiles(
  fileList: FileList | File[],
  onProgress?: (p: RepoSyncProgress) => void,
): Promise<DigitalEmployee[]> {
  const rawFiles = Array.from(fileList);
  if (rawFiles.length === 1 && rawFiles[0].name.toLowerCase().endsWith('.zip')) {
    return parseZipVaultArchive(rawFiles[0], onProgress);
  }

  const files = rawFiles.filter((f) => {
    const relPath = (f as File & { webkitRelativePath?: string }).webkitRelativePath || f.name;
    return isAgentCandidatePath(relPath) && f.size < 2_000_000;
  });

  const collected: DigitalEmployee[] = [];
  const batchSize = 24;
  let completed = 0;

  for (let i = 0; i < files.length; i += batchSize) {
    const batch = files.slice(i, i + batchSize);
    const batchRes = await Promise.all(
      batch.map(async (file, offset) => {
        const relPath = (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name;
        const text = await file.text();
        completed += 1;
        onProgress?.({
          loaded: completed,
          total: files.length,
          stage: `正在解析本地仓库文件 (${completed} / ${files.length})`,
        });
        return parseDocumentToEmployees(relPath, text, 'local-import', i + offset);
      }),
    );
    for (const list of batchRes) {
      collected.push(...list);
    }
  }

  return mergeEmployeesByCode(collected);
}

export async function parseZipVaultArchive(
  zipFile: File,
  onProgress?: (p: RepoSyncProgress) => void,
): Promise<DigitalEmployee[]> {
  onProgress?.({ loaded: 0, total: 1, stage: `正在解压 ${zipFile.name}...` });
  const zip = await JSZip.loadAsync(zipFile);

  const entries: Array<{ path: string; entry: JSZip.JSZipObject }> = [];
  zip.forEach((relPath, entry) => {
    if (!entry.dir && isAgentCandidatePath(relPath)) {
      entries.push({ path: relPath, entry });
    }
  });

  if (entries.length === 0) {
    throw new Error(`压缩包 ${zipFile.name} 中未检测到 .md / .json / .yaml 数字员工定义文件。`);
  }

  const collected: DigitalEmployee[] = [];
  const batchSize = 32;
  let completed = 0;

  for (let i = 0; i < entries.length; i += batchSize) {
    const batch = entries.slice(i, i + batchSize);
    const batchRes = await Promise.all(
      batch.map(async ({ path, entry }, offset) => {
        const text = await entry.async('text');
        completed += 1;
        onProgress?.({
          loaded: completed,
          total: entries.length,
          stage: `正在上架数字员工 (${completed} / ${entries.length})`,
        });
        return parseDocumentToEmployees(path, text, 'local-import', i + offset);
      }),
    );
    for (const list of batchRes) {
      collected.push(...list);
    }
  }

  return mergeEmployeesByCode(collected);
}
