import React from 'react';
import { GUIDE_ENGINE_LABEL, GUIDE_EXTRA_INSTRUCTIONS_MAX_CHARS } from '@plannotator/core/guide';
import { cn } from '../../lib/utils';
import { OptionPicker } from '../OptionPicker';
import { ModelSourceHint } from '../ModelSourceHint';
import { inSkillOrder, skillPlaceLabel } from './skillPlace';
import { AntigravityIcon, ClaudeIcon, CodexIcon, CopilotIcon, CursorIcon, OpenCodeIcon, PiIcon } from '../icons/AgentIcons';
import { OH_MY_PI_MARK_DATA_URI } from '../icons/ohMyPiMark';
import type { ReviewEngine } from '../../hooks/useAgentSettings';
import type { LaunchConfig, LaunchSide } from '../../hooks/useLaunchConfig';

const ENGINE_ICON: Record<ReviewEngine, React.FC<{ className?: string }>> = {
  claude: ClaudeIcon,
  codex: CodexIcon,
  cursor: CursorIcon,
  opencode: OpenCodeIcon,
  pi: PiIcon,
  // 使用与宿主一致的彩色标识，便于与相邻的 Pi 区分。
  omp: ({ className }) => <img className={className} src={OH_MY_PI_MARK_DATA_URI} alt="" draggable={false} />,
  copilot: CopilotIcon,
  antigravity: AntigravityIcon,
};

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[72px_minmax(0,1fr)] items-start gap-2">
      <span className="pt-1.5 text-[12px] text-muted-foreground">{label}</span>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

function Segments({ options, value, onChange, label }: { options: Array<{ value: string; label: string }>; value: string; onChange: (v: string) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-1">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            'h-7 rounded-md border px-2 text-[12px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
            value === o.value
              ? 'border-border bg-muted text-foreground'
              : 'border-transparent text-muted-foreground hover:bg-muted/60 hover:text-foreground',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function LaunchDetails({
  side,
  config,
  instructions,
  onInstructions,
  onAddReview,
}: {
  side: LaunchSide;
  config: LaunchConfig;
  instructions?: string;
  onInstructions?: (value: string) => void;
  onAddReview?: () => void;
}) {
  const engineChoices = side.engines.map((e) => ({ value: e, label: GUIDE_ENGINE_LABEL[e] ?? e }));
  return (
    <div className="space-y-2 pb-3 pl-8 pr-1 pt-1" data-launch-details={side.kind}>
      {side.engines.length > 1 && (
        <Field label={"引擎"}>
          <div role="radiogroup" aria-label={"引擎"} className="flex flex-wrap gap-1">
            {engineChoices.map(({ value, label }) => {
              const Icon = ENGINE_ICON[value];
              const on = side.engine === value;
              return (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  aria-label={label}
                  title={label}
                  onClick={() => side.setEngine(value)}
                  className={cn(
                    'flex h-7 w-7 items-center justify-center rounded-md border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                    on ? 'border-border bg-muted' : 'border-transparent opacity-60 hover:bg-muted/60 hover:opacity-100',
                  )}
                >
                  <Icon className="h-4 w-4" />
                </button>
              );
            })}
          </div>
        </Field>
      )}
      <Field label={"模型"}>
        {side.models ? (
          <OptionPicker trigger="field" value={side.model} options={side.models} onChange={side.setModel} />
        ) : (
          <span className="block py-1.5 text-[12px] text-muted-foreground">正在加载模型…</span>
        )}
      </Field>
      {side.efforts.length > 0 && (
        <Field label={side.effortName}>
          <Segments options={side.efforts} value={side.effort} onChange={side.setEffort} label={side.effortName} />
        </Field>
      )}
      {side.fast && (
        <Field label={"速度"}>
          <Segments
            label={"速度"}
            options={[{ value: 'standard', label: "标准" }, { value: 'fast', label: "快速" }]}
            value={side.fast.value ? 'fast' : 'standard'}
            onChange={(v) => side.fast?.set(v === 'fast')}
          />
        </Field>
      )}
      {side.kind === 'review' && (
        <Field label={"重点"}>
          <OptionPicker
            trigger="field"
            value={config.profileId}
            options={[
              ...config.profiles.filter((p) => p.source === 'builtin'),
              ...inSkillOrder(
                config.profiles.flatMap((p) => (p.source === 'builtin' ? [] : [p])),
                (p) => ({ repo: p.source === 'repo', name: p.label, from: p.from }),
              ),
            ].map((p) => ({ value: p.id, label: p.label, ...(p.source !== 'builtin' && { tag: skillPlaceLabel(p.from) }) }))}
            onChange={config.setProfileId}
            {...(onAddReview ? { footerAction: { label: "添加审阅技能", onClick: onAddReview } } : {})}
          />
        </Field>
      )}
      {side.kind === 'guide' && onInstructions && (
        <Field label={"笔记"}>
          <textarea
            value={instructions ?? ''}
            onChange={(e) => onInstructions(e.target.value)}
            maxLength={GUIDE_EXTRA_INSTRUCTIONS_MAX_CHARS}
            rows={2}
            spellCheck={false}
            aria-label={"适用于所有导读的常驻指令"}
            placeholder={"适用于所有导读的常驻指令"}
            className="block w-full resize-y rounded-md border border-border/60 bg-background px-2 py-1.5 text-[12px] leading-5 text-foreground outline-none placeholder:text-muted-foreground focus:border-border"
          />
        </Field>
      )}
      {(side.notice || side.catalogEngine || side.experimental) && (
        <div className="space-y-0.5 pl-[80px] text-[12px] leading-5 text-muted-foreground">
          {side.notice && <p data-model-fallback-notice="">{side.notice}</p>}
          {side.catalogEngine && <ModelSourceHint tool={side.catalogEngine} info={config.catalogs[side.catalogEngine]} />}
          {side.experimental && side.kind === 'review' && <p>此引擎的审阅结果遵循提示词，而非固定的数据结构。</p>}
        </div>
      )}
    </div>
  );
}
