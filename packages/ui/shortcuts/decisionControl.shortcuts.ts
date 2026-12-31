import { defineShortcutScope } from './core';

/**
 * The header decision control's note composer (shortcuts root, not
 * plan-review/ or code-review/: both apps mount the identical control with
 * identical semantics).
 *
 * Documents ONLY the chords the control actually implements — bindings must
 * match shipped behavior (`DecisionControl.tsx`). Enter is a newline in the
 * note field and must never be documented as submit.
 */
export const decisionControlShortcuts = defineShortcutScope({
  id: 'decision-control',
  title: "审阅决策控制",
  shortcuts: {
    submitNote: {
      description: "将备注与所选决定一并发送",
      bindings: ['Mod+Enter'],
      section: "操作",
      hint: "在决定控件的备注输入框打开时可用。按 Enter 换行。",
      displayOrder: 12,
    },
    closeNote: {
      description: "返回决定菜单并保留备注",
      bindings: ['Escape'],
      section: "操作",
      hint: "在决定控件的备注输入框打开时可用。",
      displayOrder: 14,
    },
  },
});
