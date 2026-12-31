import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { FileDiff, GetLineIndexUtility } from '@pierre/diffs';
import type { ReviewBlameRange } from '@plannotator/shared/review-blame';
import { readBlame } from '../utils/reviewBlame';
import { useBlameSettings } from './BlameControls';
import { CopyButton } from './CopyButton';

/** 复用 Pierre 的行号格；只给旧侧预留空间，不改变代码行高、行号文本和选择范围。 */
const styles = `
[data-blame-column] { padding-left: var(--blame-width); }
[data-blame-label] {
  position: absolute; left: calc(-1 * var(--blame-width)); top: 0; bottom: 0;
  width: var(--blame-width); box-sizing: border-box; padding: 0 5px;
  border-left: 2px solid var(--blame-mark); color: var(--diffs-fg-number);
  background: color-mix(in srgb, var(--blame-mark) 8%, var(--diffs-bg));
  font-size: 11px; line-height: inherit; text-align: left; white-space: nowrap;
  overflow: hidden; text-overflow: ellipsis; cursor: help; user-select: none;
}
[data-blame-label]::after { content: attr(data-blame-label); }
[data-blame-label]:hover, [data-blame-mine] { color: var(--blame-mark); }
[data-blame-mine] { font-weight: 600; }
`;

/** 一次挂载的文件。虚拟列表会把同一个宿主节点交给另一个文件。 */
interface MountedFile {
  /** 当前差异的文件名，重命名前的路径由服务端解析。 */
  path: string;
  /** 合并视图下用原始索引区分语义着色后同名的增删行。 */
  index: GetLineIndexUtility;
  /** 重绘时同步新进入虚拟窗口的行。 */
  refresh?: () => void;
  /** 回收节点时同时解除可见性监听并移除旧标记。 */
  dispose?: () => void;
}

/** 悬停详情绑定到实际行，滚动移走或切换文件时关闭。 */
interface Detail {
  /** 详情的定位锚点。 */
  anchor: HTMLElement;
  /** 当前旧行最后一次修改的提交。 */
  commit: ReviewBlameRange;
  /** 鼠标实际停留的旧行；同一提交的连续行共用元数据但跳转位置不同。 */
  line: number;
}

/** 将提交时间按本地日历格式化为固定八位日期。 */
function shortDate(time: number) {
  const date = new Date(time);
  return [date.getFullYear() % 100, date.getMonth() + 1, date.getDate()].map(n => String(n).padStart(2, '0')).join('-');
}

/**
 * 为普通对比和引导章节挂载历史栏，返回 Pierre 渲染回调和脱离滚动容器的详情卡。
 *
 * 只在有审查快照且开启标注时观察旧行。渲染回调保持稳定，切换偏好只重画行号栏。
 */
export function useBlameGutter(snapshot: string | undefined, base: string | undefined) {
  const { mode, scope } = useBlameSettings();
  const mounted = useRef(new Map<HTMLElement, MountedFile>());
  const attach = useRef<(node: HTMLElement, file: MountedFile) => void>(undefined);
  const [detail, setDetail] = useState<Detail | null>(null);
  const timer = useRef<number | undefined>(undefined);

  const card = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const files = mounted.current;
    setDetail(null);
    if (!snapshot || mode === 'off') return;
    /** 为单个文件跟踪可见旧行；折叠和异步替换后不复用已失效的行节点。 */
    attach.current = (node, file) => {
      const root = node.shadowRoot;
      if (!root) return;
      const style = document.createElement('style');
      style.textContent = styles;
      root.append(style);
      let rows = new Map<HTMLElement, number>();
      const visible = new Set<HTMLElement>();
      let generation = 0;
      let column: HTMLElement | null = null;
      let compact = mode === 'compact';
      /** 只查询可见行所在的小段，避免慢速滚动时每进入一行就启动一次 Git。 */
      const paint = async () => {
        const version = ++generation;
        if (!visible.size) return;
        const active: HTMLElement[] = [];
        const lines: number[] = [];
        // 每段最多预读约一屏。仅在旧行连续时合并，不跨过折叠区。
        let block = -1;
        let previousLine = 0;
        let from = 0;
        let include = false;
        for (const [row, line] of rows) {
          const next = Math.floor((line - 1) / 32);
          if (next !== block || line !== previousLine + 1) {
            block = next;
            from = line;
            include = false;
          }
          if (visible.has(row)) {
            active.push(row);
            if (!include) for (let n = from; n < line; n++) lines.push(n);
            include = true;
          }
          if (include) lines.push(line);
          previousLine = line;
        }
        const history = await readBlame(snapshot, base, file.path, lines);
        if (version !== generation) return;
        // 文件头吸顶时，其下第一条可读的旧行也要展示作者。
        const top = root.querySelector('[data-diffs-header]')?.getBoundingClientRect().bottom ?? 0;
        let previous: ReviewBlameRange | undefined;
        let last = 0;
        let covered = true;
        for (const row of active) {
          const line = rows.get(row)!;
          const commit = history.get(line);
          if (!commit) continue;
          const first = covered && row.getBoundingClientRect().bottom > top;
          if (first) covered = false;
          let label = row.querySelector<HTMLElement>('[data-blame-label]');
          if (!label) {
            label = document.createElement('span');
            row.append(label);
            label.onpointerenter = () => {
              window.clearTimeout(timer.current);
              timer.current = window.setTimeout(() => setDetail({ anchor: label!, commit, line }), 200);
            };
            // 离开只取消尚未打开的卡片；已打开时由下方的指针区域判断是否关闭。
            label.onpointerleave = () => window.clearTimeout(timer.current);
            // 历史栏不属于行号拖选区域。
            label.onpointerdown = event => event.stopPropagation();
          }
          const repeat = !first && previous?.sha === commit.sha && last + 1 === line;
          label.dataset.blameLabel = repeat ? '' : compact ? commit.author : `${shortDate(commit.time)} ${commit.author}`;
          label.toggleAttribute('data-blame-mine', commit.mine);
          label.style.setProperty('--blame-mark', commit.mine ? 'var(--primary)' : `hsl(${parseInt(commit.sha.slice(0, 4), 16) % 360} 45% 54%)`);
          previous = commit;
          last = line;
        }
      };
      const observer = new IntersectionObserver(entries => {
        for (const entry of entries) {
          const row = entry.target as HTMLElement;
          if (entry.isIntersecting && entry.intersectionRatio >= 0.5) visible.add(row);
          else visible.delete(row);
        }
        void paint();
      }, { threshold: 0.5 });
      const resize = new ResizeObserver(([entry]) => {
        const narrow = mode === 'compact' || entry.contentRect.width < 800;
        node.style.setProperty('--blame-width', narrow ? '72px' : '136px');
        if (compact !== narrow) {
          compact = narrow;
          void paint();
        }
      });
      resize.observe(node);
      file.refresh = () => {
        const code = root.querySelector<HTMLElement>('code[data-deletions], code[data-unified]');
        column = code?.querySelector<HTMLElement>('[data-gutter]') ?? null;
        column?.setAttribute('data-blame-column', '');
        const unified = code?.hasAttribute('data-unified');
        // 合并视图的上下文行号是新行号，真正的旧行号仅在代码格的 data-alt-line 中。
        const oldNumbers = new Map<string, number>();
        if (code && unified) for (const cell of code.querySelectorAll<HTMLElement>('[data-alt-line]')) {
          oldNumbers.set(cell.dataset.lineIndex!, Number(cell.dataset.altLine));
        }
        // 向上滚动时新节点插在前面，必须按当前 DOM 顺序而不是挂载顺序合并提交。
        const nextRows = new Map<HTMLElement, number>();
        for (const row of column?.querySelectorAll<HTMLElement>('[data-column-number]') ?? []) {
          const type = row.dataset.lineType!;
          const index = row.dataset.lineIndex!;
          const number = Number(row.dataset.columnNumber);
          const old = unified ? oldNumbers.get(index) : undefined;
          const changed = type.startsWith('change-');
          if (scope === 'changes' && !changed) continue;
          if (unified && old == null && type !== 'change-deletion' &&
              (type === 'change-addition' || file.index(number, 'deletions')?.[0] !== parseInt(index, 10))) continue;
          nextRows.set(row, old ?? number);
        }
        for (const [row, line] of rows) {
          if (nextRows.get(row) === line) continue;
          observer.unobserve(row);
          visible.delete(row);
          row.querySelector('[data-blame-label]')?.remove();
        }
        for (const [row, line] of nextRows) {
          if (rows.get(row) !== line) observer.observe(row);
        }
        rows = nextRows;
      };
      file.dispose = () => {
        generation++;
        observer.disconnect();
        resize.disconnect();
        style.remove();
        column?.removeAttribute('data-blame-column');
        node.style.removeProperty('--blame-width');
        for (const label of root.querySelectorAll('[data-blame-label]')) label.remove();
      };
      file.refresh();
    };
    for (const [node, file] of files) attach.current(node, file);
    return () => {
      window.clearTimeout(timer.current);
      attach.current = undefined;
      for (const file of files.values()) {
        file.dispose?.();
        delete file.dispose;
        delete file.refresh;
      }
    };
  }, [snapshot, base, mode, scope]);

  /** 节点被回收或换文件时先释放前一文件，避免迟到的查询标到新文件上。 */
  const render = useCallback((node: HTMLElement, instance: unknown, path: string | undefined) => {
    const files = mounted.current;
    const previous = files.get(node);
    if (previous && previous.path === path) {
      previous.refresh?.();
      return;
    }
    if (previous) {
      previous.dispose?.();
      files.delete(node);
    }
    if (path) {
      // 两个入口都只转交 Pierre 的 FileDiff 或其虚拟列表子类。
      const diff = instance as FileDiff;
      const file = { path, index: diff.getLineIndex };
      files.set(node, file);
      attach.current?.(node, file);
    }
  }, []);

  useLayoutEffect(() => {
    const popup = card.current;
    if (!detail || !popup) return;
    const anchor = detail.anchor.getBoundingClientRect();
    let closing: number | undefined;
    /** 行号比卡片窄，斜向链接移动时可能先穿过代码区；在两者之间不计时关闭。 */
    const track = (event: PointerEvent) => {
      const box = popup.getBoundingClientRect();
      const inside = event.clientX >= Math.min(anchor.left, box.left) && event.clientX <= Math.max(anchor.right, box.right)
        && event.clientY >= Math.min(anchor.top, box.top) && event.clientY <= Math.max(anchor.bottom, box.bottom);
      if (inside) {
        window.clearTimeout(closing);
        closing = undefined;
      } else if (closing === undefined) {
        closing = window.setTimeout(() => setDetail(null), 180);
      }
    };
    /** 仅在锚点滚离原位置时收起，忽略其他窗格和卡片内部的滚动。 */
    const checkPosition = () => {
      const current = detail.anchor.getBoundingClientRect();
      if (current.top !== anchor.top || current.left !== anchor.left) setDetail(null);
    };
    document.addEventListener('pointermove', track, true);
    document.addEventListener('scroll', checkPosition, true);
    return () => {
      window.clearTimeout(closing);
      document.removeEventListener('pointermove', track, true);
      document.removeEventListener('scroll', checkPosition, true);
    };
  }, [detail]);
  const rect = detail?.anchor.getBoundingClientRect();
  const commit = detail?.commit;
  const years = commit ? Math.floor((Date.now() - commit.time) / (365.25 * 86400000)) : 0;
  const popup = rect && commit && detail.anchor.isConnected ? createPortal(
    <div ref={card} className="fixed z-[100] w-80 max-w-[95vw] rounded-lg border border-border bg-popover p-3 text-xs text-popover-foreground shadow-lg break-words"
      style={{ left: Math.max(4, Math.min(rect.left, window.innerWidth - 328)), ...(rect.bottom + 170 < window.innerHeight ? { top: rect.bottom } : { bottom: window.innerHeight - rect.top }) }}>
      <strong>{commit.author}{commit.mine && '（我）'}</strong>
      <div className="mt-1 text-muted-foreground">{new Date(commit.time).toLocaleString('zh-CN')}{years > 0 && ` · 约 ${years} 年前`}</div>
      <p className="my-2 line-clamp-3">{commit.summary}</p>
      <div className="flex items-center justify-between">
        <CopyButton variant="inline" text={commit.sha} label={commit.sha.slice(0, 8)} />
        {commit.fileUrl && <a href={`${commit.fileUrl}#L${(commit.sourceStart ?? commit.start) + detail.line - commit.start}`}
          target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
          在 {commit.fileUrl.includes('/-/blob/') ? 'GitLab' : 'GitHub'} 查看
        </a>}
      </div>
    </div>, document.body,
  ) : null;
  return { render, popup };
}
