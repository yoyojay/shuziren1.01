import JSZip from 'jszip';
import { ZONE_MAP } from '../data/armoryCatalog';
import { BundleConfig, DigitalEmployee, RepoSourceState } from '../types/armory';

export interface GeneratedBundleFile {
  path: string;
  content: string;
  language: 'markdown' | 'json' | 'bash';
}

const RUNTIME_LABELS: Record<BundleConfig['runtime'], string> = {
  'claude-cursor': 'Claude Code / Cursor / Windsurf (.claude & AGENTS.md)',
  'multi-agent-framework': 'Multi-Agent Framework (CrewAI / AutoGen / OpenClaw)',
  'mcp-json': 'Standard MCP & JSON Registry',
  'universal-markdown': 'Universal Markdown System Prompts',
};

const MODE_LABELS: Record<BundleConfig['orchestrationMode'], string> = {
  orchestrator: '主控路由协作 (Orchestrator Hub)',
  pipeline: '流水线接力协作 (Sequential Pipeline)',
  parallel: '并行专家评审组 (Parallel Squad)',
};

export function buildSkuOrderSummary(employees: DigitalEmployee[], packName: string): string {
  const freeList = employees.filter((e) => e.isFreeOpen);
  const lockedList = employees.filter((e) => !e.isFreeOpen);

  return [
    `AI Agent Armory 员工超市选购清单 — ${packName}`,
    `总计：${employees.length} 位数字员工（免费开放完整版 ${freeList.length} 位 / 目录编号项 ${lockedList.length} 位）`,
    `编号速览：${employees.map((e) => (e.code ? `#${e.code}` : e.slug)).join(', ')}`,
    '',
    ...employees.map(
      (e, idx) =>
        `${String(idx + 1).padStart(2, '0')}. [${e.code ? `#${e.code}` : e.slug}] ${e.name} (${e.roleTitle}) — ${e.divisionName || ZONE_MAP[e.zoneId]?.name || e.zoneId}${e.isFreeOpen ? ' [免费开放完整版]' : ' [按编号解锁]'}`,
    ),
  ].join('\n');
}

export function generateBundleFiles(
  employees: DigitalEmployee[],
  config: BundleConfig,
  repoSource: RepoSourceState,
): GeneratedBundleFile[] {
  const safeSlug =
    config.name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9\u4e00-\u9fa5-_]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'digital-employee-pack';

  const totalTokens = employees.reduce((acc, e) => acc + e.tokenEstimate, 0);
  const generatedAt = new Date().toISOString();
  const skuListText = buildSkuOrderSummary(employees, config.name.trim() || '数字员工能力包');

  const manifestObj = {
    packName: config.name.trim() || '数字员工能力包',
    packSlug: safeSlug,
    description: config.description.trim() || '由 Armory Vault 3D 空间仓库打包生成的数字员工能力超市包。',
    generatedAt,
    sourceRepository: `${repoSource.owner}/${repoSource.repo}@${repoSource.branch}`,
    runtimeTarget: config.runtime,
    orchestrationMode: config.orchestrationMode,
    totalEmployees: employees.length,
    skuCodes: employees.map((e) => e.code || e.slug),
    estimatedPromptTokens: totalTokens,
    employees: employees.map((emp, idx) => ({
      order: idx + 1,
      code: emp.code || null,
      id: emp.id,
      slug: emp.slug,
      name: emp.name,
      roleTitle: emp.roleTitle,
      division: emp.divisionName || ZONE_MAP[emp.zoneId]?.name || emp.zoneId,
      isFreeOpen: Boolean(emp.isFreeOpen),
      recommendedModel: emp.recommendedModel,
      capabilities: emp.capabilities,
      tools: emp.tools,
      promptFile: `agents/${emp.slug}.md`,
      originalSourcePath: emp.sourcePath,
    })),
  };

  const agentsMd = `# ${config.name.trim() || '数字员工能力包'} — AGENTS.md

> 由 **AI Agent Armory 3D 数字员工超市** 打包生成  
> 源仓库：\`${repoSource.owner}/${repoSource.repo}\` · 适配环境：${RUNTIME_LABELS[config.runtime]} · 协作模式：${MODE_LABELS[config.orchestrationMode]}

## 团队简介
${config.description.trim() || '按业务需求精选组合的数字员工团队能力包，可直接作为项目级 AGENTS.md 或多智能体路由清单使用。'}

## 已装配数字员工清单（共 ${employees.length} 位）

| 编号 | 员工名称 | 所属方向 | 资产状态 | 提示词路径 |
| --- | --- | --- | --- | --- |
${employees
  .map(
    (emp) =>
      `| \`${emp.code ? `#${emp.code}` : emp.slug}\` | **${emp.name}** (${emp.roleTitle}) | ${emp.divisionName || ZONE_MAP[emp.zoneId]?.name || emp.zoneId} | ${emp.isFreeOpen ? '完整人格文件' : '目录编号规格'} | \`agents/${emp.slug}.md\` |`,
  )
  .join('\n')}

## 协作调度协议（${MODE_LABELS[config.orchestrationMode]}）

${
  config.orchestrationMode === 'orchestrator'
    ? `1. 接收复杂任务时，先根据下方各员工职责边界拆解子任务。
2. 每次仅唤醒与当前阶段最匹配的 1-2 位数字员工执行，避免上下文污染。
3. 所有阶段产出统一汇总校对后再向用户交付最终结论。`
    : config.orchestrationMode === 'pipeline'
      ? `1. 按清单顺序依次流转：上游员工输出结构化交付物后，自动作为下游员工的输入上下文。
2. 每个环节完成后需附带「交接摘要与验收检查点」。`
      : `1. 面向多维评审或调研任务时，将同一需求并行分发给所有已装配员工。
2. 各员工从自身专业视角独立产出意见，最终合并为综合决策报告。`
}

## 员工能力详情速查

${employees
  .map(
    (emp) => `### ${emp.code ? `#${emp.code} ` : ''}${emp.name} (\`${emp.slug}\`)
- **岗位角色**：${emp.roleTitle}
- **所属方向**：${emp.divisionName || ZONE_MAP[emp.zoneId]?.name || emp.zoneId}
- **核心简介**：${emp.summary}
- **指令文件**：\`agents/${emp.slug}.md\`
`,
  )
  .join('\n')}
`;

  const orchestratorMd = `# 团队协作编排指令 (Orchestrator Prompt)

你正在调度 **${config.name.trim() || '数字员工能力包'}** 团队，包含以下 ${employees.length} 位专职数字员工：

${employees
  .map(
    (emp, idx) =>
      `${idx + 1}. **${emp.code ? `#${emp.code} ` : ''}${emp.name}** (\`@${emp.slug}\`) — ${emp.summary}`,
  )
  .join('\n')}

## 调度规则
- 当前协作模式：**${MODE_LABELS[config.orchestrationMode]}**
- 目标运行环境：**${RUNTIME_LABELS[config.runtime]}**
- 当用户提出任务时，先输出简要的任务拆解与指派计划（标注 \`@slug\`），再严格遵循对应 \`agents/<slug>.md\` 的角色规范执行。
`;

  const usageGuideMd = `# 通用职能数字员工使用指南与知识库接驳手册 (USAGE-GUIDE.md)

> **重要声明（通用能力基座）**：本能力包内所有数字员工均为 **通用职能 Skill 基座模板**，内置岗位思维框架、标准工作法与输出结构。
> 正式用于实际业务前，请务必完成两步：**① 喂入你的业务/个人数据**，**② 结合具体团队场景做个性化提示词调教**。

## 一、快速装载（主流平台）
1. **Claude Code / Cursor / Windsurf**：将本目录解压到项目根目录并执行 \`bash install.sh .\`，在对话中直接 \`@员工slug\` 唤醒。
2. **Claude Projects / ChatGPT GPTs**：复制 \`agents/<slug>.md\` 粘贴至 Instructions，再上传业务文档至 Knowledge。
3. **Dify / Coze / FastGPT / n8n**：为每位员工创建独立 LLM 节点（填入 System Prompt），主控节点载入 \`orchestrator.md\` 进行调度。
4. **OpenClaw / CrewAI / AutoGen**：读取 \`armory-manifest.json\` 自动装配多 Agent 角色与权限边界。

## 二、如何做个性化调教（建议追加到 \`agents/*.md\` 末尾）
\`\`\`markdown
## 个性化业务校准
- 所在行业与团队阶段：[填写你的业务背景与目标客群]
- 输出格式规范：[例如：先给结论与行动清单，再给依据与风险]
- 防幻觉红线：未在知识库检索到的内部数据一律标注「[待补充内部数据]」，严禁编造。
- 人工审批节点：涉及对外发送、报价、代码删除前必须先输出确认草案。
- 参考正例（Few-Shot）：[粘贴 1~2 段你认可的高质量历史样例]
\`\`\`

## 三、如何接驳企业知识库
- **推荐架构**：通用 Skill 指令层 + RAG 检索层（Dify / RAGFlow / FastGPT / Milvus）+ 部门权限隔离层。
- **文档切片**：按标题语义分块（500~800 tokens），接入飞书知识库、钉钉文档、Notion、Confluence 并配置定时增量同步。
- **安全合规**：敏感数据（客户隐私、合同金额、核心源码）入库前脱敏，按部门 RBAC 隔离检索空间。

## 四、如何接驳个人知识库
- **本地双链直连**：用 Cursor / Claude Code 直接打开你的 Obsidian / Logseq 笔记库并运行 \`install.sh\`，或挂载 Filesystem / Obsidian MCP。
- **云端挂载**：使用 Notion MCP 或定期导出 Markdown 上传至 Claude Projects / ChatGPT Projects / NotebookLM。
- **个人三件套语料**：维护 \`01-profile.md\`（个人背景）、\`02-voice-samples.md\`（代表作样本）、\`03-active-projects.md\`（在手项目）随时附带给任意数字员工。
`;

  const readmeMd = `# ${config.name.trim() || '数字员工能力包'}

本压缩包由 **AI Agent Armory 3D 数字员工超市** 导出，包含你挑选的 **${employees.length}** 位数字员工能力清单与角色文件。

> **通用能力声明**：包内角色为通用职能 Skill 模板，请先阅读 \`USAGE-GUIDE.md\`，结合自有数据投喂与个性化调优后投入业务使用。

## 目录结构
\`\`\`text
${safeSlug}/
├── README.md                 # 快速说明
├── USAGE-GUIDE.md            # 使用指南、个性化调教与企业/个人知识库接驳手册
├── SKU-ORDER-LIST.txt        # 选购编号清单（用于核对与解锁）
├── AGENTS.md                 # 项目根目录通用员工路由清单
├── orchestrator.md           # 多员工总控编排指令
├── armory-manifest.json      # 机器可读能力包元数据清单
${config.includeInstallScript ? '├── install.sh                # 一键安装到当前项目脚本\n' : ''}└── agents/
${employees
  .slice(0, 12)
  .map((e, i, arr) => `    ${i === arr.length - 1 && employees.length <= 12 ? '└──' : '├──'} ${e.slug}.md`)
  .join('\n')}${employees.length > 12 ? `\n    └── ...（共 ${employees.length} 个角色文件）` : ''}
\`\`\`
`;

  const files: GeneratedBundleFile[] = [
    { path: 'README.md', content: readmeMd, language: 'markdown' },
    { path: 'USAGE-GUIDE.md', content: usageGuideMd, language: 'markdown' },
    { path: 'SKU-ORDER-LIST.txt', content: skuListText, language: 'markdown' },
    { path: 'AGENTS.md', content: agentsMd, language: 'markdown' },
    { path: 'orchestrator.md', content: orchestratorMd, language: 'markdown' },
    {
      path: 'armory-manifest.json',
      content: JSON.stringify(manifestObj, null, 2),
      language: 'json',
    },
  ];

  if (config.includeInstallScript) {
    const installSh = `#!/usr/bin/env bash
set -euo pipefail

TARGET_DIR="\${1:-.}"
echo "Installing ${safeSlug} (${employees.length} digital employees) into \${TARGET_DIR}..."

mkdir -p "\${TARGET_DIR}/.armory/agents" "\${TARGET_DIR}/.claude/agents"
cp -f AGENTS.md "\${TARGET_DIR}/AGENTS.md"
cp -f armory-manifest.json "\${TARGET_DIR}/.armory/armory-manifest.json"
cp -f orchestrator.md "\${TARGET_DIR}/.armory/orchestrator.md"
cp -f agents/*.md "\${TARGET_DIR}/.armory/agents/"
cp -f agents/*.md "\${TARGET_DIR}/.claude/agents/"

echo "Done! ${employees.length} digital employees are ready in \${TARGET_DIR}."
`;
    files.push({ path: 'install.sh', content: installSh, language: 'bash' });
  }

  for (const emp of employees) {
    files.push({
      path: `agents/${emp.slug}.md`,
      content: emp.systemPrompt,
      language: 'markdown',
    });
  }

  return files;
}

export async function downloadBundleZip(
  employees: DigitalEmployee[],
  config: BundleConfig,
  repoSource: RepoSourceState,
): Promise<string> {
  const files = generateBundleFiles(employees, config, repoSource);
  const safeSlug =
    config.name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9\u4e00-\u9fa5-_]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'digital-employee-pack';

  const zip = new JSZip();
  const root = zip.folder(safeSlug) || zip;

  for (const f of files) {
    root.file(f.path, f.content);
  }

  const blob = await zip.generateAsync({ type: 'blob' });
  const filename = `${safeSlug}.zip`;
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return filename;
}
