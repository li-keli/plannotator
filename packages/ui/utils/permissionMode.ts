/**
 * Permission Mode Settings Utility (Claude Code only)
 *
 * Manages the preferred permission mode to restore after plan approval.
 * Claude Code 2.1.7+ supports updatedPermissions in hook responses.
 *
 * Available modes:
 * - acceptEdits: Auto-approve file edits only
 * - auto: Autonomous execution gated by a model-based safety classifier (Claude Code 2026-03+, Sonnet 4.6+)
 * - bypassPermissions: Auto-approve all tool calls
 * - default: Manually approve each tool call
 */

import { parsePermissionMode, type PermissionMode } from '@plannotator/core/config-types';
import { configStore } from '../config/configStore';
import { storage } from './storage';

export type { PermissionMode };

const STORAGE_KEY_MODE = 'plannotator-permission-mode';
const STORAGE_KEY_CONFIGURED = 'plannotator-permission-mode-configured';

export interface PermissionModeSettings {
  mode: PermissionMode;
  configured: boolean; // Whether user has explicitly set this
}

export const PERMISSION_MODE_OPTIONS: { value: PermissionMode; label: string; description: string }[] = [
  {
    value: 'acceptEdits',
    label: "自动接受编辑",
    description: "自动批准文件编辑，使用其他工具前需询问",
  },
  {
    value: 'auto',
    label: "自动模式",
    description: "借助安全分类器自主执行（需要 Claude Code 2026-03+ 和 Sonnet 4.6+）",
  },
  {
    value: 'bypassPermissions',
    label: "跳过权限检查",
    description: "自动批准所有工具调用（等同于 --dangerously-skip-permissions）",
  },
  {
    value: 'default',
    label: "手动批准",
    description: "手动批准每次工具调用",
  },
];

const DEFAULT_MODE: PermissionMode = 'acceptEdits';

/**
 * The mode in use and whether it was chosen. Where it comes from, in order (#1052):
 *  1. this browser's own choice (its cookies): a choice made here is never replaced by one made elsewhere;
 *  2. the mode last chosen on this computer (config.json `permissionMode`, read with the page's first answer), so a
 *     browser that keeps no cookies (a temporary profile, a new browser) uses it and is not asked again;
 *  3. nothing chosen: the default, and the first-run setup asks.
 * A read writes nothing: a browser that uses the computer's mode keeps no copy, so a later choice in any browser
 * reaches it at its next load.
 */
export function getPermissionModeSettings(): PermissionModeSettings {
  const mode = storage.getItem(STORAGE_KEY_MODE) as PermissionMode | null;
  if (storage.getItem(STORAGE_KEY_CONFIGURED) === 'true') return { mode: mode || DEFAULT_MODE, configured: true };
  // `peek` resolves nothing: before the server has answered there is no computer's mode yet.
  const saved = parsePermissionMode(configStore.peek('savedPermissionMode'));
  if (saved) return { mode: saved, configured: true };
  return { mode: mode || DEFAULT_MODE, configured: false };
}

/**
 * A person chose a mode (the first-run setup or Settings): this browser's cookies, and the computer's mode for every
 * browser that has not chosen one of its own.
 */
export function savePermissionModeSettings(mode: PermissionMode): void {
  storage.setItem(STORAGE_KEY_MODE, mode);
  storage.setItem(STORAGE_KEY_CONFIGURED, 'true');
  configStore.set('savedPermissionMode', mode);
}

/**
 * Check if the user needs to configure their permission mode preference: neither this browser nor this computer has
 * a mode chosen.
 */
export function needsPermissionModeSetup(): boolean {
  return !getPermissionModeSettings().configured;
}
