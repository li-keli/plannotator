import { defineShortcutScope } from '../core';
import { createShortcutScopeHook } from '../runtime';

export const annotationPanelShortcuts = defineShortcutScope({
  id: 'annotation-panel',
  title: "批注面板",
  shortcuts: {
    saveEdit: {
      description: "保存批注修改",
      bindings: ['Mod+Enter'],
      section: "批注",
      hint: "在侧边面板中编辑批注时可用。在“设置 → 常规”中开启“按 Enter 保存评论”后，也可按 Enter 保存。",
      displayOrder: 50,
    },
    cancelEdit: {
      description: "取消编辑批注",
      bindings: ['Escape'],
      section: "批注",
      hint: "在侧边面板中编辑批注时可用。",
      displayOrder: 60,
    },
  },
});

export const useAnnotationPanelShortcuts = createShortcutScopeHook(annotationPanelShortcuts);
