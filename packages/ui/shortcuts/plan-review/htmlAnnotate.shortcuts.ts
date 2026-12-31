import { defineShortcutScope } from '../core';
import { createShortcutScopeHook } from '../runtime';

// Chords for the HTML and live-app annotate surfaces. Both are mirrored inside
// the sandboxed iframe by the bridge (focus usually lives in there on live
// apps) and forwarded to the parent, so they work regardless of which document
// owns the keyboard. No bare-letter binding: bare letters belong to
// type-to-comment and the page itself.
//
// `Mod+Shift+X` for the tools rather than a mnemonic letter: every mnemonic
// candidate is claimed by a browser (H = Chrome's Home / Firefox's history
// library, E/I/J/K/C = devtools, B/O = bookmarks, V = paste-as-plain-text,
// T = reopen tab), and a chord the browser eats is worse than an arbitrary
// one. X is unassigned in Chrome, Firefox, Safari and Edge on every platform.
export const htmlAnnotateShortcuts = defineShortcutScope({
  id: 'html-annotate',
  title: "HTML 批注",
  shortcuts: {
    toggleAnnotateMode: {
      description: "切换批注模式",
      bindings: ['Mod+Shift+A'],
      section: "批注",
      hint: "在 HTML 页面和运行中的应用界面上，切换为捕获点击以添加批注，或让页面正常响应点击。按 Esc 也可退出批注模式，使用此组合键可重新进入。",
      preventDefault: true,
      displayOrder: 0,
    },
    toggleTools: {
      description: "显示或隐藏工具",
      bindings: ['Mod+Shift+X'],
      section: "批注",
      hint: "在 HTML 页面和运行中的应用界面上，功能与顶部的眼睛图标相同，可显示或隐藏页面上方的所有悬浮控件。打开 HTML 页面时默认隐藏工具。",
      preventDefault: true,
      displayOrder: 1,
    },
  },
});

export const useHtmlAnnotateShortcuts = createShortcutScopeHook(htmlAnnotateShortcuts);
