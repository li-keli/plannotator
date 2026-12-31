import React, { useState } from 'react';
import { Menu } from '@base-ui/react/menu';
import { Tooltip } from '@plannotator/ui/components/Tooltip';
import type { DiffOption } from '@plannotator/shared/types';
import type { PickerTrigger } from './BaseBranchPicker';

interface DiffTypePickerProps {
  options: DiffOption[];
  activeDiffType: string;
  onSelect: (diffType: string) => void;
  isLoading?: boolean;
  hasBasePicker: boolean;
  /** The live active base (picker selection / server echo / --base flag). */
  activeBase?: string | null;
  /**
   * Draw the trigger as the caller's own button (the sidebar header's
   * sentence) instead of the field. The menu and its keyboard are the same.
   */
  trigger?: PickerTrigger;
}

/**
 * Long/full hex SHAs display as their 7-char prefix; branch names, tags, and
 * HEAD~N pass through unchanged (mirrors review-core's displayRef).
 */
export const displayRef = (ref: string): string =>
  /^[0-9a-f]{7,}$/i.test(ref) ? ref.slice(0, 7) : ref;

/**
 * Plain-English explanations shown in a tooltip next to each option.
 * Keep these short — they're hover hints, not docs.
 */
const OPTION_HINTS: Record<string, string> = {
  'since-base': "当前分支从基准分支分出后的所有变更，包括已提交、未提交和未跟踪的变更。相当于全部提交并推送后 PR 中显示的内容。",
  'local-vs-remote': "将本地分支及工作树与对应的远程跟踪分支比较，显示相对于上次抓取时的所有差异，包括已提交、未提交和未跟踪的变更。",
  uncommitted: "所有尚未提交的本地变更。",
  staged: "仅显示已通过 `git add` 暂存的内容。",
  unstaged: "不带参数运行 `git diff` 时显示的内容。",
  'last-commit': "仅显示最近一次提交。",
  'workspace-current': "工作区内各仓库当前的本地变更。",
  'workspace-staged': "工作区内各仓库已暂存的 Git 变更。",
  'workspace-unstaged': "工作区内各仓库未暂存的 Git 变更。",
  'workspace-last': "工作区内各仓库最近一次 Git 提交或上一个 jj 变更。",
  'jj-current': "当前 jj 变更中的改动。",
  'jj-last': "上一个 jj 变更中的改动。",
  'jj-line': "当前开发线上自所选书签或修订版本以来的变更。",
  'jj-evolog': "比较当前变更的两个演进版本，显示你修订的内容。",
  'jj-all': "将当前 jj 工作区中所有已跟踪的文件显示为新增内容。",
  branch: "直接与下方选择的基准分支比较。如果基准分支有新提交，可能会显示他人的提交。",
  'merge-base': "仅显示你在下方所选基准分支之上所做的变更，与 GitHub 的 PR 视图一致。",
  all: "将 HEAD 中所有已跟踪的文件显示为新增内容。与显示相对于基准分支的变更的“已提交”视图不同，此视图显示整个代码库。",
};

export const DiffTypePicker: React.FC<DiffTypePickerProps> = ({
  options,
  activeDiffType,
  onSelect,
  isLoading,
  hasBasePicker,
  activeBase,
  trigger,
}) => {
  const [open, setOpen] = useState(false);

  // When a base picker is wired up, strip branch names from the
  // base-dependent labels — the branch belongs in the picker.
  const displayLabel = (opt: DiffOption) => {
    if (!hasBasePicker) return opt.label;
    if (opt.id === 'merge-base') return "已提交的变更（PR 视图）";
    // getGitContext bakes the since-base label from the DETECTED default at
    // session start; render it from the live active base instead so the
    // dropdown agrees with the adjacent base picker after a base switch or a
    // --base launch.
    if (opt.id === 'since-base' && activeBase) return `自 ${displayRef(activeBase)} 以来的所有变更`;
    return opt.label;
  };

  const active = options.find((o) => o.id === activeDiffType);
  const activeLabel = active ? displayLabel(active) : "选择差异";

  return (
    <Menu.Root open={open} onOpenChange={setOpen}>
      {trigger ? (
        <Menu.Trigger
          render={
            <button type="button" disabled={isLoading} aria-label={trigger.ariaLabel} className={trigger.className} />
          }
        >
          {trigger.content}
        </Menu.Trigger>
      ) : (
        <Menu.Trigger
          render={
            <button
              type="button"
              disabled={isLoading}
              className="w-full flex items-center gap-1.5 px-2.5 py-1.5 bg-muted rounded text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary/50 disabled:opacity-50 disabled:cursor-wait"
            />
          }
        >
            <span className="truncate flex-1 text-left">{activeLabel}</span>
            {isLoading ? (
              <svg className="w-3.5 h-3.5 text-muted-foreground animate-spin flex-shrink-0" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
              </svg>
            ) : (
              <svg className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
              </svg>
            )}
        </Menu.Trigger>
      )}
      <Menu.Portal>
        <Menu.Positioner side="bottom" align="start" sideOffset={4} className="z-50">
          <Menu.Popup className="min-w-[var(--anchor-width)] bg-popover text-popover-foreground border border-border rounded shadow-lg overflow-hidden py-1 origin-[var(--transform-origin)] transition-opacity ease-out data-starting-style:opacity-0 data-ending-style:opacity-0">
          {options.map((opt) => {
            const hint = OPTION_HINTS[opt.id];
            const isActive = opt.id === activeDiffType;
            return (
              <Menu.Item
                key={opt.id}
                onClick={() => onSelect(opt.id)}
                className={`flex items-center gap-2 mx-1 px-2 py-1.5 text-xs rounded cursor-pointer outline-none data-[highlighted]:bg-foreground/8 ${
                  isActive ? 'text-foreground font-medium' : 'text-foreground/80'
                }`}
              >
                <span className="w-3 flex-shrink-0">
                  {isActive && (
                    <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                    </svg>
                  )}
                </span>
                <span className="truncate flex-1">{displayLabel(opt)}</span>
                {hint && (
                  <Tooltip content={hint} side="right" wide>
                    <span
                      className="flex-shrink-0 text-muted-foreground hover:text-foreground"
                      onPointerDown={(e) => e.stopPropagation()}
                      onPointerUp={(e) => e.stopPropagation()}
                      onClick={(e) => e.stopPropagation()}
                    >
                      {/* Heroicons information-circle (outline) */}
                      <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M11.25 11.25l.041-.02a.75.75 0 011.063.852l-.708 2.836a.75.75 0 001.063.853l.041-.021M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-9-3.75h.008v.008H12V8.25z" />
                      </svg>
                    </span>
                  </Tooltip>
                )}
              </Menu.Item>
            );
          })}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
};
