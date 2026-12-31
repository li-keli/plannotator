import { configStore } from '../config';

export type PlanWidth = 'compact' | 'default' | 'wide';

/**
 * `fills: true` means the document has no cap: it takes the whole space
 * between the side panels (the column's own side padding still applies).
 * `px` stays a number on every option so a host reading it keeps compiling;
 * on a filling option it is only the width it used to stop at.
 */
export const PLAN_WIDTH_OPTIONS: { id: PlanWidth; label: string; px: number; hint: string; fills?: true }[] = [
  { id: 'compact', label: "紧凑", px: 832, hint: "最适合阅读。行宽适中，适合在笔记本电脑上使用和专注审阅。" },
  { id: 'default', label: "默认", px: 1040, hint: "布局均衡。为代码块留出更多空间，同时兼顾可读性。" },
  { id: 'wide', label: "宽松", px: 1280, fills: true, hint: "适合大屏幕，尤其适合查看图表和较宽的代码。" },
];

/** The document's max width for a choice; null means no cap (fill the space). */
export function getPlanMaxWidth(width: PlanWidth): number | null {
  const option = PLAN_WIDTH_OPTIONS.find((candidate) => candidate.id === width) ?? PLAN_WIDTH_OPTIONS[0];
  return option.fills ? null : option.px;
}

export interface UIPreferences {
  tocEnabled: boolean;
  stickyActionsEnabled: boolean;
  planWidth: PlanWidth;
}

/**
 * Settings → Display's Auto-open Sidebar, Sticky Actions and Plan Width. The
 * values live in the config registry (`tocEnabled`, `stickyActionsEnabled`,
 * `planWidth`), so they sync to config.json's `displayOptions` like the other
 * Display settings; the cookie keys are unchanged.
 */
export function getUIPreferences(): UIPreferences {
  return {
    tocEnabled: configStore.get('tocEnabled'),
    stickyActionsEnabled: configStore.get('stickyActionsEnabled'),
    planWidth: configStore.get('planWidth'),
  };
}

/** Saves only the keys that changed, so an untouched default is never written to config.json. */
export function saveUIPreferences(prefs: UIPreferences): void {
  const current = getUIPreferences();
  if (prefs.tocEnabled !== current.tocEnabled) configStore.set('tocEnabled', prefs.tocEnabled);
  if (prefs.stickyActionsEnabled !== current.stickyActionsEnabled) {
    configStore.set('stickyActionsEnabled', prefs.stickyActionsEnabled);
  }
  if (prefs.planWidth !== current.planWidth) configStore.set('planWidth', prefs.planWidth);
}
