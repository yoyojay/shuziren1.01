import React, { useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Building2,
  Check,
  Copy,
  Database,
  Layers,
  Sliders,
  User,
  X,
} from 'lucide-react';

interface UsageGuideModalProps {
  open: boolean;
  initialTab?: 'usage' | 'tuning' | 'enterprise' | 'personal';
  totalEmployees: number;
  onClose: () => void;
}

const TUNING_APPEND_TEMPLATE = `## 个性化业务校准（附于原 Skill 提示词末尾）

### 1. 我的身份与业务背景
- 所在行业与公司阶段：[例如：B2B 企业服务 SaaS / 20人增长期团队]
- 核心产品与目标客户：[例如：面向跨境电商卖家的库存自动化工具]
- 你的角色定位：严格作为我的资深协作者，优先站在业务落地与 ROI 角度输出方案。

### 2. 输出规范与交付红线
- 输出语言：简体中文，专业术语保留英文缩写。
- 交付结构：先给「核心结论与行动清单」，再给「推理依据与风险提示」。
- 严禁编造数据：遇到我未提供的业务数字、政策或内部流程，必须显式标注「[待补充内部数据]」，不得自行臆测。
- 人工审批节点：涉及对外发送、代码删除、资金报价前，先输出确认草案。

### 3. 知识库检索优先原则
- 优先依据已挂载的企业/个人知识库文档作答，并在关键结论后注明参考文档标题。
- 若知识库内容与通用经验冲突，以知识库内的最新 SOP 与历史复盘为准。

### 4. 参考范例（Few-Shot）
- 我认可的好输出风格：[粘贴 1~2 段你过往满意的文案 / 报告 / 代码片段]
- 需要避免的表达：[例如：避免空泛的套话与冗长铺垫，直接给可执行步骤]`;

export const UsageGuideModal: React.FC<UsageGuideModalProps> = ({
  open,
  initialTab = 'usage',
  totalEmployees,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<'usage' | 'tuning' | 'enterprise' | 'personal'>(
    initialTab,
  );
  const [copiedTemplate, setCopiedTemplate] = useState(false);

  React.useEffect(() => {
    if (open) {
      setActiveTab(initialTab);
    }
  }, [open, initialTab]);

  if (!open) return null;

  const handleCopyTemplate = async () => {
    try {
      await navigator.clipboard.writeText(TUNING_APPEND_TEMPLATE);
      setCopiedTemplate(true);
      setTimeout(() => setCopiedTemplate(false), 1800);
    } catch {
      // Safe fallback
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#06090f]/86 p-4 md:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="数字员工使用指南与知识库接驳手册"
    >
      <div className="sci-hud sci-corner-frame flex max-h-[90vh] w-full max-w-[980px] flex-col overflow-hidden rounded-xl shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-cyan-400/20 bg-[#0b111d] px-6 py-5">
          <div>
            <div className="flex items-center gap-2 text-xs text-cyan-300/85">
              <BookOpen className="h-3.5 w-3.5" />
              <span>使用指南 · 调教方法 · 知识库接驳</span>
            </div>
            <h2 className="mt-1.5 font-display text-xl font-semibold text-white">
              通用职能 Skill 落地与知识库接驳手册
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              覆盖全部 {totalEmployees} 位数字员工的导入流程、个性化调教策略，以及企业与个人知识库对接架构
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="关闭使用指南"
            className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-white/8 hover:text-white shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Prominent General-Capability Disclaimer */}
        <div className="border-b border-amber-400/25 bg-amber-500/8 px-6 py-3.5">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
            <div className="text-xs leading-relaxed text-amber-100/95">
              <span className="font-semibold text-amber-300">重要声明（通用能力基座）：</span>
              本仓库提供的 {totalEmployees} 位数字员工均为
              <strong className="text-white">通用职能 Skill 基座模板</strong>
              （内置岗位思维框架、标准工作法与输出结构），并非直接掌握你内部业务机密的“成品员工”。
              实际投入生产前，请务必
              <strong className="text-amber-200">① 喂入你的业务/个人数据</strong> 并
              <strong className="text-amber-200">② 结合具体场景做个性化提示词调教</strong>，效果将从“通用及格”跃升至“团队专家级”。
            </div>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto border-b border-white/10 bg-[#090e17] px-6 py-2.5">
          {(
            [
              ['usage', '01. 如何使用通用 Skill', Layers],
              ['tuning', '02. 如何个性化调教', Sliders],
              ['enterprise', '03. 接驳企业知识库', Building2],
              ['personal', '04. 接驳个人知识库', User],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                activeTab === id
                  ? 'border border-cyan-400/45 bg-cyan-500/15 text-cyan-200'
                  : 'border border-transparent text-slate-400 hover:bg-white/6 hover:text-slate-100'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{label}</span>
            </button>
          ))}
        </div>

        {/* Body Content */}
        <div className="flex-1 overflow-y-auto px-6 py-6 space-y-6">
          {activeTab === 'usage' && (
            <div className="space-y-7">
              <section>
                <h3 className="font-display text-base font-semibold text-white">
                  从选人到上岗的标准四步闭环
                </h3>
                <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
                  {[
                    {
                      step: '01',
                      title: '逛货架或前台智能匹配',
                      desc: '可直接漫步 3D 仓库按 A1–A6 展区挑选，也可先到「匹配柜台」输入人设与目标，领取系统生成的领料单，再按货位青色指引亲手拿货。',
                    },
                    {
                      step: '02',
                      title: '打包导出员工超市 ZIP 包',
                      desc: '在打包台选择目标运行环境与多员工协作模式（主控路由 / 流水线 / 并行评审），结算后导出包含 AGENTS.md、orchestrator.md 及所有角色文件的完整包。',
                    },
                    {
                      step: '03',
                      title: '装载至你常用的 AI 工具',
                      desc: '无论你使用 Claude Code、Cursor、ChatGPT、Dify、Coze 还是 CrewAI，都能直接导入对应的 Markdown 或 JSON 注册清单运行。',
                    },
                    {
                      step: '04',
                      title: '喂入私有语料与持续迭代',
                      desc: '将企业/个人知识库接入该员工上下文，补充 2~3 个历史高质量样例，每周根据输出偏差微调一次红线规则即可稳定上岗。',
                    },
                  ].map((item) => (
                    <div
                      key={item.step}
                      className="rounded-lg border border-white/10 bg-[#0d1320] p-4"
                    >
                      <div className="flex items-baseline gap-2.5">
                        <span className="font-mono text-sm font-semibold text-cyan-400 tabular-nums">
                          {item.step}.
                        </span>
                        <h4 className="text-sm font-semibold text-white">{item.title}</h4>
                      </div>
                      <p className="mt-2 text-xs leading-relaxed text-slate-300">{item.desc}</p>
                    </div>
                  ))}
                </div>
              </section>

              <section className="border-t border-white/10 pt-6">
                <h3 className="font-display text-base font-semibold text-white">
                  主流平台快速装载对照表
                </h3>
                <div className="mt-3 overflow-x-auto rounded-lg border border-white/10">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-white/10 bg-[#0b101b] text-slate-400">
                      <tr>
                        <th className="px-4 py-3 font-medium">目标平台 / 框架</th>
                        <th className="px-4 py-3 font-medium">使用打包包中的哪些文件</th>
                        <th className="px-4 py-3 font-medium">推荐装载方式</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/8 text-slate-300">
                      <tr>
                        <td className="px-4 py-3 font-medium text-white whitespace-nowrap">
                          Claude Code / Cursor / Windsurf
                        </td>
                        <td className="px-4 py-3 font-mono text-cyan-300">
                          AGENTS.md + agents/*.md + install.sh
                        </td>
                        <td className="px-4 py-3">
                          在项目根目录运行 <code className="text-amber-300">bash install.sh .</code>
                          ，对话时直接 <code className="text-amber-300">@角色名</code> 召唤对应员工。
                        </td>
                      </tr>
                      <tr>
                        <td className="px-4 py-3 font-medium text-white whitespace-nowrap">
                          Claude Projects / ChatGPT GPTs
                        </td>
                        <td className="px-4 py-3 font-mono text-cyan-300">agents/&lt;slug&gt;.md</td>
                        <td className="px-4 py-3">
                          将角色内容粘贴至 Custom Instructions，并把你的业务文档上传至 Project Knowledge。
                        </td>
                      </tr>
                      <tr>
                        <td className="px-4 py-3 font-medium text-white whitespace-nowrap">
                          Dify / Coze / FastGPT / n8n
                        </td>
                        <td className="px-4 py-3 font-mono text-cyan-300">
                          agents/*.md + orchestrator.md
                        </td>
                        <td className="px-4 py-3">
                          每个员工建为独立 LLM 节点（填入 System Prompt），主控节点按 orchestrator.md 路由并挂接 RAG 知识库。
                        </td>
                      </tr>
                      <tr>
                        <td className="px-4 py-3 font-medium text-white whitespace-nowrap">
                          OpenClaw / CrewAI / AutoGen
                        </td>
                        <td className="px-4 py-3 font-mono text-cyan-300">
                          armory-manifest.json + agents/*.md
                        </td>
                        <td className="px-4 py-3">
                          程序读取 JSON 清单自动实例化多 Agent 角色、推荐模型与工具权限边界。
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </section>
            </div>
          )}

          {activeTab === 'tuning' && (
            <div className="space-y-6">
              <section>
                <h3 className="font-display text-base font-semibold text-white">
                  把「通用 Skill」调教成「你的专属员工」的四个核心抓手
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                  通用职能模板决定了员工的“专业下限”，而决定“业务上限”的是你追加的私有约束与样本。建议按以下 4 个维度调整：
                </p>

                <div className="mt-4 divide-y divide-white/8 border-y border-white/10">
                  {[
                    {
                      idx: '01',
                      title: '补齐业务上下文与人设边界',
                      before: '“你是一名资深 B2B 增长专家，帮我写获客方案。”',
                      after:
                        '“你服务于一家 30 人工业软件团队，客单价 12 万/年、决策链长，预算有限，优先考虑老客转介绍与行业白皮书线索，不推荐烧钱买信息流。”',
                    },
                    {
                      idx: '02',
                      title: '锁定交付物格式与信息密度',
                      before: '自由发挥长篇大论，每次结构不一致，难以直接复用。',
                      after:
                        '明确指定输出模板（如：一页摘要 + Markdown 对比表 + 下周可执行的 3 个动作），并限制单段字数与禁用空泛套话。',
                    },
                    {
                      idx: '03',
                      title: '喂入正反案例（Few-Shot，提效最明显）',
                      before: '只给抽象形容词，如“语气专业、有洞察、接地气”。',
                      after:
                        '直接附带 2 篇团队最满意的历史文档/文案作为「标准正例」，外加 1 份被打回的初稿说明「哪里不好」，模型风格对齐速度提升 3 倍以上。',
                    },
                    {
                      idx: '04',
                      title: '设定防幻觉红线与人工审批点',
                      before: '缺少数据时会自行编造调研百分比或虚构功能参数。',
                      after:
                        '强制声明“未在知识库查到的数字一律标记 [待确认]”；涉及报价、合同条款、代码变更或对外发布，必须先输出待审核草案。',
                    },
                  ].map((row) => (
                    <div key={row.idx} className="grid grid-cols-1 gap-4 py-4 md:grid-cols-[200px_1fr]">
                      <div>
                        <span className="font-mono text-xs text-cyan-400 tabular-nums">
                          {row.idx}.
                        </span>
                        <h4 className="mt-0.5 text-sm font-semibold text-white">{row.title}</h4>
                      </div>
                      <div className="space-y-2 text-xs leading-relaxed">
                        <p className="text-slate-400">
                          <span className="font-medium text-slate-300">未调教前：</span>
                          {row.before}
                        </p>
                        <p className="text-slate-200">
                          <span className="font-medium text-emerald-400">调教建议：</span>
                          {row.after}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              <section className="rounded-lg border border-cyan-400/25 bg-[#0b101b] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="text-sm font-semibold text-white">
                      即用型「个性化调教追加模板」
                    </h4>
                    <p className="mt-0.5 text-xs text-slate-400">
                      复制下方片段，直接粘贴到任意下载的 <code className="text-cyan-300">agents/*.md</code> 文件末尾填空即可生效
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyTemplate}
                    className="flex items-center gap-1.5 rounded-lg border border-cyan-400/40 bg-cyan-500/15 px-3.5 py-1.5 text-xs font-medium text-cyan-200 transition-colors hover:bg-cyan-500/25 whitespace-nowrap"
                  >
                    {copiedTemplate ? (
                      <Check className="h-3.5 w-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    <span>{copiedTemplate ? '已复制模板' : '一键复制调教模板'}</span>
                  </button>
                </div>
                <pre className="mt-3 max-h-56 overflow-auto rounded-lg border border-white/8 bg-[#070b12] p-3.5 font-mono text-xs leading-relaxed text-slate-300 whitespace-pre-wrap">
                  {TUNING_APPEND_TEMPLATE}
                </pre>
              </section>
            </div>
          )}

          {activeTab === 'enterprise' && (
            <div className="space-y-6">
              <section>
                <h3 className="font-display text-base font-semibold text-white">
                  企业知识库接驳推荐架构（让通用员工读懂公司业务）
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                  企业级落地不要把几十份 PDF 硬塞进单次 Prompt，推荐采用「通用 Skill 指令层 + RAG 知识检索层 + 权限安全层」的三层解耦接驳方案：
                </p>

                <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
                  <div className="rounded-lg border border-white/10 bg-[#0d1320] p-4">
                    <div className="flex items-center gap-2 text-xs font-semibold text-cyan-300">
                      <Database className="h-3.5 w-3.5" />
                      <span>第一层：文档接入与切片</span>
                    </div>
                    <ul className="mt-2.5 space-y-2 text-xs leading-relaxed text-slate-300">
                      <li>· 接入源：飞书知识库、钉钉文档、Notion、Confluence、GitLab Wiki、CRM 历史工单。</li>
                      <li>· 切片策略：按标题层级语义切片（500~800 tokens，保留 15% 重叠），表格转为 Markdown 避免结构破碎。</li>
                      <li>· 推荐引擎：Dify、RAGFlow、FastGPT 或自建 Milvus / Qdrant 混合检索（向量 + BM25 + Rerank）。</li>
                    </ul>
                  </div>

                  <div className="rounded-lg border border-white/10 bg-[#0d1320] p-4">
                    <div className="flex items-center gap-2 text-xs font-semibold text-amber-300">
                      <Layers className="h-3.5 w-3.5" />
                      <span>第二层：Skill 与知识库绑定</span>
                    </div>
                    <ul className="mt-2.5 space-y-2 text-xs leading-relaxed text-slate-300">
                      <li>· 按职能分库挂载：例如销售员工挂「产品报价+案例库」，法务员工挂「合规条款+合同范本库」。</li>
                      <li>· 注入引用约束：在 Skill 中加入“必须标注参考文档名称与更新时间，查无资料则拒答或提示补充”。</li>
                      <li>· 工具链联动：通过 MCP 或 API 接入工单、BI 看板，实现“查知识 + 执行动作”闭环。</li>
                    </ul>
                  </div>

                  <div className="rounded-lg border border-white/10 bg-[#0d1320] p-4">
                    <div className="flex items-center gap-2 text-xs font-semibold text-emerald-300">
                      <Building2 className="h-3.5 w-3.5" />
                      <span>第三层：权限隔离与增量更新</span>
                    </div>
                    <ul className="mt-2.5 space-y-2 text-xs leading-relaxed text-slate-300">
                      <li>· 部门命名空间隔离：按 RBAC 角色过滤检索范围，防止跨部门越权读取财务/人事敏感文档。</li>
                      <li>· 数据脱敏与私有化：核心代码、客户手机号与合同金额入库前脱敏，或选用企业零留存 API / 本地化部署模型。</li>
                      <li>· 定时同步：配置 Webhook / 每日定时增量索引，确保新制度上线即刻生效。</li>
                    </ul>
                  </div>
                </div>
              </section>

              <section className="border-t border-white/10 pt-5">
                <h4 className="text-sm font-semibold text-white">企业三周渐进式上线建议</h4>
                <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-3 text-xs">
                  <div className="rounded-lg border border-white/8 bg-[#0b101b] p-3.5">
                    <div className="font-mono text-cyan-400">Week 1 · 单点试点</div>
                    <p className="mt-1.5 leading-relaxed text-slate-300">
                      只选 1~2 个高频痛点岗位（如售前方案、客服质检、研发代码审查），整理 20 篇最权威的内部文档完成首次接驳。
                    </p>
                  </div>
                  <div className="rounded-lg border border-white/8 bg-[#0b101b] p-3.5">
                    <div className="font-mono text-amber-400">Week 2 · 评测校准</div>
                    <p className="mt-1.5 leading-relaxed text-slate-300">
                      收集业务团队 30 个真实难题做回测，记录“答偏/漏召回”案例，针对性补全切片元数据与 Skill 红线规则。
                    </p>
                  </div>
                  <div className="rounded-lg border border-white/8 bg-[#0b101b] p-3.5">
                    <div className="font-mono text-emerald-400">Week 3+ · 多员工编排</div>
                    <p className="mt-1.5 leading-relaxed text-slate-300">
                      将成熟的单点员工串联成流水线（如需求分析 → 原型设计 → 测试用例），接入飞书/企微群机器人供全员调用。
                    </p>
                  </div>
                </div>
              </section>
            </div>
          )}

          {activeTab === 'personal' && (
            <div className="space-y-6">
              <section>
                <h3 className="font-display text-base font-semibold text-white">
                  个人知识库轻量化接驳方案（零运维即可上手）
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                  个人创作者、独立开发者与超级个体无需搭建复杂向量数据库，用好以下 3 种轻量化接驳方式，就能让通用数字员工瞬间变成懂你的“私人智囊团”：
                </p>

                <div className="mt-4 space-y-3.5">
                  <div className="rounded-lg border border-white/10 bg-[#0d1320] p-4">
                    <h4 className="text-sm font-semibold text-white">
                      方式一：本地 Markdown / Obsidian / Logseq 直连（最推荐）
                    </h4>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
                      用 Cursor、Claude Code 或 Windsurf 直接打开你的 Obsidian 笔记库根目录，运行打包包里的{' '}
                      <code className="text-cyan-300">install.sh</code>，或配置{' '}
                      <strong className="text-white">Filesystem / Obsidian MCP</strong>。数字员工将能直接检索你的历年笔记、复盘与灵感卡片，输出完全贴合你知识体系的内容。
                    </p>
                  </div>

                  <div className="rounded-lg border border-white/10 bg-[#0d1320] p-4">
                    <h4 className="text-sm font-semibold text-white">
                      方式二：Notion / 语雀 / Flomo 云端挂载
                    </h4>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
                      通过 <strong className="text-white">Notion MCP</strong> 让支持 MCP 的客户端实时读取你的个人数据库；或每月将精选笔记导出为 Markdown，上传至{' '}
                      <strong className="text-white">Claude Projects / ChatGPT Projects / NotebookLM</strong>，并把从本仓库选好的数字员工 Skill 粘贴为项目指令。
                    </p>
                  </div>

                  <div className="rounded-lg border border-white/10 bg-[#0d1320] p-4">
                    <h4 className="text-sm font-semibold text-white">
                      方式三：维护你的「个人 3 件套背景档案」（随时喂给任何员工）
                    </h4>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
                      在本地建立一个 <code className="text-amber-300">my-context/</code> 文件夹，只维护 3 份精炼文档，每次启用新数字员工时一并喂给它：
                    </p>
                    <ul className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-3 text-xs text-slate-300">
                      <li className="rounded-md border border-white/8 bg-[#090e17] p-2.5">
                        <div className="font-mono text-cyan-300">01-profile.md</div>
                        <div className="mt-1 text-slate-400">你的职业背景、长期目标、擅长领域与常用工具栈</div>
                      </li>
                      <li className="rounded-md border border-white/8 bg-[#090e17] p-2.5">
                        <div className="font-mono text-amber-300">02-voice-samples.md</div>
                        <div className="mt-1 text-slate-400">3~5 篇你最满意的原创文章、方案或回复样本</div>
                      </li>
                      <li className="rounded-md border border-white/8 bg-[#090e17] p-2.5">
                        <div className="font-mono text-emerald-300">03-active-projects.md</div>
                        <div className="mt-1 text-slate-400">当前在手项目的目标、进度、约束与待解决问题</div>
                      </li>
                    </ul>
                  </div>
                </div>
              </section>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 bg-[#090e17] px-6 py-4">
          <span className="text-xs text-slate-400">
            提示：一键打包导出的 ZIP 压缩包中也会自动附带完整版 <code className="text-cyan-300">USAGE-GUIDE.md</code>，方便团队内部传阅与落地。
          </span>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-cyan-400 px-5 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-cyan-300 whitespace-nowrap"
          >
            我已了解，返回 3D 仓库
          </button>
        </div>
      </div>
    </div>
  );
};
