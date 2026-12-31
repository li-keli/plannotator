import React, { useSyncExternalStore } from 'react';
import { Menu } from '@base-ui/react/menu';
import { Check, History } from 'lucide-react';
import { storage } from '@plannotator/ui/utils/storage';

/** 普通审查和引导审查共用的历史标注偏好；实际可用宽度由各个视图判断。 */
interface BlameSettings {
  /** 默认关闭；精简只显示作者（72 px），标准显示日期和作者（136 px）。 */
  mode: 'off' | 'compact' | 'standard';
  /** 默认仅标注有变更的旧行；all 还包括未变更的历史行。 */
  scope: 'changes' | 'all';
}

const MODE_KEY = 'plannotator-review-blame-mode';
const SCOPE_KEY = 'plannotator-review-blame-scope';
const listeners = new Set<() => void>();
let current: BlameSettings | undefined;
// 右键首次打开使用标准模式，以后恢复上一次打开时的宽度。
let lastMode: Exclude<BlameSettings['mode'], 'off'> = 'standard';

/** 首次读取浏览器偏好，此后返回所有窗格共享的稳定快照。 */
function snapshot(): BlameSettings {
  if (!current) {
    const mode = storage.getItem(MODE_KEY);
    // 关闭时用 off-compact 区分上一次的精简模式，刷新后右键也能恢复原宽度。
    lastMode = mode === 'compact' || mode === 'off-compact' ? 'compact' : 'standard';
    current = {
      mode: mode === 'compact' || mode === 'standard' ? mode : 'off',
      scope: storage.getItem(SCOPE_KEY) === 'all' ? 'all' : 'changes',
    };
  }
  return current;
}

/** 仅持久化有变化的选项，并同步刷新工具栏和所有已挂载的差异视图。 */
function update({ mode, scope }: BlameSettings): void {
  const previous = snapshot();
  if (mode === previous.mode && scope === previous.scope) return;
  if (mode !== previous.mode) {
    if (mode !== 'off') lastMode = mode;
    storage.setItem(MODE_KEY, mode === 'off' && lastMode === 'compact' ? 'off-compact' : mode);
  }
  if (scope !== previous.scope) storage.setItem(SCOPE_KEY, scope);
  current = { mode, scope };
  for (const listener of listeners) listener();
}

/** 右键行号或历史栏切换标注，保留代码和行内操作按钮的原生菜单。 */
function toggleAtLineNumber(event: MouseEvent): void {
  // Pierre 的行号在 Shadow DOM 内；只沿实际命中路径向外寻找已启用的审查宿主。
  const path = event.composedPath();
  const target = path[0];
  // 展开后原行号位置变成作者标签、合并行的空标签或未标注行的栏内留白。
  if (!(target instanceof Element) || !target.matches('[data-column-number], [data-line-number-content], [data-blame-label], [data-blame-column]')) return;
  if (!path.some(node => node instanceof Element && node.hasAttribute('data-blame-enabled'))) return;
  event.preventDefault();
  const { mode, scope } = snapshot();
  update({ mode: mode === 'off' ? lastMode : 'off', scope });
}

/** 注册视图更新回调；所有订阅者合用一个右键监听，最后一个退出时解除监听。 */
function subscribe(listener: () => void): () => void {
  if (!listeners.size) document.addEventListener('contextmenu', toggleAtLineNumber);
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (!listeners.size) document.removeEventListener('contextmenu', toggleAtLineNumber);
  };
}

/** 返回审查历史标注的模式和范围，工具栏或右键修改后自动更新。 */
export function useBlameSettings(): BlameSettings {
  return useSyncExternalStore(subscribe, snapshot, snapshot);
}

const MODES = [['off', '关闭', ''], ['compact', '精简', '作者 · 72 px'], ['standard', '标准', '日期和作者 · 136 px']] as const;
const SCOPES = [['changes', '仅变更行'], ['all', '全部历史行']] as const;
const ITEM = 'flex min-h-7 cursor-default select-none items-center gap-2 rounded-md px-2 text-xs outline-none data-[highlighted]:bg-foreground/8';

/** 在审查工具栏和导读文件摘要旁切换历史标注，各入口共享模式和范围。 */
export const BlameControls: React.FC<{
  /** 由所在工具栏提供与相邻按钮一致的尺寸和交互样式。 */
  className: string;
  /** 导读卡片显示文字入口；新增文件可以切换全局偏好，但自身没有旧行。 */
  guideFile?: 'added' | 'existing';
}> = ({ className, guideFile }) => {
  const { mode, scope } = useBlameSettings();
  return (
    <Menu.Root modal={false}>
      <Menu.Trigger
        data-blame-controls={mode}
        aria-label="历史标注"
        title="历史标注（右键行号或历史栏可快速开关）"
        className={`${className} data-popup-open:bg-muted ${mode !== 'off' ? 'bg-primary/10' : ''}`}
      >
        <History className={`h-3.5 w-3.5 ${mode !== 'off' ? 'text-primary' : ''}`} aria-hidden="true" />
        {guideFile && '历史标注'}
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner align="end" sideOffset={4} className="z-50 outline-none">
          <Menu.Popup className="w-56 rounded-lg border border-border bg-popover p-1 text-popover-foreground shadow-lg outline-none">
            <Menu.RadioGroup value={mode} onValueChange={value => update({ mode: value, scope })}>
              <Menu.GroupLabel className="px-2 py-1 text-xs text-muted-foreground">历史标注</Menu.GroupLabel>
              {MODES.map(([value, label, detail]) => (
                <Menu.RadioItem key={value} value={value} className={ITEM} closeOnClick={false}>
                  <span className="w-3.5"><Menu.RadioItemIndicator><Check className="h-3.5 w-3.5 text-primary" /></Menu.RadioItemIndicator></span>
                  {label}<span className="ml-auto text-muted-foreground">{detail}</span>
                </Menu.RadioItem>
              ))}
            </Menu.RadioGroup>
            <Menu.Separator className="my-1 h-px bg-border" />
            <Menu.RadioGroup value={scope} onValueChange={value => update({ mode, scope: value })}>
              <Menu.GroupLabel className="px-2 py-1 text-xs text-muted-foreground">标注范围</Menu.GroupLabel>
              {SCOPES.map(([value, label]) => (
                <Menu.RadioItem key={value} value={value} className={ITEM} closeOnClick={false}>
                  <span className="w-3.5"><Menu.RadioItemIndicator><Check className="h-3.5 w-3.5 text-primary" /></Menu.RadioItemIndicator></span>
                  {label}
                </Menu.RadioItem>
              ))}
            </Menu.RadioGroup>
            <p className="px-2 py-1 text-xs text-muted-foreground">
              {guideFile === 'added' ? '新增文件没有旧行。设置对其他文件同样生效。' : '右键行号或历史栏可快速开关'}
            </p>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
};
