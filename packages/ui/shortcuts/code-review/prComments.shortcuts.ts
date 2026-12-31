import { defineShortcutScope } from '../core';
import { createShortcutScopeHook } from '../runtime';

export const reviewPrCommentsShortcuts = defineShortcutScope({
  id: 'review-pr-comments',
  title: "PR 评论",
  shortcuts: {
    focusSearch: {
      description: "聚焦 PR 评论搜索框",
      bindings: ['Mod+Shift+F'],
      section: "PR 评论",
      hint: "审阅侧边栏中的“PR 评论”标签页打开时可用。",
      displayOrder: 10,
    },
  },
});

export const useReviewPrCommentsShortcuts = createShortcutScopeHook(reviewPrCommentsShortcuts);
