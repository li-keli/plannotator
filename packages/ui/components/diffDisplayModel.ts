/**
 * What the diff gear (`DiffDisplayOptions.tsx`) and Settings → Reviews
 * (`settings/ReviewSettingsPage.tsx`) both say and both enforce, from one
 * place so the two can never drift: each row's name, the tab-size range, and
 * when Background strength is offered. The option lists live beside the gear
 * (their icons are JSX).
 */

export const DIFF_DISPLAY_LABELS = {
  wrap: "长行自动换行",
  lineNumbers: "行号",
  backgrounds: "背景色",
  backgroundStrength: "背景色强度",
  minimap: "缩略图",
  changeMarks: "变更标记",
  changedWords: "有变更的词",
  tabSize: "制表符宽度",
  decreaseTabSize: "减小制表符宽度",
  increaseTabSize: "增大制表符宽度",
  wholeFile: "整个文件",
  hideWhitespace: "隐藏空白字符",
  moved: "显示移动和重命名的代码",
} as const;

export const DIFF_TAB_SIZE_MIN = 1;
export const DIFF_TAB_SIZE_MAX = 8;

/** A tab size the diffs can draw: a whole number from 1 to 8. */
export function clampDiffTabSize(n: number): number {
  return Math.max(DIFF_TAB_SIZE_MIN, Math.min(DIFF_TAB_SIZE_MAX, Math.round(n)));
}

/** Background strength means something only while backgrounds are drawn. */
export function offersBackgroundStrength(showBackground: boolean): boolean {
  return showBackground;
}
