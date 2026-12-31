import { defineShortcutScope } from '../core';
import { createShortcutScopeHook } from '../runtime';

export const reviewMarkdownPreviewShortcuts = defineShortcutScope({
  id: 'review-markdown-preview',
  title: "Markdown 文件",
  shortcuts: {
    cycleMarkdownView: {
      description: "在源码、变更和阅读视图间循环切换当前 Markdown 文件的显示方式",
      bindings: ['P'],
      section: "Markdown 文件",
      hint: "适用于当前打开的文件，或“所有文件”视图顶部的文件。新增和已删除的文件没有变更视图。未手动设置视图的 Markdown 文件会沿用你的选择。",
      displayOrder: 10,
    },
  },
});

export const useReviewMarkdownPreviewShortcuts = createShortcutScopeHook(reviewMarkdownPreviewShortcuts);
