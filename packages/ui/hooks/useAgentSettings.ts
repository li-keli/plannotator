import { useCallback, useEffect, useRef, useState } from 'react';
import { resolveEffortChoice, resolveModelChoice } from '@plannotator/core/model-catalog';
import { getItem, setItem } from '../utils/storage';
import type { ModelCatalog, ModelCatalogs } from './useModelCatalogs';
import type { AgentCapability } from '../types';

const COOKIE_KEY = 'plannotator.agents';

// Multiple live instances of this hook can be mounted at once (e.g. the
// Settings AgentsTab and the Guided Review empty-state launch panel are both
// mounted simultaneously). Each instance held fully independent state and
// wrote the WHOLE cookie blob on every change, so the last writer clobbered
// any change the other instance made in the meantime (e.g. picking a guide
// model in one tab silently reverted a review-engine pick made in the other).
// `settingsListeners` lets every write broadcast its resulting state to every
// OTHER mounted instance so they stay in sync without a shared store. Listeners
// must ONLY call setState — never re-write the cookie — or a broadcast loop
// would clobber writes exactly like before.
const settingsListeners = new Set<(s: AgentSettingsState) => void>();

// Claude defaults are the CLI's latest-resolving aliases, so they never go
// stale. Codex defaults are '' — "the model Codex's own list marks default",
// resolved against the discovered catalog (see useModelCatalogs).
export const DEFAULT_CLAUDE_MODEL = 'opus';
export const DEFAULT_CLAUDE_EFFORT = 'high';
export const DEFAULT_CODEX_MODEL = '';
export const DEFAULT_CODEX_REASONING = 'high';
export const DEFAULT_CODEX_FAST = false;
export const DEFAULT_GUIDE_CLAUDE_MODEL = 'sonnet';
// Guide defaults run LOWER effort than review on purpose: a guide is an
// orientation doc the reviewer is actively waiting on, and newer models at
// low effort chapter a diff well. Guide-scoped only.
export const DEFAULT_GUIDE_CLAUDE_EFFORT = 'low';
export const DEFAULT_GUIDE_CODEX_MODEL = '';
/**
 * The Codex model a guide uses for a user who has not picked one (saved ''),
 * when the resolved catalog offers it; otherwise Codex's own marked default.
 * A resolution preference only, never written to the cookie, so a saved pick
 * always wins. Guide-scoped: review keeps Codex's default.
 */
export const PREFERRED_GUIDE_CODEX_MODEL = 'gpt-6-luna';
export const DEFAULT_GUIDE_CODEX_REASONING = 'low';
// No DEFAULT_GUIDE_CODEX_FAST: fast mode is deliberately not offered for
// guide (product decision — see AgentsTab's guide codex config block), so
// there is no getter/setter to default. patchCodex below still needs SOME
// `fast` default to satisfy CodexSection's per-model shape when it seeds a
// new model entry; DEFAULT_CODEX_FAST (false, same value) covers that without
// implying a guide-specific fast toggle exists.
// `auto` is Cursor's own default model id (from `agent models`); lowercase so it
// matches the discovered catalog and the buildCursorCommand omit-`--model` check.
export const DEFAULT_CURSOR_MODEL = 'auto';

// OpenCode has no `auto` pseudo-model; empty string means "use OpenCode's
// configured default" and buildOpencodeCommand omits `--model` for it.
export const DEFAULT_OPENCODE_MODEL = '';

// Pi has no `auto` pseudo-model either; empty string means "use Pi's own
// default" and buildArgv omits `--model` for it — same convention as OpenCode.
export const DEFAULT_PI_MODEL = '';
// Pi's unified reasoning knob (`--thinking`); 'medium' matches Pi's own default.
export const DEFAULT_PI_THINKING = 'medium';

// Copilot has no `auto` pseudo-model in our picker; empty string means "let
// Copilot pick" and copilotBuildArgv omits `--model` for it — same convention
// as OpenCode/Pi.
export const DEFAULT_COPILOT_MODEL = '';

// Antigravity: '' is "Antigravity's own default" for both its model and its
// effort; the ids otherwise come from its ACP session (acp-review.ts).
export const DEFAULT_ANTIGRAVITY_MODEL = '';
export const DEFAULT_ANTIGRAVITY_EFFORT = '';

// Guide-scoped marker-engine defaults — same isolation rationale as
// DEFAULT_GUIDE_CLAUDE_EFFORT above (a guide's Cursor/OpenCode/Pi model must
// not silently change the next Cursor/OpenCode/Pi code review, and vice
// versa). These literal values happen to match the shared defaults above —
// they are NOT derived/seeded from them, just each engine's own natural
// default picked independently for the guide surface.
export const DEFAULT_GUIDE_CURSOR_MODEL = 'auto';
export const DEFAULT_GUIDE_OPENCODE_MODEL = '';
export const DEFAULT_GUIDE_PI_MODEL = '';
export const DEFAULT_GUIDE_PI_THINKING = 'medium';
export const DEFAULT_GUIDE_COPILOT_MODEL = '';

interface ClaudeSection {
  model: string;
  perModel: Record<string, { effort: string }>;
}

interface CodexSection {
  model: string;
  perModel: Record<string, { reasoning: string; fast: boolean }>;
}

// Cursor/OpenCode have no per-model sub-settings (no effort/reasoning), so a
// flat { model } section is enough — deliberately simpler than Claude/Codex.
interface CursorSection {
  model: string; // 'auto' or a discovered model id
}

interface OpencodeSection {
  model: string; // '' (default) or a discovered provider/model id
}

// Pi: flat model plus its single global reasoning knob (`--thinking`), which
// applies to whatever model is selected — unlike Claude/Codex there is no
// per-model effort map.
interface PiSection {
  model: string; // '' (default) or a discovered model id
  thinking: string; // off | minimal | low | medium | high | xhigh
}

// Copilot: flat model only, like Cursor/OpenCode (its --effort knob is
// deliberately not surfaced yet — the CLI default is sensible).
interface CopilotSection {
  model: string; // '' (default) or a model id from `copilot help config`
}

/** 普通审阅和导读分别保存 ACP 会话提供的选择，空串使用 AGY 默认值。 */
interface AntigravitySection {
  model: string;
  effort: string;
}

export type AgentMode = 'review' | 'guide';
export type AgentEngine = 'claude' | 'codex';
/** 两类审阅可选择的引擎；Oh My Pi 与 Pi 的偏好独立。 */
export type ReviewEngine = AgentEngine | 'cursor' | 'opencode' | 'pi' | 'omp' | 'copilot' | 'antigravity';

/** 只保存用户在当前审阅面板为 OMP 做出的选择，不固化宿主提供的模型。 */
interface OmpSection {
  /** 完整 provider/model；缺省跟随宿主，空串表示明确使用 CLI 默认。 */
  model?: string;
  /** 模型报告的思考档位；空串表示交给 OMP 决定。 */
  thinking: string;
}

interface AgentSettingsState {
  selectedMode?: AgentMode;
  /** 未选择时由当前宿主决定，避免首次渲染就写入 Claude。 */
  reviewEngine?: ReviewEngine;
  // Selected review profile is tracked per review engine so each agent can have
  // its own default (e.g. Claude runs one review, Cursor another) — mirrors how
  // `model` is per-engine. The current value is reviewProfileByEngine[reviewEngine].
  reviewProfileByEngine: Record<ReviewEngine, string>;
  // Guide runs on the wide union: marker engines (cursor/opencode) generate
  // guides via the marker-block JSON contract, same as marker review jobs.
  /** 导读独立记住明确选择，未选择时跟随宿主。 */
  guideEngine?: ReviewEngine;
  claude: ClaudeSection;
  codex: CodexSection;
  cursor: CursorSection;
  opencode: OpencodeSection;
  pi: PiSection;
  /** 代码审阅的 OMP 偏好。 */
  omp: OmpSection;
  copilot: CopilotSection;
  antigravity: AntigravitySection;
  guideClaude: ClaudeSection;
  guideCodex: CodexSection;
  // Guide-scoped marker-engine settings — kept separate from cursor/opencode/pi
  // above (same isolation as guideClaude/guideCodex vs claude/codex) so tuning
  // a guide's Cursor/OpenCode/Pi model doesn't silently change the next
  // Cursor/OpenCode/Pi code review.
  guideCursor: CursorSection;
  guideOpencode: OpencodeSection;
  guidePi: PiSection;
  /** 导读的 OMP 偏好。 */
  guideOmp: OmpSection;
  guideCopilot: CopilotSection;
  /** 导读专用的 AGY 模型和思考档位，不覆盖普通审阅。 */
  guideAntigravity: AntigravitySection;
}

const BUILTIN_DEFAULT_PROFILE = 'builtin:default';
const REVIEW_ENGINES: ReviewEngine[] = ['claude', 'codex', 'cursor', 'opencode', 'pi', 'omp', 'copilot', 'antigravity'];

const initialState: AgentSettingsState = {
  selectedMode: 'review',
  reviewProfileByEngine: {
    claude: BUILTIN_DEFAULT_PROFILE,
    codex: BUILTIN_DEFAULT_PROFILE,
    cursor: BUILTIN_DEFAULT_PROFILE,
    opencode: BUILTIN_DEFAULT_PROFILE,
    pi: BUILTIN_DEFAULT_PROFILE,
    omp: BUILTIN_DEFAULT_PROFILE,
    copilot: BUILTIN_DEFAULT_PROFILE,
    antigravity: BUILTIN_DEFAULT_PROFILE,
  },
  claude: { model: DEFAULT_CLAUDE_MODEL, perModel: {} },
  codex: { model: DEFAULT_CODEX_MODEL, perModel: {} },
  cursor: { model: DEFAULT_CURSOR_MODEL },
  opencode: { model: DEFAULT_OPENCODE_MODEL },
  pi: { model: DEFAULT_PI_MODEL, thinking: DEFAULT_PI_THINKING },
  omp: { thinking: '' },
  copilot: { model: DEFAULT_COPILOT_MODEL },
  antigravity: { model: DEFAULT_ANTIGRAVITY_MODEL, effort: DEFAULT_ANTIGRAVITY_EFFORT },
  guideClaude: { model: DEFAULT_GUIDE_CLAUDE_MODEL, perModel: {} },
  guideCodex: { model: DEFAULT_GUIDE_CODEX_MODEL, perModel: {} },
  guideCursor: { model: DEFAULT_GUIDE_CURSOR_MODEL },
  guideOpencode: { model: DEFAULT_GUIDE_OPENCODE_MODEL },
  guidePi: { model: DEFAULT_GUIDE_PI_MODEL, thinking: DEFAULT_GUIDE_PI_THINKING },
  guideOmp: { thinking: '' },
  guideCopilot: { model: DEFAULT_GUIDE_COPILOT_MODEL },
  guideAntigravity: { model: DEFAULT_ANTIGRAVITY_MODEL, effort: DEFAULT_ANTIGRAVITY_EFFORT },
};

// A saved Claude/Codex section. Stale model ids are NOT migrated here: they
// are resolved against the discovered catalog at read time (effectiveModel).
function parseModelSection<P>(
  section: { model?: unknown; perModel?: unknown } | undefined,
  fallback: string,
): { model: string; perModel: Record<string, P> } {
  return {
    model: typeof section?.model === 'string' ? section.model : fallback,
    perModel: (section?.perModel as Record<string, P> | undefined) ?? {},
  };
}

/** 读取单个面板的偏好，保留“未选模型”和“明确选默认”的区别。 */
function parseOmpSection(section?: OmpSection): OmpSection {
  return {
    model: typeof section?.model === 'string' ? section.model : undefined,
    thinking: typeof section?.thinking === 'string' ? section.thinking : '',
  };
}

function parseMode(value: unknown): AgentMode | undefined {
  if (value === 'review' || value === 'guide') return value;
  return undefined;
}

// Parse the per-engine review map, migrating the old flat global `reviewProfileId`:
// seed every engine with it so an existing pick isn't lost; engines diverge from there.
export function parseReviewProfileByEngine(parsed: {
  reviewProfileByEngine?: unknown;
  reviewProfileId?: unknown;
}): Record<ReviewEngine, string> {
  const byEngine = parsed.reviewProfileByEngine as Record<string, unknown> | undefined;
  const legacy = typeof parsed.reviewProfileId === 'string' ? parsed.reviewProfileId : BUILTIN_DEFAULT_PROFILE;
  const out = {} as Record<ReviewEngine, string>;
  for (const engine of REVIEW_ENGINES) {
    out[engine] = typeof byEngine?.[engine] === 'string' ? (byEngine[engine] as string) : legacy;
  }
  return out;
}

/** 从现有偏好恢复两个面板，旧版没有 OMP 字段时不继承 Pi 的设置。 */
function readCookie(): AgentSettingsState {
  const raw = getItem(COOKIE_KEY);
  if (!raw) return initialState;
  try {
    const parsed = JSON.parse(raw);
    return {
      selectedMode: parseMode(parsed.selectedMode) ?? initialState.selectedMode,
      // 未记住引擎时让宿主决定；旧版已保存的选择继续生效。
      reviewEngine: REVIEW_ENGINES.find((engine) => engine === parsed.reviewEngine),
      reviewProfileByEngine: parseReviewProfileByEngine(parsed),
      guideEngine: REVIEW_ENGINES.find((engine) => engine === parsed.guideEngine),
      claude: parseModelSection(parsed.claude, DEFAULT_CLAUDE_MODEL),
      codex: parseModelSection(parsed.codex, DEFAULT_CODEX_MODEL),
      cursor: {
        model: typeof parsed.cursor?.model === 'string' ? parsed.cursor.model : DEFAULT_CURSOR_MODEL,
      },
      opencode: {
        model: typeof parsed.opencode?.model === 'string' ? parsed.opencode.model : DEFAULT_OPENCODE_MODEL,
      },
      pi: {
        model: typeof parsed.pi?.model === 'string' ? parsed.pi.model : DEFAULT_PI_MODEL,
        thinking: typeof parsed.pi?.thinking === 'string' ? parsed.pi.thinking : DEFAULT_PI_THINKING,
      },
      copilot: {
        model: typeof parsed.copilot?.model === 'string' ? parsed.copilot.model : DEFAULT_COPILOT_MODEL,
      },
      antigravity: {
        model: typeof parsed.antigravity?.model === 'string' ? parsed.antigravity.model : DEFAULT_ANTIGRAVITY_MODEL,
        effort: typeof parsed.antigravity?.effort === 'string' ? parsed.antigravity.effort : DEFAULT_ANTIGRAVITY_EFFORT,
      },
      omp: parseOmpSection(parsed.omp),
      guideOmp: parseOmpSection(parsed.guideOmp),
      guideClaude: parseModelSection(parsed.guideClaude, DEFAULT_GUIDE_CLAUDE_MODEL),
      guideCodex: parseModelSection(parsed.guideCodex, DEFAULT_GUIDE_CODEX_MODEL),
      guideCursor: {
        model: typeof parsed.guideCursor?.model === 'string' ? parsed.guideCursor.model : DEFAULT_GUIDE_CURSOR_MODEL,
      },
      guideOpencode: {
        model: typeof parsed.guideOpencode?.model === 'string' ? parsed.guideOpencode.model : DEFAULT_GUIDE_OPENCODE_MODEL,
      },
      guidePi: {
        model: typeof parsed.guidePi?.model === 'string' ? parsed.guidePi.model : DEFAULT_GUIDE_PI_MODEL,
        thinking: typeof parsed.guidePi?.thinking === 'string' ? parsed.guidePi.thinking : DEFAULT_GUIDE_PI_THINKING,
      },
      guideCopilot: {
        model: typeof parsed.guideCopilot?.model === 'string' ? parsed.guideCopilot.model : DEFAULT_GUIDE_COPILOT_MODEL,
      },
      // 旧偏好没有导读专用项，使用 AGY 自身的默认设置。
      guideAntigravity: {
        model: typeof parsed.guideAntigravity?.model === 'string' ? parsed.guideAntigravity.model : DEFAULT_ANTIGRAVITY_MODEL,
        effort: typeof parsed.guideAntigravity?.effort === 'string' ? parsed.guideAntigravity.effort : DEFAULT_ANTIGRAVITY_EFFORT,
      },
    };
  } catch {
    return initialState;
  }
}

/**
 * The model a launch actually uses: the saved pick when the catalog offers it,
 * else the surface default, else the catalog's own default. Resolved at read
 * time (the saved cookie is never rewritten), and only once the catalog has
 * settled — before that the saved pick is used as-is.
 */
export function effectiveModel(catalog: ModelCatalog | undefined, saved: string, surfaceDefault: string): string {
  return catalog?.settled ? resolveModelChoice(saved, catalog.models, surfaceDefault) : saved;
}

/** The effort a launch uses: clamped to what the effective model accepts ('' = none). */
export function effectiveEffort(catalog: ModelCatalog | undefined, model: string, effort: string): string {
  return catalog?.settled ? resolveEffortChoice(effort, catalog.models, model) : effort;
}

/**
 * Fast mode only for a model that offers it, and never carried over to a
 * DIFFERENT model that replaced a stale saved pick (the fast choice was made
 * for the old model). A saved '' is "the tool's default", not a replacement.
 */
export function effectiveFast(catalog: ModelCatalog | undefined, savedModel: string, model: string, fast: boolean): boolean {
  if (!fast || !catalog?.settled) return fast;
  if (savedModel && savedModel !== model) return false;
  const entry = catalog.models.find((m) => m.id === model);
  return entry ? entry.fastMode === true : fast;
}

/** 提供两类审阅的偏好；仅 OMP 宿主报告 currentModel，空串表示没有当前模型。 */
export function useAgentSettings(catalogs?: ModelCatalogs, omp?: AgentCapability) {
  const [state, setState] = useState<AgentSettingsState>(readCookie);
  // 能力可能晚于面板挂载到达；默认值只在读取时推导，不写回 cookie。
  const defaultEngine = omp?.available && omp.currentModel !== undefined ? 'omp' : 'claude';
  const reviewEngine = state.reviewEngine ?? defaultEngine;
  // Serialized form of the state this instance knows is already persisted
  // and broadcast. The persist effect compares VALUES against this instead
  // of using a "was the last update remote?" boolean: a boolean conflates
  // "a commit happened" with "the LAST change was remote", so a local edit
  // landing in the same commit window as an incoming broadcast (fast input
  // between paint and effects, or a setter batched with the remote apply)
  // would consume the flag and silently skip its own cookie write and
  // rebroadcast. Value comparison is idempotent: a pure remote apply
  // serializes identically and skips; ANY local delta differs and persists.
  const lastSyncedJsonRef = useRef<string | null>(null);
  // This instance's own listener function, so the broadcast loop below can
  // skip notifying itself.
  const ownListenerRef = useRef<((s: AgentSettingsState) => void) | null>(null);

  // Register to receive broadcasts from other mounted instances (e.g. the
  // Settings AgentsTab and the Guided Review empty-state launch panel are
  // both mounted at once, each with independent state — without this, the
  // last writer's cookie write would clobber the other's in-flight change).
  useEffect(() => {
    const listener = (next: AgentSettingsState) => {
      lastSyncedJsonRef.current = JSON.stringify(next);
      setState(next);
    };
    ownListenerRef.current = listener;
    settingsListeners.add(listener);
    return () => {
      settingsListeners.delete(listener);
      ownListenerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const json = JSON.stringify(state);
    if (json === lastSyncedJsonRef.current) return;
    lastSyncedJsonRef.current = json;
    setItem(COOKIE_KEY, json);
    for (const listener of settingsListeners) {
      if (listener !== ownListenerRef.current) listener(state);
    }
  }, [state]);

  const setSelectedMode = useCallback((mode: AgentMode) => {
    setState((s) => ({ ...s, selectedMode: mode }));
  }, []);

  const setReviewEngine = useCallback((engine: ReviewEngine) => {
    setState((s) => ({ ...s, reviewEngine: engine }));
  }, []);

  /** 审阅技能按当前显示的引擎保存，包括宿主默认和不可用引擎的替代项。 */
  const setReviewProfileId = useCallback((id: string, engine = reviewEngine) => {
    setState((s) => ({
      ...s,
      reviewProfileByEngine: { ...s.reviewProfileByEngine, [engine]: id },
    }));
  }, [reviewEngine]);

  const setGuideEngine = useCallback((engine: ReviewEngine) => {
    setState((s) => ({ ...s, guideEngine: engine }));
  }, []);

  const setClaudeModel = useCallback((model: string) => {
    setState((s) => ({ ...s, claude: { ...s.claude, model } }));
  }, []);

  const patchClaude = useCallback(
    (section: 'claude' | 'guideClaude', patch: Partial<{ effort: string }>) => {
      setState((s) => {
        const cur = s[section];
        const prev = cur.perModel[cur.model] ?? { effort: '' };
        return {
          ...s,
          [section]: {
            ...cur,
            perModel: { ...cur.perModel, [cur.model]: { ...prev, ...patch } },
          },
        };
      });
    },
    [],
  );

  const setClaudeEffort = useCallback(
    (effort: string) => patchClaude('claude', { effort }),
    [patchClaude],
  );

  const setCodexModel = useCallback((model: string) => {
    setState((s) => ({ ...s, codex: { ...s.codex, model } }));
  }, []);

  const setCursorModel = useCallback((model: string) => {
    setState((s) => ({ ...s, cursor: { ...s.cursor, model } }));
  }, []);

  const setOpencodeModel = useCallback((model: string) => {
    setState((s) => ({ ...s, opencode: { ...s.opencode, model } }));
  }, []);

  const setPiModel = useCallback((model: string) => {
    setState((s) => ({ ...s, pi: { ...s.pi, model } }));
  }, []);

  const setPiThinking = useCallback((thinking: string) => {
    setState((s) => ({ ...s, pi: { ...s.pi, thinking } }));
  }, []);

  /** 只更新指定面板；切换模型时不沿用另一模型的思考档位。 */
  const setOmpModel = useCallback((kind: AgentMode, model: string) => {
    const key = kind === 'guide' ? 'guideOmp' : 'omp';
    setState((s) => ({ ...s, [key]: { model, thinking: '' } }));
  }, []);

  /** 仅保存当前面板的思考偏好；发起时还需匹配当前模型实际提供的档位。 */
  const setOmpThinking = useCallback((kind: AgentMode, thinking: string) => {
    const key = kind === 'guide' ? 'guideOmp' : 'omp';
    setState((s) => ({ ...s, [key]: { ...s[key], thinking } }));
  }, []);

  const setCopilotModel = useCallback((model: string) => {
    setState((s) => ({ ...s, copilot: { ...s.copilot, model } }));
  }, []);

  const setAntigravityModel = useCallback((model: string) => {
    setState((s) => ({ ...s, antigravity: { ...s.antigravity, model } }));
  }, []);

  const setAntigravityEffort = useCallback((effort: string) => {
    setState((s) => ({ ...s, antigravity: { ...s.antigravity, effort } }));
  }, []);

  /**
   * Write a Codex setting for the model the picker SHOWS. When resolution
   * replaced a stale saved model with a different one, the section is re-keyed
   * to the shown model (seeded with the values shown for it), since a setting
   * stored under the stale id would never apply (effectiveFast drops fast
   * across a replacement). A saved '' ("the tool's default") is kept.
   */
  const patchCodex = useCallback(
    (
      section: 'codex' | 'guideCodex',
      patch: Partial<{ reasoning: string; fast: boolean }>,
      defaults: { reasoning: string; fast: boolean },
      shown: { model: string; reasoning: string; fast: boolean },
    ) => {
      setState((s) => {
        const cur = s[section];
        const replaced = !!cur.model && !!shown.model && shown.model !== cur.model;
        const model = replaced ? shown.model : cur.model;
        const prev =
          cur.perModel[model] ?? (replaced ? { reasoning: shown.reasoning, fast: shown.fast } : defaults);
        return {
          ...s,
          [section]: {
            ...cur,
            model,
            perModel: { ...cur.perModel, [model]: { ...prev, ...patch } },
          },
        };
      });
    },
    [],
  );

  // Effective (launchable) values, resolved against the discovered catalogs.
  // Pickers and launch payloads both read these, so what is shown is what runs.
  const claudeCatalog = catalogs?.claude;
  const codexCatalog = catalogs?.codex;
  const claudeModel = effectiveModel(claudeCatalog, state.claude.model, DEFAULT_CLAUDE_MODEL);
  const claudeEffort = effectiveEffort(claudeCatalog, claudeModel, state.claude.perModel[state.claude.model]?.effort ?? DEFAULT_CLAUDE_EFFORT);
  const codexModel = effectiveModel(codexCatalog, state.codex.model, DEFAULT_CODEX_MODEL);
  const codexReasoning = effectiveEffort(codexCatalog, codexModel, state.codex.perModel[state.codex.model]?.reasoning ?? DEFAULT_CODEX_REASONING);
  const codexFast = effectiveFast(codexCatalog, state.codex.model, codexModel, state.codex.perModel[state.codex.model]?.fast ?? DEFAULT_CODEX_FAST);
  const guideClaudeModel = effectiveModel(claudeCatalog, state.guideClaude.model, DEFAULT_GUIDE_CLAUDE_MODEL);
  const guideClaudeEffort = effectiveEffort(claudeCatalog, guideClaudeModel, state.guideClaude.perModel[state.guideClaude.model]?.effort ?? DEFAULT_GUIDE_CLAUDE_EFFORT);
  const guideCodexModel = effectiveModel(codexCatalog, state.guideCodex.model, PREFERRED_GUIDE_CODEX_MODEL);
  const guideCodexReasoning = effectiveEffort(codexCatalog, guideCodexModel, state.guideCodex.perModel[state.guideCodex.model]?.reasoning ?? DEFAULT_GUIDE_CODEX_REASONING);
  // Guide offers no fast toggle; a re-key carries whatever is stored.
  const guideCodexFast = state.guideCodex.perModel[state.guideCodex.model]?.fast ?? DEFAULT_CODEX_FAST;

  const setCodexReasoning = useCallback(
    (reasoning: string) =>
      patchCodex('codex', { reasoning }, { reasoning: DEFAULT_CODEX_REASONING, fast: DEFAULT_CODEX_FAST }, { model: codexModel, reasoning: codexReasoning, fast: codexFast }),
    [patchCodex, codexModel, codexReasoning, codexFast],
  );
  const setCodexFast = useCallback(
    (fast: boolean) =>
      patchCodex('codex', { fast }, { reasoning: DEFAULT_CODEX_REASONING, fast: DEFAULT_CODEX_FAST }, { model: codexModel, reasoning: codexReasoning, fast: codexFast }),
    [patchCodex, codexModel, codexReasoning, codexFast],
  );

  const setGuideClaudeModel = useCallback((model: string) => {
    setState((s) => ({ ...s, guideClaude: { ...s.guideClaude, model } }));
  }, []);

  const setGuideClaudeEffort = useCallback(
    (effort: string) => patchClaude('guideClaude', { effort }),
    [patchClaude],
  );

  const setGuideCodexModel = useCallback((model: string) => {
    setState((s) => ({ ...s, guideCodex: { ...s.guideCodex, model } }));
  }, []);

  const setGuideCodexReasoning = useCallback(
    (reasoning: string) =>
      patchCodex('guideCodex', { reasoning }, { reasoning: DEFAULT_GUIDE_CODEX_REASONING, fast: DEFAULT_CODEX_FAST }, { model: guideCodexModel, reasoning: guideCodexReasoning, fast: guideCodexFast }),
    [patchCodex, guideCodexModel, guideCodexReasoning, guideCodexFast],
  );

  const setGuideCursorModel = useCallback((model: string) => {
    setState((s) => ({ ...s, guideCursor: { ...s.guideCursor, model } }));
  }, []);

  const setGuideOpencodeModel = useCallback((model: string) => {
    setState((s) => ({ ...s, guideOpencode: { ...s.guideOpencode, model } }));
  }, []);

  const setGuidePiModel = useCallback((model: string) => {
    setState((s) => ({ ...s, guidePi: { ...s.guidePi, model } }));
  }, []);

  const setGuidePiThinking = useCallback((thinking: string) => {
    setState((s) => ({ ...s, guidePi: { ...s.guidePi, thinking } }));
  }, []);

  const setGuideCopilotModel = useCallback((model: string) => {
    setState((s) => ({ ...s, guideCopilot: { ...s.guideCopilot, model } }));
  }, []);

  /** 保存导读使用的 AGY 模型标识，空串恢复默认模型。 */
  const setGuideAntigravityModel = useCallback((model: string) => {
    setState((s) => ({ ...s, guideAntigravity: { ...s.guideAntigravity, model } }));
  }, []);

  /** 保存导读使用的 ACP 思考档位，空串交由 AGY 决定。 */
  const setGuideAntigravityEffort = useCallback((effort: string) => {
    setState((s) => ({ ...s, guideAntigravity: { ...s.guideAntigravity, effort } }));
  }, []);

  return {
    savedModels: {
      claude: state.claude.model,
      codex: state.codex.model,
      cursor: state.cursor.model,
      opencode: state.opencode.model,
      pi: state.pi.model,
      omp: state.omp.model ?? omp?.currentModel ?? '',
      copilot: state.copilot.model,
      antigravity: state.antigravity.model,
      guideClaude: state.guideClaude.model,
      guideCodex: state.guideCodex.model,
      guideCursor: state.guideCursor.model,
      guideOpencode: state.guideOpencode.model,
      guidePi: state.guidePi.model,
      guideOmp: state.guideOmp.model ?? omp?.currentModel ?? '',
      guideCopilot: state.guideCopilot.model,
      guideAntigravity: state.guideAntigravity.model,
    },
    selectedMode: state.selectedMode,
    reviewEngine,
    reviewProfileByEngine: state.reviewProfileByEngine,
    reviewProfileId: state.reviewProfileByEngine[reviewEngine],
    guideEngine: state.guideEngine ?? defaultEngine,
    ompThinking: state.omp.thinking,
    guideOmpThinking: state.guideOmp.thinking,
    setOmpModel,
    setOmpThinking,
    claudeModel,
    claudeEffort,
    codexModel,
    codexReasoning,
    codexFast,
    cursorModel: state.cursor.model,
    opencodeModel: state.opencode.model,
    piModel: state.pi.model,
    piThinking: state.pi.thinking,
    copilotModel: state.copilot.model,
    antigravityEffort: state.antigravity.effort,
    guideClaudeModel,
    guideClaudeEffort,
    guideCodexModel,
    guideCodexReasoning,
    guideCursorModel: state.guideCursor.model,
    guideOpencodeModel: state.guideOpencode.model,
    guidePiModel: state.guidePi.model,
    guidePiThinking: state.guidePi.thinking,
    guideCopilotModel: state.guideCopilot.model,
    guideAntigravityEffort: state.guideAntigravity.effort,
    setSelectedMode,
    setReviewEngine,
    setReviewProfileId,
    setGuideEngine,
    setClaudeModel,
    setClaudeEffort,
    setCodexModel,
    setCodexReasoning,
    setCodexFast,
    setCursorModel,
    setOpencodeModel,
    setPiModel,
    setPiThinking,
    setCopilotModel,
    setAntigravityModel,
    setAntigravityEffort,
    setGuideClaudeModel,
    setGuideClaudeEffort,
    setGuideCodexModel,
    setGuideCodexReasoning,
    setGuideCursorModel,
    setGuideOpencodeModel,
    setGuidePiModel,
    setGuidePiThinking,
    setGuideCopilotModel,
    setGuideAntigravityModel,
    setGuideAntigravityEffort,
  };
}
