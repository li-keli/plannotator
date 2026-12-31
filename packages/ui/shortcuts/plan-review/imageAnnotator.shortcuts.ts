import { defineShortcutScope } from '../core';
import { createShortcutScopeHook } from '../runtime';

export const imageAnnotatorShortcuts = defineShortcutScope({
  id: 'image-annotator',
  title: "图片批注工具",
  shortcuts: {
    penTool: {
      description: "画笔工具",
      bindings: ['1'],
      section: "图片批注工具",
      displayOrder: 10,
    },
    arrowTool: {
      description: "箭头工具",
      bindings: ['2'],
      section: "图片批注工具",
      displayOrder: 20,
    },
    circleTool: {
      description: "圆形工具",
      bindings: ['3'],
      section: "图片批注工具",
      displayOrder: 30,
    },
    undo: {
      description: "撤销",
      bindings: ['Mod+Z'],
      section: "图片批注工具",
      preventDefault: true,
      displayOrder: 40,
    },
    redo: {
      description: "重做",
      bindings: ['Mod+Shift+Z', 'Mod+Y'],
      section: "图片批注工具",
      preventDefault: true,
      displayOrder: 50,
    },
    save: {
      description: "保存并关闭批注工具",
      bindings: ['Enter', 'Escape'],
      section: "图片批注工具",
      preventDefault: true,
      hint: "图片名称输入框获得焦点时，按 Escape 会先移出焦点，按 Enter 则确认名称；其他情况下，两个按键都会关闭批注工具。",
      displayOrder: 60,
    },
  },
});

export const useImageAnnotatorShortcuts = createShortcutScopeHook(imageAnnotatorShortcuts);
