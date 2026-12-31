import { defineShortcutScope } from '../core';
import { createShortcutScopeHook } from '../runtime';

/**
 * Moving around the repository in code review (approved design record
 * "review-explorer", step 3). VS Code's own default keys per system, so a
 * reviewer's hands already know them. None of them takes a key code review
 * used before; ⌘P / Ctrl+P is the browser's Print, replaced here in code
 * review only.
 */
export const reviewExplorerShortcuts = defineShortcutScope({
  id: 'review-explorer',
  title: "跳转到",
  shortcuts: {
    goToFile: {
      description: "转到文件",
      bindings: ['Mod+P'],
      section: "跳转到",
      hint: "模糊搜索差异所用版本中仓库的所有文件。有变更的文件会标出，匹配度相同时优先显示。未输入内容时，显示最近打开的文件。",
      preventDefault: true,
      displayOrder: 10,
    },
    goToDefinition: {
      description: "转到定义",
      bindings: ['F12', 'Mod+F12'],
      section: "跳转到",
      hint: "查找指针下的符号（或上次点击的符号）。若只有一个明确定义，则打开所在文件并跳转到对应行；若有多个定义，则打开引用面板。若浏览器将 F12 保留给开发者工具，可使用 Mod+F12。需要在本地检出仓库。",
      preventDefault: true,
      displayOrder: 20,
    },
    goToReferences: {
      description: "跳转到引用",
      bindings: ['Shift+F12'],
      section: "跳转到",
      hint: "打开指针下方符号的引用面板。选择一条结果即可打开所在文件并跳转到对应行。",
      preventDefault: true,
      displayOrder: 30,
    },
    navigateBack: {
      description: "返回",
      bindings: ['Ctrl+-'],
      platformBindings: {
        mac: ['Ctrl+-'],
        windows: ['Alt+ArrowLeft'],
        linux: ['Ctrl+Alt+-'],
      },
      section: "跳转到",
      hint: "返回上一次跳转（跳转到文件、跳转到定义或查看引用）的起点，不离开当前审阅。",
      preventDefault: true,
      displayOrder: 40,
    },
    navigateForward: {
      description: "前进",
      bindings: ['Ctrl+Shift+-'],
      platformBindings: {
        mac: ['Ctrl+Shift+-'],
        windows: ['Alt+ArrowRight'],
        linux: ['Ctrl+Shift+-'],
      },
      section: "跳转到",
      displayOrder: 50,
      preventDefault: true,
    },
    nextChange: {
      description: "下一处变更",
      bindings: ['Alt+F5'],
      section: "跳转到",
      hint: "跳转到当前文件中下一段连续的变更行；若已过最后一段，则跳转到下一个有变更的文件。",
      preventDefault: true,
      displayOrder: 60,
    },
    previousChange: {
      description: "上一处变更",
      bindings: ['Shift+Alt+F5'],
      section: "跳转到",
      preventDefault: true,
      displayOrder: 70,
    },
  },
});

export const useReviewExplorerShortcuts = createShortcutScopeHook(reviewExplorerShortcuts);
