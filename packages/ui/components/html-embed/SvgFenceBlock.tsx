/**
 * 将 SVG 围栏作为独立图片展示，不把用户提供的标记插入页面 DOM。
 */

import { Code } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { Block } from '../../types';
import { CodeBlock } from '../blocks/CodeBlock';
import { useTheme } from '../ThemeProvider';
import { sourceLineAttrs } from '../../utils/sourceLineAttrs';

/** Larger than this, the drawing stays code. */
const SVG_MAX_CHARS = 512 * 1024;

/** 展示带 OMP 主题色的 SVG 预览，允许在原始代码和图片之间切换。
 *
 * 仅修改传给图片的副本。超限、无 SVG 根节点或图片解码失败时显示原文。
 */
export function SvgFenceBlock({ block }: { block: Block }) {
  const [showCode, setShowCode] = useState(false);
  const [failedSource, setFailedSource] = useState<string | null>(null);
  const broken = failedSource === block.content;
  const { colorTheme, resolvedMode } = useTheme();
  const src = useMemo(() => {
    if (block.content.length > SVG_MAX_CHARS || !/<svg[\s>]/i.test(block.content)) return null;
    // 独立图片没有 HTML 解析器自动添加的命名空间，普通 Markdown 图常省略它。
    let image = block.content.replace(/<svg(?=[\s>])(?![^>]*\sxmlns\s*=)/, '<svg xmlns="http://www.w3.org/2000/svg"');
    if (/var\(\s*--|currentColor/i.test(image)) {
      // img 不继承宿主页样式。在独立图内提供变量，保留 SVG 自己指定的颜色和后备值。
      const theme = getComputedStyle(document.documentElement);
      const color = (name: string) => theme.getPropertyValue(`--${name}`).trim();
      const light = resolvedMode === 'light';
      const palette = [
        color('primary'), color('secondary'), color('accent-text'), color('success'),
        light ? '#a12c83' : '#f295ce', light ? '#006d91' : '#65cdf6',
      ];
      const styles = `:where(svg){color:${color('foreground')};--fg:${color('foreground')};--muted:${color('muted-foreground')};--surface:${color('card')};--border:${color('border')};--accent:${color('accent-text')};--success:${color('success')};--warning:${color('warning')};--error:${color('destructive')};${palette.map((v, i) => `--c${i + 1}:${v}`).join(';')}}`;
      image = image.replace(/<\/svg\s*>(?=\s*$)/, () => `<style>${styles}</style></svg>`);
    }
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(image)}`;
  }, [block.content, colorTheme, resolvedMode]);
  if (!src) return <CodeBlock block={block} isHovered={false} />;
  return (
    <figure data-block-id={block.id} data-svg-fence="" className="relative my-4" {...(showCode || broken ? undefined : sourceLineAttrs(block))}>
      {showCode || broken ? (
        <CodeBlock block={block} isHovered={false} />
      ) : (
        <img src={src} alt="SVG 图示" className="block h-auto max-w-full" onError={() => setFailedSource(block.content)} />
      )}
      <figcaption className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
        <Code aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
        <span>SVG</span>
        <span className="flex-1" />
        {!broken && (
          <button
            type="button"
            data-svg-fence-code=""
            aria-pressed={showCode}
            className={`rounded px-1.5 py-0.5 hover:bg-muted hover:text-foreground ${showCode ? 'bg-muted text-foreground' : ''}`}
            onClick={() => setShowCode((value) => !value)}
          >
            {showCode ? '预览' : '源码'}
          </button>
        )}
      </figcaption>
    </figure>
  );
}
