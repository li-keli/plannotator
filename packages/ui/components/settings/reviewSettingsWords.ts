/**
 * Every word on Settings → Reviews (`ReviewSettingsPage`): section titles,
 * row labels and hints, the option lists, and the Power Up form's messages.
 * One module so a host (classic code review today, the Inbox next) draws the
 * same words. The rows the diff gear also draws take their names from
 * `../diffDisplayModel.ts`, and their option lists from
 * `DiffDisplayOptions.tsx`, so the gear and this page can never disagree.
 *
 * Importable from other packages as
 * `@plannotator/ui/components/settings/reviewSettingsWords`.
 */
import { modKeyWord } from '../../utils/platform';
import { DIFF_DISPLAY_LABELS } from '../diffDisplayModel';

export const REVIEW_SETTINGS_TAB_LABEL = "审阅";

export const SECTION_WORDS = {
  display: {
    title: "差异显示",
    description: "与差异视图上方齿轮菜单中的选项相同。",
    compactDescription: "此布局在当前会话中使用统一差异视图，不会更改你的桌面端偏好设置。",
  },
  /** The heading of the standalone `SemanticDiffsTab` (the page's section is the Semantic changes switch). */
  semantic: {
    title: "语义差异",
    description: "标注每处变更的实际类型：移动、重命名、重新格式化或提取。",
  },
  callFlow: {
    description: "显示不同 Git 提交之间的函数调用栈差异。支持 22 种语言（基于 AST，使用 Tree-sitter 构建）。",
    note: "调用流程基于语法分析，不使用类型解析或运行时跟踪，因此仅供导航参考，不能证明某条路径实际会执行。",
  },
  packages: {
    description: "在 package.json 和锁文件的差异上方显示新增、移除和变更的依赖项。",
  },
  files: { title: "文件与默认设置" },
} as const;

export const DISPLAY_WORDS = {
  layout: "并排或统一",
  layoutOptions: [
    { value: 'split' as const, label: "并排视图" },
    { value: 'unified' as const, label: "合并视图" },
  ],
  wrap: DIFF_DISPLAY_LABELS.wrap,
  lineNumbers: DIFF_DISPLAY_LABELS.lineNumbers,
  backgrounds: DIFF_DISPLAY_LABELS.backgrounds,
  backgroundStrength: DIFF_DISPLAY_LABELS.backgroundStrength,
  minimap: DIFF_DISPLAY_LABELS.minimap,
  changeMarks: DIFF_DISPLAY_LABELS.changeMarks,
  changedWords: DIFF_DISPLAY_LABELS.changedWords,
  tabSize: DIFF_DISPLAY_LABELS.tabSize,
  decreaseTabSize: DIFF_DISPLAY_LABELS.decreaseTabSize,
  increaseTabSize: DIFF_DISPLAY_LABELS.increaseTabSize,
  wholeFile: DIFF_DISPLAY_LABELS.wholeFile,
  hideWhitespace: DIFF_DISPLAY_LABELS.hideWhitespace,
} as const;

export const FONT_WORDS = {
  label: "代码字体",
  description: "差异视图中代码行使用的字体系列",
  previewText: "预览：const x = fn(42);",
  customAriaLabel: "自定义代码字体名称",
  customPlaceholder: "已安装的字体名称，例如 Iosevka",
  notFoundText: "未找到字体，差异视图将改用等宽字体",
  sizeLabel: "代码字号",
  sizeDescription: "差异视图中代码行的字号",
  sizeAuto: "自动",
  sizeReset: "重置",
} as const;

export const DIFF_FONT_OPTIONS = [
  { value: '', label: "主题默认" },
  { value: 'Fira Code', label: 'Fira Code' },
  { value: 'Hack', label: 'Hack' },
  { value: 'IBM Plex Mono', label: 'IBM Plex Mono' },
  { value: 'Inconsolata', label: 'Inconsolata' },
  { value: 'JetBrains Mono', label: 'JetBrains Mono' },
  { value: 'Red Hat Mono', label: 'Red Hat Mono' },
  { value: 'Roboto Mono', label: 'Roboto Mono' },
  { value: 'Source Code Pro', label: 'Source Code Pro' },
  { value: 'Atkinson Hyperlegible Mono', label: 'Atkinson Hyperlegible' },
];

export const HOVER_WORDS = {
  label: "悬停卡片",
  description: `将指针悬停在差异中的符号上，即可查看其定义位置和引用来源。需要安装 ripgrep 并在本地检出仓库；搜索无结果时不显示卡片。无论是否有结果，${modKeyWord}+单击仍可打开“引用”面板。`,
  delay: "指针悬停多久后请求显示卡片",
} as const;

/**
 * The modifier gate is the platform's primary modifier: Cmd on macOS, Ctrl on
 * Windows and Linux. Labeled through modKeyWord so the control names the key
 * the reader actually has.
 */
export const TOKEN_HOVER_TRIGGER_OPTIONS = [
  { value: 'hover' as const, label: "悬停即显示" },
  { value: 'modifier' as const, label: `按住 ${modKeyWord}` },
  { value: 'off' as const, label: "关闭" },
];
/** SegmentedControl keys on strings, so the ms values ride as their digits. */
export type TokenHoverDelayOption = '150' | '300' | '700';
export const TOKEN_HOVER_DELAY_OPTIONS = [
  { value: '150' as const, label: "快速" },
  { value: '300' as const, label: "默认" },
  { value: '700' as const, label: "稍后显示" },
];

export const SEMANTIC_WORDS = {
  master: "语义变更",
  masterDescription: "按新增、修改、移动和删除分类整理函数、类及其他具名代码。默认启用。",
  moved: DIFF_DISPLAY_LABELS.moved,
  movedDescription: "按实际操作类型展示移动、重命名、重新格式化、提取和内联的代码。",
  /** Under Show moved & renamed code and Power Up while the master switch is off: they stay, greyed. */
  offWhileMasterOff: "“语义变更”关闭时，此项也会关闭。",
} as const;

export const CALL_FLOW_WORDS = { label: "调用流程" } as const;

export const PACKAGE_WORDS = {
  card: "包变更",
  lookup: "在 npm 上查询包信息",
  lookupDescription: "查询许可证、发布日期和每周下载量。会将发生变更的公开包的名称发送至 registry.npmjs.org 和 api.npmjs.org。",
  lookupEnvOff: 'Off: PLANNOTATOR_PACKAGE_LOOKUP=0.',
} as const;

export const FILES_WORDS = {
  autoViewed: "自动标为已看",
  autoViewedDescription: "滚动浏览完文件或切换到其他文件时，自动将该文件标为已看。手动取消已看标记的文件将保持未看状态，刷新后有变更的文件也会变为未看。",
  git: 'Git',
  jj: 'Jujutsu',
  grouping: "默认文件分组",
  groupingDescription: "打开代码审阅时，文件树对文件的分组方式",
  groupingUnavailable: "此仓库无法按 Git 状态分组（无法确定其基准分支），因此打开审阅时会按类型分组。此偏好设置在支持按 Git 状态分组的仓库中仍然有效。",
  groupingOptions: [
    { value: 'sections' as const, label: "按 Git 状态" },
    { value: 'tree' as const, label: "按类型" },
  ],
  diffView: "默认差异视图",
  diffViewDescription: "打开代码审阅时显示哪些变更",
  jjDiffViewDescription: "在 Jujutsu 仓库中打开审阅时显示哪些变更",
  gitDiffViewAria: "默认差异视图（Git）",
  jjDiffViewAria: "默认差异视图（Jujutsu）",
} as const;

export const DEFAULT_DIFF_TYPE_OPTIONS = [
  // "All Changes" belongs to since-base (the flagship composite); uncommitted
  // reverts to its plain name so the two stay distinguishable side by side.
  { value: 'since-base' as const, label: "所有变更（推荐）", description: "当前分支从 main 分出以来的所有变更，包括已提交、未提交和未跟踪的内容" },
  { value: 'local-vs-remote' as const, label: "本地与远程分支对比", description: "将本地分支和工作树与上次获取的远程跟踪分支进行对比" },
  { value: 'uncommitted' as const, label: "未提交", description: "自上次提交以来的所有变更" },
  { value: 'unstaged' as const, label: "未暂存", description: "仅显示尚未暂存的变更" },
  { value: 'staged' as const, label: "已暂存", description: "仅显示已暂存待提交的变更" },
  { value: 'merge-base' as const, label: "已提交的变更（PR 视图）", description: "在此分支上已提交的所有变更" },
  { value: 'all' as const, label: "所有文件（HEAD）", description: "将 HEAD 中所有已跟踪的文件显示为新增内容" },
];
// Labels match the jj diff picker (getJjContext in packages/shared/jj-core.ts).
export const JJ_DEFAULT_DIFF_TYPE_OPTIONS = [
  { value: 'jj-current', label: "当前变更", description: "仅显示工作副本变更（@）" },
  { value: 'jj-last', label: "最近一次变更", description: "工作副本的上一个变更（@-）" },
  { value: 'jj-line', label: "工作脉络", description: "当前开发线从 trunk 分出以来的所有变更" },
  { value: 'jj-evolog', label: "演变差异", description: "当前变更的演变过程" },
  { value: 'jj-all', label: "所有文件", description: "将工作副本中的所有文件显示为新增内容" },
] as const;

// --- Power Up ---------------------------------------------------------------

export const POWER_UP_PROVIDER_NAMES = { jev: 'Jev', clef: 'Clef', openai: 'OpenAI Decisions', custom: "自定义" } as const;
export type PowerUpProvider = keyof typeof POWER_UP_PROVIDER_NAMES;
export type PowerUpFailure = 'missing' | 'invalidUrl' | 'refused' | 'noCredit' | 'noAnswer';

export const PROVIDER_SETTINGS = {
  jev: { title: "Jev 密钥", credential: "一个 Jev 密钥", label: "TypeSafe API 密钥", hint: "粘贴 TypeSafe 账户中的密钥", modelHint: "Jev 使用你的 TypeSafe 账户运行。" },
  clef: { title: 'Workers AI', credential: "一个 Clef 令牌", label: "Workers AI 令牌", hint: "你的 Cloudflare 账户 ID 和 Workers AI 令牌", modelHint: "Clef 使用你的 Cloudflare 账户运行。" },
  openai: { title: "OpenAI 密钥", credential: "一个 OpenAI API 密钥", label: "OpenAI API 密钥", hint: "粘贴 OpenAI 项目的 API 密钥", modelHint: "OpenAI Decisions 使用你的 OpenAI API 项目运行。" },
  custom: { title: "自定义端点", credential: "一个自定义端点密钥", label: "自定义 API 密钥", hint: "端点 URL、可选模型、身份验证请求头和 API 密钥", modelHint: "可使用你自己的服务器，前提是它兼容 Jev 的 API。" },
} satisfies Record<PowerUpProvider, { title: string; credential: string; label: string; hint: string; modelHint: string }>;

export const POWER_UP_WORDS = {
  label: "增强功能",
  model: 'Model',
  motion: "动效",
  motionDescription: "“流动”会让条带缓慢移动。这是一项实验性功能，会略微降低滚动流畅度。两种模式都会遵循系统的“减少动态效果”设置。",
  motionOptions: [
    { value: 'still' as const, label: "静止" },
    { value: 'stream' as const, label: "流动" },
  ],
  unavailable: "此审阅主机无法保存密钥。",
  envModel: (summary: string) => `${summary} · 通过环境变量配置`,
  envKey: "由 PLANNOTATOR_OPINION_API_KEY 提供",
  apiKey: "API 密钥",
  accountIdCaption: "账户 ID",
  accountIdLabel: "Cloudflare 账户 ID",
  tokenCaption: "令牌",
  endpointCaption: "端点 URL",
  endpointLabel: "自定义端点 URL",
  modelCaption: 'Model (optional)',
  modelLabel: "自定义模型",
  authCaption: "身份验证",
  authLabel: "身份验证请求头",
  authOptions: [
    { value: 'bearer' as const, label: 'Bearer' },
    { value: 'api-key' as const, label: 'Api-Key' },
  ],
  remove: "移除",
  checking: "正在检查…",
  saved: "已保存",
  checkAndSave: "检查并保存",
  keptHere: "保存在此计算机上",
  addAccountId: "添加账户 ID",
  addToken: "添加令牌",
  addApiKey: "添加 API 密钥",
  addEndpoint: "添加端点 URL",
  invalidUrl: "请输入 http 或 https 端点 URL",
} as const;

/** Jev and Custom speak the systemone contract, so only they go to an endpoint the person chose. */
export function takesEndpoint(provider: PowerUpProvider): boolean {
  return provider === 'jev' || provider === 'custom';
}

export function targetName(provider: PowerUpProvider, endpoint: string | null): string {
  if (takesEndpoint(provider) && endpoint) return endpoint;
  return POWER_UP_PROVIDER_NAMES[provider];
}

function footerTarget(provider: PowerUpProvider, endpoint: string | null): string {
  if (provider === 'custom' && !endpoint) return "你的自定义端点";
  return targetName(provider, endpoint);
}

export function powerUpFooter(provider: PowerUpProvider, endpoint: string | null): string {
  return `使用你自己的密钥和账户，代码将发送至${footerTarget(provider, endpoint)}。仅发送引擎需要询问的函数，绝不会发送仓库中的其他代码。`;
}

export function powerUpDescription(configured: boolean): string {
  const suffix = configured
    ? "启用后，模型会复核每一次语义差异。"
    : "在下方添加密钥即可启用。";
  return `模型会复核引擎无法自行归类的变更。${suffix}`;
}

export function addKeyHint(provider: PowerUpProvider, endpoint: string | null): string {
  if (!takesEndpoint(provider) || !endpoint) return PROVIDER_SETTINGS[provider].hint;
  return provider === 'custom' ? `${endpoint} 的密钥和身份验证信息` : `粘贴 ${endpoint} 的密钥`;
}

export function missingKeyText(provider: PowerUpProvider, endpoint: string | null): string {
  if (provider === 'custom' || (provider === 'jev' && endpoint)) return POWER_UP_WORDS.addApiKey;
  return `添加你的${PROVIDER_SETTINGS[provider].label}`;
}

export function failureText(provider: PowerUpProvider, failure: PowerUpFailure, endpoint: string | null): string {
  const name = targetName(provider, endpoint);
  if (failure === 'missing') return missingKeyText(provider, endpoint);
  if (failure === 'invalidUrl') return POWER_UP_WORDS.invalidUrl;
  if (failure === 'refused') return `${name} 拒绝了此${provider === 'clef' ? 'token' : 'key'}`;
  if (failure === 'noCredit') return `此 ${name} 账户的额度已用完`;
  return `${name} 未响应，请稍后重试。`;
}

export function customTargetSummary(endpoint: string | null, model: string | null): string | null {
  if (!endpoint && !model) return null;
  const host = endpoint ?? 'Jev';
  return model ? `${host} · ${model}` : host;
}

export function nextKeyLabel(provider: PowerUpProvider, endpoint: string | null): string {
  if (takesEndpoint(provider) && endpoint) return `${endpoint} 的密钥`;
  return PROVIDER_SETTINGS[provider].credential;
}

export function providerDefaultHint(provider: PowerUpProvider, endpoint: string | null, model: string | null): string {
  const fallback = PROVIDER_SETTINGS[provider].modelHint;
  if (!takesEndpoint(provider)) return fallback;
  return customTargetSummary(endpoint, model) ?? fallback;
}

export function keepsPoweringUp(active: string, provider: PowerUpProvider, endpoint: string | null): string {
  return `在${nextKeyLabel(provider, endpoint)}可用之前，继续使用 ${active} 提供增强功能。`;
}

export function keyWorks(ms: number): string {
  return `✓ 密钥可用 · ${ms} 毫秒`;
}

export function saveButtonLabel(checking: boolean, saved: boolean, complete: boolean): string {
  if (checking) return POWER_UP_WORDS.checking;
  return saved && !complete ? POWER_UP_WORDS.saved : POWER_UP_WORDS.checkAndSave;
}

export function rowTitle(provider: PowerUpProvider, endpoint: string | null): string {
  if (provider === 'jev' && endpoint) return POWER_UP_WORDS.apiKey;
  return PROVIDER_SETTINGS[provider].title;
}
