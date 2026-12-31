import { createShortcutScopeHook, defineShortcutScope } from '@plannotator/ui/shortcuts';

/**
 * Keys inside a Call tree (the tree has keyboard focus). They are bound to
 * the tree element, not the window, and stop there, so the file tree's
 * arrow keys and the All files `C` never see them. Enter opens the line and
 * C comments: the owner's decision of 2026-11-10 (the Paths cards keep their
 * own click-to-comment).
 */
export const reviewCallTreeShortcuts = defineShortcutScope({
  id: 'review-call-tree',
  title: "调用树",
  shortcuts: {
    moveDown: {
      description: "向下移动",
      bindings: ['ArrowDown'],
      section: "调用树",
      hint: "调用树获得焦点时生效。",
      preventDefault: true,
      displayOrder: 10,
    },
    moveUp: {
      description: "向上移动",
      bindings: ['ArrowUp'],
      section: "调用树",
      preventDefault: true,
      displayOrder: 20,
    },
    fold: {
      description: "折叠",
      bindings: ['ArrowLeft'],
      section: "调用树",
      hint: "当前行已折叠或没有子项时，移至其调用方。",
      preventDefault: true,
      displayOrder: 30,
    },
    unfold: {
      description: "展开",
      bindings: ['ArrowRight'],
      section: "调用树",
      hint: "当前行已展开时，移至其第一个调用项。",
      preventDefault: true,
      displayOrder: 40,
    },
    open: {
      description: "在差异中打开",
      bindings: ['Enter'],
      section: "调用树",
      hint: "打开当前行对应的文件并定位到相应行。",
      preventDefault: true,
      displayOrder: 50,
    },
    comment: {
      description: "评论",
      bindings: ['C'],
      section: "调用树",
      hint: "评论会像行内评论一样，添加到当前项对应的文件行上。",
      preventDefault: true,
      displayOrder: 60,
    },
    back: {
      description: "返回",
      bindings: ['Escape'],
      section: "调用树",
      hint: "从差异块打开的调用树会返回原差异块。",
      displayOrder: 70,
    },
  },
});

export const useReviewCallTreeShortcuts = createShortcutScopeHook(reviewCallTreeShortcuts);
