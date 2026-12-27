import { DigitalEmployee, MatchPersonaInput, PickListItem, RequisitionSlip } from '../types/armory';

export interface PersonaPreset {
  id: string;
  label: string;
  persona: string;
  sampleNeed: string;
}

export const PERSONA_PRESETS: PersonaPreset[] = [
  {
    id: 'indie-saas',
    label: '独立开发者 / 一人公司',
    persona: '独立全栈开发者，一人兼顾产品、研发、设计、推广与收款',
    sampleNeed: '我要从 0 到 1 上线一个 AI SaaS 产品，需要前后端开发、UI 设计、支付对接、小红书引流和上线前严格测试验收。',
  },
  {
    id: 'content-mcn',
    label: '新媒体内容与流量团队',
    persona: '品牌内容与增长负责人，主攻小红书、抖音与微信公众号获客转化',
    sampleNeed: '搭建多平台爆款内容矩阵，需要小红书种草、抖音短视频脚本、公众号深度运营、封面视觉叙事和引流钩子设计。',
  },
  {
    id: 'b2b-sales',
    label: 'B2B 商业化与大客户销售',
    persona: 'B2B 企业服务创始人 / 销售总监，聚焦高客单价成交与线索转化',
    sampleNeed: '提升高客单 B2B 赢单率，需要成单策略审查、引流 Offer 架构、品牌视觉包装、客户调研与自动化交付流程优化。',
  },
  {
    id: 'game-spatial',
    label: '游戏与 3D 空间创意工作室',
    persona: '独立游戏制作人 / 互动体验团队，专注世界观、关卡与 3D 视觉表现',
    sampleNeed: '打造一款高辨识度 3D 互动游戏，需要叙事世界观构建、游戏开发工程师、UI/视觉设计、生图提示词和性能基准测试。',
  },
  {
    id: 'enterprise-sec',
    label: '企业研发与安全合规负责人',
    persona: '企业技术总监 / 架构负责人，重视系统高可用、安全审计与云成本控制',
    sampleNeed: '重构核心微服务架构并准备合规上线，需要软件架构师、代码审查、安全合规审计、SRE 稳定性运营、云成本优化与 API 测试。',
  },
];

interface IntentRule {
  triggers: string[];
  boostKeywords: string[];
  boostDivisions: string[];
  roleLabel: string;
  reasonTemplate: (emp: DigitalEmployee) => string;
}

const INTENT_RULES: IntentRule[] = [
  {
    triggers: ['小红书', '种草', '图文', 'xhs'],
    boostKeywords: ['xiaohongshu', '小红书', 'content', 'visual', 'brand', '生图'],
    boostDivisions: ['marketing', 'design'],
    roleLabel: '小红书种草主力',
    reasonTemplate: (e) => `精准覆盖小红书内容种草与转化链路，契合「${e.name}」的平台打法。`,
  },
  {
    triggers: ['抖音', '短视频', '直播', '视频', '口播'],
    boostKeywords: ['douyin', '抖音', 'video', '短视频', 'visual', 'story'],
    boostDivisions: ['marketing', 'design'],
    roleLabel: '短视频流量引擎',
    reasonTemplate: (e) => `聚焦短视频完播率、脚本节奏与流量放大，由「${e.name}」承接分发增长。`,
  },
  {
    triggers: ['公众号', '微信', '私域', '文章', '长文', '小程序'],
    boostKeywords: ['wechat', '公众号', '小程序', 'copy', 'content', '私域'],
    boostDivisions: ['marketing', 'engineering'],
    roleLabel: '微信生态运营',
    reasonTemplate: (e) => `直击微信生态沉淀与内容复利，适配「${e.name}」的核心专长。`,
  },
  {
    triggers: ['saas', '开发', '全栈', '前端', '后端', '架构', '代码', '网站', '官网', 'app', '软件', 'ai', '大模型', 'rag', '智能体'],
    boostKeywords: ['architect', 'frontend', 'backend', 'ai-engineer', 'code-reviewer', 'rag', 'prompt', 'rapid', 'developer', '架构', '前端', '代码', 'ai 工程师'],
    boostDivisions: ['engineering'],
    roleLabel: '核心工程研发',
    reasonTemplate: (e) => `承担核心研发架构与工程落地的硬骨头，发挥「${e.name}」的技术深度。`,
  },
  {
    triggers: ['设计', 'ui', 'ux', '视觉', '封面', '海报', '生图', '美观', '界面', '品牌', '原型'],
    boostKeywords: ['ui-designer', 'visual', 'image-prompt', 'brand', 'ux', '设计', '视觉', '生图', '品牌'],
    boostDivisions: ['design', 'product'],
    roleLabel: '视觉与体验担当',
    reasonTemplate: (e) => `把关产品视觉质感、设计系统与第一眼高级感，匹配「${e.name}」。`,
  },
  {
    triggers: ['销售', '成交', '成单', '变现', '引流', '获客', '投放', '广告', '商业', '客单', '转化', 'offer', '电商', '带货'],
    boostKeywords: ['deal', 'offer', 'lead', 'sales', 'paid', 'conversion', '成单', '引流', '销售', '投放', '转化'],
    boostDivisions: ['sales', 'paid-media', 'marketing'],
    roleLabel: '商业转化与成交',
    reasonTemplate: (e) => `直接瞄准线索获取、Offer 设计与成单闭环，由「${e.name}」拉升 ROI。`,
  },
  {
    triggers: ['安全', '审计', '合规', '隐私', '稳定', '运维', 'sre', '部署', '支付', '账单', '成本', '云'],
    boostKeywords: ['security', 'privacy', 'sre', 'finops', 'payment', 'identity', 'incident', '安全', '隐私', '支付', '云成本', '可靠性'],
    boostDivisions: ['security', 'engineering', 'finance'],
    roleLabel: '安全与生产保障',
    reasonTemplate: (e) => `守住系统安全、稳定性与合规底线，适合配置「${e.name}」保驾护航。`,
  },
  {
    triggers: ['测试', '验收', 'qa', '质量', 'bug', '性能', '压测', '无障碍'],
    boostKeywords: ['reality', 'evidence', 'api-tester', 'automation', 'performance', 'accessibility', '测试', '验收', '审查', '证据'],
    boostDivisions: ['testing', 'engineering'],
    roleLabel: '质量验收把关',
    reasonTemplate: (e) => `上线前强制验证交付质量、杜绝幻觉与回归，由「${e.name}」执行终审。`,
  },
  {
    triggers: ['游戏', '3d', '世界观', '剧情', '叙事', '空间', 'xr', 'unity', 'unreal', 'godot'],
    boostKeywords: ['game', 'narrative', 'world', 'spatial', '3d', 'shader', 'level', '游戏', '叙事', '空间', '人类学'],
    boostDivisions: ['game-development', 'spatial-computing', 'academic'],
    roleLabel: '游戏与空间创作',
    reasonTemplate: (e) => `专为互动叙事、关卡与空间计算打造，与「${e.name}」高度契合。`,
  },
  {
    triggers: ['数据', '分析', '调研', '金融', '财务', '地理', 'gis', '医疗', '健康', '学术', '研究', '报告'],
    boostKeywords: ['data', 'analytics', 'finance', 'gis', 'health', 'research', 'statistic', '数据', '分析', '金融', '地理', '医疗', '统计'],
    boostDivisions: ['finance', 'gis', 'healthcare', 'academic', 'research'],
    roleLabel: '专业数据与研报',
    reasonTemplate: (e) => `提供严谨的数据建模、行业方法论与专业洞察，推荐装配「${e.name}」。`,
  },
  {
    triggers: ['管理', '排期', '项目', '流程', '效率', '客服', '支持', '战略', '规划', '团队', '协作', '一人公司'],
    boostKeywords: ['workflow', 'project', 'strategy', 'support', 'product', 'orchestr', '流程', '项目', '战略', '客服', '产品', '协作'],
    boostDivisions: ['project-management', 'strategy', 'support', 'product'],
    roleLabel: '战略与流程提效',
    reasonTemplate: (e) => `打通跨角色协同、排期节奏与流程自动化，由「${e.name}」串联全局。`,
  },
];

function extractTokens(text: string): string[] {
  const lower = text.toLowerCase();
  const latin = lower.match(/[a-z0-9]{2,}/g) || [];
  // Extract 2-char and 3-char Chinese n-grams for crisp fuzzy matching without external NLP deps
  const zhChunks = lower.match(/[\u4e00-\u9fa5]{2,}/g) || [];
  const ngrams: string[] = [];
  for (const chunk of zhChunks) {
    ngrams.push(chunk);
    for (let i = 0; i <= chunk.length - 2; i++) {
      ngrams.push(chunk.slice(i, i + 2));
    }
  }
  return Array.from(new Set([...latin, ...ngrams]));
}

export function generateSmartRequisition(
  input: MatchPersonaInput,
  employees: DigitalEmployee[],
): RequisitionSlip {
  const targetCount =
    input.teamSize === 'lean' ? 4 : input.teamSize === 'full' ? 10 : 6;

  const combinedText = `${input.persona} ${input.need}`.toLowerCase();
  const queryTokens = extractTokens(combinedText);

  // Determine which intent rules fired
  const matchedRules = INTENT_RULES.filter((rule) =>
    rule.triggers.some((t) => combinedText.includes(t)),
  );

  // Score every single one of the 289 digital employees
  const scored = employees.map((emp) => {
    let score = 0;
    let bestRole = `${emp.divisionName || '专业'}核心岗位`;
    let bestReason = `与你的「${input.persona.slice(0, 18)}」定位匹配，可独立承接${emp.summary.slice(0, 26)}。`;

    const empHaystack = `${emp.code || ''} ${emp.name} ${emp.roleTitle} ${emp.divisionId || ''} ${emp.divisionName || ''} ${emp.summary} ${emp.capabilities.join(' ')}`.toLowerCase();

    // Direct token overlap scoring
    let directHits = 0;
    for (const tok of queryTokens) {
      if (tok.length < 2) continue;
      if (emp.name.toLowerCase().includes(tok)) {
        score += 18;
        directHits += 1;
      } else if (emp.roleTitle.toLowerCase().includes(tok) || (emp.divisionName || '').toLowerCase().includes(tok)) {
        score += 12;
        directHits += 1;
      } else if (empHaystack.includes(tok)) {
        score += 6;
        directHits += 1;
      }
    }

    // Intent rule synergy scoring
    let topRuleScore = 0;
    for (const rule of matchedRules) {
      let rScore = 0;
      if (emp.divisionId && rule.boostDivisions.includes(emp.divisionId)) {
        rScore += 14;
      }
      for (const kw of rule.boostKeywords) {
        if (empHaystack.includes(kw)) {
          rScore += 16;
        }
      }
      if (rScore > topRuleScore) {
        topRuleScore = rScore;
        bestRole = rule.roleLabel;
        bestReason = rule.reasonTemplate(emp);
      }
      score += rScore;
    }

    // Preference boost for immediately available free-open full prompt agents
    if (input.preferFreeOpen && emp.isFreeOpen) {
      score += 22;
    } else if (emp.isFreeOpen) {
      score += 5;
    }

    // Slight boost if user typed exact SKU code e.g. "152"
    if (emp.code && combinedText.includes(emp.code)) {
      score += 80;
      bestReason = `你在需求中点名了 #${emp.code}，已精准锁定该货位数字员工。`;
    }

    return {
      emp,
      score,
      directHits,
      roleInSquad: bestRole,
      reason: bestReason,
    };
  });

  scored.sort((a, b) => b.score - a.score);

  // Pick a balanced, diverse squad (avoid stuffing all 6 picks from the exact same narrow role unless requested)
  const picked: PickListItem[] = [];
  const divisionUsage = new Map<string, number>();
  const maxPerDivision = targetCount <= 4 ? 2 : targetCount <= 6 ? 2 : 3;

  for (const candidate of scored) {
    if (picked.length >= targetCount) break;
    const divKey = candidate.emp.divisionId || candidate.emp.zoneId;
    const used = divisionUsage.get(divKey) || 0;
    // Allow exceeding maxPerDivision only if score is overwhelmingly high (explicitly named)
    if (used >= maxPerDivision && candidate.score < 70) continue;

    divisionUsage.set(divKey, used + 1);
    const normalizedScore = Math.min(99, Math.max(78, Math.round(74 + Math.min(25, candidate.score * 0.42))));

    picked.push({
      employeeId: candidate.emp.id,
      reason: candidate.reason,
      roleInSquad: candidate.roleInSquad,
      matchScore: normalizedScore,
    });
  }

  // Fallback fill if strict diversity left fewer than targetCount
  if (picked.length < targetCount) {
    const chosenSet = new Set(picked.map((p) => p.employeeId));
    for (const candidate of scored) {
      if (picked.length >= targetCount) break;
      if (chosenSet.has(candidate.emp.id)) continue;
      picked.push({
        employeeId: candidate.emp.id,
        reason: candidate.reason,
        roleInSquad: candidate.roleInSquad,
        matchScore: Math.min(96, Math.max(76, Math.round(72 + Math.min(24, candidate.score * 0.38)))),
      });
    }
  }

  const shortPersona = input.persona.trim().slice(0, 14) || '定制数字战队';
  const summary = `已基于你的「${shortPersona}」人设与业务目标，从全库 ${employees.length} 位数字员工中甄选出 ${picked.length} 位高适配工位。请按领料单前往对应 3D 货架拿货并逐项勾选。`;

  return {
    id: `req-${Date.now()}`,
    title: `${shortPersona} · 智能领料单`,
    persona: input.persona.trim(),
    need: input.need.trim(),
    summary,
    createdAt: new Date().toLocaleTimeString('zh-CN', { hour12: false }),
    items: picked,
  };
}
