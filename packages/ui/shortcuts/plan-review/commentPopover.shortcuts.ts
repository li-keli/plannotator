import { defineShortcutScope } from '../core';

export const commentPopoverShortcuts = defineShortcutScope({
  id: 'comment-popover',
  title: "评论编辑器",
  shortcuts: {
    submit: {
      description: "提交评论",
      bindings: ['Mod+Enter'],
      hint: "在“设置 → 常规”中开启“按 Enter 保存评论”后，也可按 Enter 保存，按 Shift+Enter 换行。",
      section: "批注",
      displayOrder: 30,
    },
    cancel: {
      description: "关闭评论",
      bindings: ['Escape'],
      section: "批注",
      hint: "评论编辑器打开时可用。",
      displayOrder: 40,
    },
    skillMenuOpen: {
      description: "引用智能体技能（打开技能菜单）",
      bindings: ['/', '$'],
      section: "批注",
      hint: "在评论编辑器中，在单词开头输入 / 或 $ 即可打开技能菜单，继续输入可筛选。默认不选中任何项，此时按 Enter 仍会换行。用方向键选中一项（或点击该项）后，按 Enter 或 Tab 即可插入。按 Escape 关闭菜单。",
      displayOrder: 50,
    },
  },
});
