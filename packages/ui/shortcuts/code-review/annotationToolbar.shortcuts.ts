import { defineShortcutScope } from '../core';
import { createShortcutScopeHook } from '../runtime';

export const reviewAnnotationToolbarShortcuts = defineShortcutScope({
  id: 'review-annotation-toolbar',
  title: "审阅批注工具栏",
  shortcuts: {
    submitComment: {
      description: "提交评论",
      bindings: ['Mod+Enter'],
      hint: "在“设置 → 常规”中开启“按 Enter 保存评论”后，也可按 Enter 保存，按 Shift+Enter 换行。",
      section: "批注",
      displayOrder: 10,
    },
    indentSuggestedCode: {
      description: "缩进建议代码",
      bindings: ['Tab'],
      section: "批注",
      displayOrder: 20,
    },
    cancel: {
      description: "关闭评论编辑器",
      bindings: ['Escape'],
      section: "批注",
      hint: "审阅评论编辑器打开时可用。",
      displayOrder: 30,
    },
  },
});

export const useReviewAnnotationToolbarShortcuts = createShortcutScopeHook(reviewAnnotationToolbarShortcuts);
