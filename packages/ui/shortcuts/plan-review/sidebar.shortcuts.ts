import { defineShortcutScope } from '../core';
import { createShortcutScopeHook } from '../runtime';

export const annotateSidebarShortcuts = defineShortcutScope({
  id: 'annotate-sidebar',
  title: "批注侧边栏",
  shortcuts: {
    toggleContents: {
      description: "显示/隐藏目录侧边栏",
      bindings: ['Mod+B'],
      section: "侧边栏",
      displayOrder: 10,
      preventDefault: true,
    },
    toggleFiles: {
      description: "显示/隐藏文件侧边栏",
      bindings: ['Mod+Shift+B'],
      section: "侧边栏",
      hint: "显示“文件”标签页时可用。",
      displayOrder: 20,
      preventDefault: true,
    },
  },
});

export const useAnnotateSidebarShortcuts = createShortcutScopeHook(annotateSidebarShortcuts);
