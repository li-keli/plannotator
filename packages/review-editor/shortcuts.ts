import {
  createDoubleTapShortcutsHook,
  createShortcutRegistry,
  createShortcutScopeHook,
  decisionControlShortcuts,
  defineShortcutScope,
  historyShortcuts,
  reviewAiShortcuts,
  reviewAllFilesDiffShortcuts,
  reviewAnnotationToolbarShortcuts,
  reviewFileTreeShortcuts,
  reviewPrCommentsShortcuts,
  reviewSuggestionModalShortcuts,
  reviewMarkdownPreviewShortcuts,
  reviewExplorerShortcuts,
  type ShortcutSurface,
} from '@plannotator/ui/shortcuts';
import { reviewCallTreeShortcuts } from './components/callTree/callTree.shortcuts';
import { reviewGuideShortcuts } from './components/guide/guide.shortcuts';

export const reviewEditorShortcuts = defineShortcutScope({
  id: 'review-editor',
  title: "审阅编辑器",
  shortcuts: {
    submit: {
      description: "批准 / 发送反馈（以顶部栏显示为准）",
      bindings: ['Mod+Enter'],
      section: "操作",
      hint: "触发顶部栏的主操作：没有批注时批准，否则发送反馈。",
      displayOrder: 10,
    },
    openDecisionNote: {
      description: "附言发送",
      bindings: ['Mod+Shift+Enter'],
      section: "操作",
      hint: "打开发送菜单中的附言编辑器，然后按 Mod+Enter 即可同时发送审阅和附言。",
      displayOrder: 15,
    },
    copyFeedback: {
      description: "复制反馈到剪贴板",
      bindings: ['Mod+Shift+Y'],
      section: "操作",
      displayOrder: 20,
    },
    focusSearch: {
      description: "聚焦搜索框",
      bindings: ['Mod+F'],
      section: "搜索",
      hint: "文件树的搜索栏显示时可用。",
      displayOrder: 10,
    },
    nextSearchMatch: {
      description: "下一个搜索结果",
      bindings: ['Enter', 'F3'],
      section: "搜索",
      displayOrder: 20,
    },
    prevSearchMatch: {
      description: "上一个搜索结果",
      bindings: ['Shift+Enter', 'Shift+F3'],
      section: "搜索",
      displayOrder: 30,
    },
    clearSearch: {
      description: "清空搜索 / 关闭面板",
      bindings: ['Escape'],
      section: "搜索",
      displayOrder: 40,
    },
    toggleDestination: {
      description: "切换审阅发送目标",
      bindings: ['Alt Alt'],
      section: "操作",
      hint: "在 PR 审阅模式下，连按两次可在平台和智能体之间切换。",
      displayOrder: 30,
    },
    toggleFileTree: {
      description: "显示/隐藏文件树",
      bindings: ['Mod+B'],
      section: "布局",
      displayOrder: 10,
    },
    toggleSidebar: {
      description: "显示/隐藏审阅侧边栏",
      bindings: ['Mod+.'],
      section: "布局",
      displayOrder: 20,
    },
    toggleGuide: {
      description: "切换引导式审阅",
      bindings: ['Mod+Shift+G'],
      section: "布局",
      hint: "打开或关闭全屏引导式审阅界面。",
      displayOrder: 40,
    },
    toggleViewed: {
      description: "切换文件已看状态",
      bindings: ['V'],
      section: "文件操作",
      hint: "将当前差异文件标为已看（在“所有文件”视图中会自动折叠）。",
      displayOrder: 10,
    },
    stageFile: {
      description: "暂存当前文件",
      bindings: ['A'],
      section: "文件操作",
      hint: "支持暂存时可用（PR 审阅模式下不可用）。",
      displayOrder: 20,
    },
    nextChange: {
      description: "下一处变更",
      bindings: ['N'],
      section: "文件导航",
      hint: "在当前打开的文件中滚动到下一组连续变更行，或在“所有文件”视图中跨已展开的文件查找。跳过已折叠的文件和以渲染模式显示的 Markdown 文件。",
      displayOrder: 50,
    },
    prevChange: {
      description: "上一处变更",
      bindings: ['Shift+N'],
      section: "文件导航",
      hint: "滚动到上一组连续变更行。",
      displayOrder: 60,
    },
  },
});

export const useReviewEditorShortcuts = createShortcutScopeHook(reviewEditorShortcuts);
export const useReviewEditorDoubleTap = createDoubleTapShortcutsHook(reviewEditorShortcuts);

export const reviewSettingsShortcutRegistry = createShortcutRegistry([
  reviewEditorShortcuts,
  decisionControlShortcuts,
  historyShortcuts,
  reviewFileTreeShortcuts,
  reviewGuideShortcuts,
  reviewExplorerShortcuts,
  reviewCallTreeShortcuts,
  reviewAllFilesDiffShortcuts,
  reviewMarkdownPreviewShortcuts,
  reviewAnnotationToolbarShortcuts,
  reviewSuggestionModalShortcuts,
  reviewAiShortcuts,
  reviewPrCommentsShortcuts,
] as const);

export const codeReviewSurface: ShortcutSurface = {
  slug: 'code-review',
  title: "代码审阅",
  description: "代码审阅界面提供的快捷键。",
  registry: reviewSettingsShortcutRegistry,
};
