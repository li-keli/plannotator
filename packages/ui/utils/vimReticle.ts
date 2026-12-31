import type { SemanticTarget } from './blockTargeting';
import type { VimRestorableState } from './vimNavigation';
import type { VimHudCommand } from './vimHud';

const CURSOR_DESCRIPTORS: Partial<
  Record<VimHudCommand['actionId'], string>
> = {
  moveDown: "下一行",
  moveUp: "上一行",
  lineStart: "行首",
  lineEnd: "行尾",
  wordForward: "下一个单词",
  wordBackward: "上一个词",
  wordEnd: "词尾",
  previousTextBlock: "上一段文本",
  nextTextBlock: "下一段文本",
  documentStart: "文档开头",
  documentEnd: "文档末尾",
};

const VISUAL_DESCRIPTORS: Partial<
  Record<VimHudCommand['actionId'], string>
> = {
  visual: "范围起点",
  visualBlock: "块选范围",
  wordForward: "下一个单词",
  wordBackward: "上一个词",
  wordEnd: "精确词元",
  lineStart: "移至行首",
  lineEnd: "移至行尾",
  moveDown: "下一行",
  moveUp: "上一行",
  previousTextBlock: "上一块",
  nextTextBlock: "下一块",
  swapSelectionEnds: "已交换选区两端",
};

type VimReticleSemanticTarget = Pick<SemanticTarget, 'kind' | 'label'>;

function semanticDescriptor(target: VimReticleSemanticTarget): string {
  switch (target.kind) {
    case 'code':
      return 'CODE';
    case 'math':
      return 'FORMULA';
    case 'table':
      return 'TABLE';
    case 'row':
      return 'ROW';
    case 'cell':
      return 'CELL';
    case 'group':
      return target.label.toUpperCase();
    case 'inline':
    case 'block':
      return (target.label.split(':')[0] || target.kind).toUpperCase();
  }
}

function cursorDescriptor(command: VimHudCommand | null): string {
  if (!command) return 'TEXT';
  if (command.actionId === 'moveOut' || command.actionId === 'refine') {
    const characterMotion = command.context === 'text' || command.context === 'visual';
    if (command.actionId === 'moveOut') {
      return characterMotion ? "上一个字符" : 'TEXT';
    }
    return characterMotion ? "下一个字符" : "行内文本";
  }
  return CURSOR_DESCRIPTORS[command.actionId] ?? 'TEXT';
}

/** Build the concise target label shared with the approved Vim demo. */
export function getVimReticleLabel(
  state: VimRestorableState,
  target: VimReticleSemanticTarget | null,
  command: VimHudCommand | null,
): string {
  if (state.phase === 'text') return `CURSOR · ${cursorDescriptor(command)}`;
  if (state.phase === 'visual') {
    return `VISUAL · ${
      command ? VISUAL_DESCRIPTORS[command.actionId] ?? 'RANGE' : 'RANGE'
    }`;
  }
  if (state.phase === 'visual-block') return "可视模式 · 块选范围";
  return `${state.phase === 'inline' ? 'INLINE' : 'BLOCK'} · ${
    target ? semanticDescriptor(target) : 'TARGET'
  }`;
}
