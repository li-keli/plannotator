import { defineShortcutScope } from '../core';
import { createShortcutScopeHook } from '../runtime';

/**
 * Document-chrome view commands shared by plan review and annotate mode.
 *
 * Focus mode is the keyboard entry point to the same view state the document
 * card's `Focus` control drives: both side panels collapse in one press and the
 * previous arrangement comes back on the next one.
 *
 * Edit mode is its sibling: the same chord the card's `Edit` / `Done` control
 * drives, opening the markdown source editor in place and committing back to
 * the viewer — the scroll position survives both directions, so a mid-document
 * fix never costs a scroll to the top and back.
 */
export const documentViewShortcuts = defineShortcutScope({
  id: 'document-view',
  title: "文档视图",
  shortcuts: {
    toggleFocusMode: {
      description: "切换专注模式",
      bindings: ['Mod+.'],
      section: "查看",
      hint: "同时折叠目录侧边栏和右侧面板；再按一次即可恢复之前打开的面板。",
      displayOrder: 10,
      preventDefault: true,
    },
    toggleEditMode: {
      description: "切换编辑模式",
      bindings: ['Mod+E'],
      section: "查看",
      hint: "在当前位置打开 Markdown 源码编辑器，保留滚动位置；再按一次即可提交修改并返回批注模式。",
      displayOrder: 20,
      preventDefault: true,
    },
  },
});

export const useDocumentViewShortcuts = createShortcutScopeHook(documentViewShortcuts);
