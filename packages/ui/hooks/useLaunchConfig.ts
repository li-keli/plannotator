import { useCallback, useEffect, useMemo, useState } from 'react';
import { GUIDE_ENGINE_LABEL } from '@plannotator/core/guide';
import {
  EFFORT_LABELS,
  effortSelectOptions,
  modelFallbackNotice,
  modelLabel,
  modelSelectOptions,
  PI_THINKING_LEVELS,
} from '@plannotator/core/model-catalog';
import type { AgentCapabilities } from '../types';
import { useAgentSettings, type ReviewEngine } from './useAgentSettings';
import { useModelCatalogs, type ModelCatalogs } from './useModelCatalogs';
import { useEngineChoices } from './useEngineChoices';
import type { AgentLaunchParams } from './useAgentJobs';

export type LaunchKind = 'review' | 'guide';
export type LaunchChoice = { value: string; label: string };

const PI_THINKING_SHORT_LABELS: Record<string, string> = { minimal: "最低", medium: "中等" };
export const PI_THINKING: LaunchChoice[] = PI_THINKING_LEVELS
  .filter((level) => level !== 'max')
  .map((level) => ({ value: level, label: PI_THINKING_SHORT_LABELS[level] ?? EFFORT_LABELS[level] ?? level }));

/** OMP 是独立引擎，非 OMP 宿主仍沿用原有的首选顺序。 */
export const ENGINE_ORDER: ReviewEngine[] = ['claude', 'codex', 'cursor', 'opencode', 'pi', 'omp', 'copilot', 'antigravity'];

/** Engines that run code reviews but never a Guided Review. */
const REVIEW_ONLY_ENGINES: ReadonlySet<ReviewEngine> = new Set(['antigravity']);

type MarkerEngine = 'cursor' | 'opencode' | 'pi' | 'omp' | 'copilot' | 'antigravity';
const MARKER_FALLBACK: Record<MarkerEngine, LaunchChoice[]> = {
  cursor: [{ value: 'auto', label: "自动" }],
  opencode: [{ value: '', label: "默认" }],
  pi: [{ value: '', label: "默认" }],
  omp: [{ value: '', label: "默认" }],
  copilot: [{ value: '', label: "默认" }],
  antigravity: [{ value: '', label: "默认" }],
};

/** Antigravity's efforts as its own session reports them, after its default; none reported: no effort choice. */
export function antigravityEffortChoices(capabilities: AgentCapabilities | null): LaunchChoice[] {
  const reported = (capabilities?.providers.find((p) => p.id === 'antigravity')?.efforts ?? []).map((e) => ({ value: e.id, label: e.label }));
  return reported.length > 0 ? [{ value: '', label: "默认" }, ...reported] : [];
}

/** 两个导读入口和代码审阅共用的 OMP 思考选择。 */
export interface OmpThinkingChoices {
  /** 所选模型的实际档位；空列表隐藏控件。 */
  options: LaunchChoice[];
  /** 可发送的档位；空串表示省略参数。 */
  value: string;
}

/** OMP 按完整 selector 查询模型的思考档位，默认模型或未报告档位时不发送 thinking。 */
export function ompThinkingChoices(capabilities: AgentCapabilities | null, model: string, saved: string): OmpThinkingChoices {
  const levels = capabilities?.providers.find((p) => p.id === 'omp')?.models?.find((m) => m.id === model)?.thinking;
  const options = levels?.length
    ? [{ value: '', label: "默认" }, ...levels.map((value) => ({ value, label: effortWord(value) }))]
    : [];
  return { options, value: levels?.includes(saved) ? saved : '' };
}

/** 把服务端完整模型标识映射为可选项，保留带 provider 的显示名。 */
export function markerModelChoices(capabilities: AgentCapabilities | null, engine: MarkerEngine): LaunchChoice[] {
  const discovered = (capabilities?.providers.find((p) => p.id === engine)?.models ?? []).map((m) => ({ value: m.id, label: m.label }));
  if (discovered.length === 0) return MARKER_FALLBACK[engine];
  return engine === 'cursor' ? discovered : [...MARKER_FALLBACK[engine], ...discovered];
}

export function markerModelInUse(saved: string, choices: LaunchChoice[]): string {
  return choices.some((c) => c.value === saved) ? saved : (choices[0]?.value ?? saved);
}

/**
 * One review the dropdown offers (the server's ReviewProfileEntry): the built-in
 * default, or a skill (the person's own or the repository's) with the tag `from`
 * that says where it comes from.
 */
export type LaunchProfile = {
  id: string;
  label: string;
  default?: boolean;
} & ({ source: 'builtin' } | { source: 'user' | 'repo'; from: string });

export interface LaunchSide {
  kind: LaunchKind;
  available: boolean;
  engines: ReviewEngine[];
  engine: ReviewEngine;
  setEngine: (engine: ReviewEngine) => void;
  models: LaunchChoice[] | null;
  model: string;
  setModel: (model: string) => void;
  effortName: string;
  efforts: LaunchChoice[];
  effort: string;
  setEffort: (effort: string) => void;
  fast: { value: boolean; set: (value: boolean) => void } | null;
  notice: string | null;
  catalogEngine: 'claude' | 'codex' | null;
  experimental: boolean;
  ready: boolean;
  summary: string;
  buildParams: (extra?: { instructions?: string }) => AgentLaunchParams;
}

export interface LaunchConfig {
  review: LaunchSide;
  guide: LaunchSide;
  /** The capabilities with lists read on pick filled in (useEngineChoices). */
  capabilities: AgentCapabilities | null;
  catalogs: ModelCatalogs;
  profiles: LaunchProfile[];
  profileId: string;
  setProfileId: (id: string) => void;
  refreshProfiles: () => void;
  addProfile: (profile: LaunchProfile) => void;
}

const BUILTIN_PROFILE = 'builtin:default';

function effortWord(value: string): string {
  return EFFORT_LABELS[value] ?? value;
}

export function launchSummary(parts: Array<string | null | undefined | false>): string {
  return parts.filter((p): p is string => !!p).join(' · ');
}

/** 结合宿主、已保存的选择和可用模型，为导读和审阅分别生成控件与启动参数。 */
export function useLaunchConfig(
  capabilities: AgentCapabilities | null,
  { guideLaunchable = true }: { guideLaunchable?: boolean } = {},
): LaunchConfig {
  const catalogs = useModelCatalogs(capabilities);
  const s = useAgentSettings(catalogs, capabilities?.providers.find((p) => p.id === 'omp'));
  const providerOn = useCallback(
    (id: string) => capabilities?.providers.some((p) => p.id === id && p.available) ?? false,
    [capabilities],
  );
  const engines = useMemo(() => ENGINE_ORDER.filter(providerOn), [providerOn]);
  const guideEngines = useMemo(() => engines.filter((e) => !REVIEW_ONLY_ENGINES.has(e)), [engines]);
  // 旧偏好在本机不可用时，优先回到打开评审的 OMP，而不是无关的第一个 CLI。
  const fromOmp = capabilities?.providers.some((p) => p.id === 'omp' && p.currentModel !== undefined && p.available);
  const pick = (saved: ReviewEngine, from: ReviewEngine[]) => (from.includes(saved) ? saved : fromOmp ? 'omp' : (from[0] ?? saved));
  const reviewEngine = pick(s.reviewEngine, engines);
  const guideEngine = pick(s.guideEngine, guideEngines);

  // An engine whose lists come from its own session (Antigravity) is asked only once picked here.
  const listed = useEngineChoices(capabilities, reviewEngine);

  const loadCatalog = catalogs.load;
  useEffect(() => loadCatalog(reviewEngine), [loadCatalog, reviewEngine]);
  useEffect(() => loadCatalog(guideEngine), [loadCatalog, guideEngine]);

  const [profiles, setProfiles] = useState<LaunchProfile[]>([{ id: BUILTIN_PROFILE, label: "默认", source: 'builtin', default: true }]);
  const [profilesLoaded, setProfilesLoaded] = useState(false);
  const refreshProfiles = useCallback(() => {
    fetch('/api/agents/review-profiles')
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d.profiles) && d.profiles.length > 0) setProfiles(d.profiles);
      })
      .catch(() => {})
      .finally(() => setProfilesLoaded(true));
  }, []);
  useEffect(() => {
    if (capabilities?.available) refreshProfiles();
  }, [capabilities?.available, refreshProfiles]);
  const addProfile = useCallback((profile: LaunchProfile) => {
    setProfiles((prev) => (prev.some((p) => p.id === profile.id) ? prev : [...prev, profile]));
  }, []);
  const savedProfile = s.reviewProfileByEngine[reviewEngine];
  const profileId = profiles.some((p) => p.id === savedProfile) ? savedProfile : BUILTIN_PROFILE;
  const profileReady = profilesLoaded || savedProfile === BUILTIN_PROFILE;

  const side = (kind: LaunchKind): LaunchSide => {
    const guide = kind === 'guide';
    const engine = guide ? guideEngine : reviewEngine;
    const engineName = GUIDE_ENGINE_LABEL[engine] ?? engine;
    const setEngine = guide ? s.setGuideEngine : s.setReviewEngine;
    const sideEngines = guide ? guideEngines : engines;
    const available = sideEngines.length > 0 && (!guide || (providerOn('guide') && guideLaunchable));
    const base = { kind, available, engines: sideEngines, engine, setEngine };

    if (engine === 'claude' || engine === 'codex') {
      const catalog = catalogs[engine];
      const savedModel = guide
        ? (engine === 'claude' ? s.savedModels.guideClaude : s.savedModels.guideCodex)
        : (engine === 'claude' ? s.savedModels.claude : s.savedModels.codex);
      const model = engine === 'claude' ? (guide ? s.guideClaudeModel : s.claudeModel) : (guide ? s.guideCodexModel : s.codexModel);
      const setModel = engine === 'claude' ? (guide ? s.setGuideClaudeModel : s.setClaudeModel) : (guide ? s.setGuideCodexModel : s.setCodexModel);
      const effort = engine === 'claude' ? (guide ? s.guideClaudeEffort : s.claudeEffort) : (guide ? s.guideCodexReasoning : s.codexReasoning);
      const setEffort = engine === 'claude' ? (guide ? s.setGuideClaudeEffort : s.setClaudeEffort) : (guide ? s.setGuideCodexReasoning : s.setCodexReasoning);
      const efforts = catalog.settled ? effortSelectOptions(catalog.models, model) : [];
      const fastOffered = !guide && engine === 'codex' && catalog.models.find((m) => m.id === model)?.fastMode === true;
      const fastOn = fastOffered && s.codexFast;
      const label = model ? modelLabel(catalog.models, model).replace(/ \(latest\)$/, '') : "默认";
      const effortField = engine === 'claude' ? 'effort' : 'reasoningEffort';
      return {
        ...base,
        models: catalog.settled ? modelSelectOptions(catalog.models, model) : null,
        model,
        setModel,
        effortName: engine === 'claude' ? "投入程度" : "推理",
        efforts,
        effort,
        setEffort,
        fast: fastOffered ? { value: s.codexFast, set: s.setCodexFast } : null,
        notice: catalog.settled ? modelFallbackNotice(savedModel, catalog.models, model, engineName) : null,
        catalogEngine: engine,
        experimental: false,
        ready: available && catalog.settled && (guide || profileReady),
        summary: launchSummary([engineName, label, efforts.length > 0 && effort ? effortWord(effort) : null, fastOn && "快速"]),
        buildParams: (extra) => ({
          provider: guide ? 'guide' : engine,
          label: guide ? "引导式审阅" : "代码审阅",
          ...(guide ? { engine } : {}),
          model,
          ...(efforts.length > 0 || !catalog.settled ? { [effortField]: effort } : {}),
          ...(fastOn ? { fastMode: true } : {}),
          ...(!guide && profileId !== BUILTIN_PROFILE ? { reviewProfileId: profileId } : {}),
          ...(guide && extra?.instructions?.trim() ? { instructions: extra.instructions.trim() } : {}),
        }),
      };
    }

    const marker = engine as MarkerEngine;
    const choices = markerModelChoices(listed, marker);
    const savedKey = `${guide ? 'guide' : ''}${guide ? marker.charAt(0).toUpperCase() + marker.slice(1) : marker}` as keyof typeof s.savedModels;
    const saved = s.savedModels[savedKey];
    const model = markerModelInUse(saved, choices);
    const setModel = {
      cursor: guide ? s.setGuideCursorModel : s.setCursorModel,
      opencode: guide ? s.setGuideOpencodeModel : s.setOpencodeModel,
      pi: guide ? s.setGuidePiModel : s.setPiModel,
      omp: (value: string) => s.setOmpModel(kind, value),
      copilot: guide ? s.setGuideCopilotModel : s.setCopilotModel,
      antigravity: s.setAntigravityModel,
    }[marker];
    const agy = marker === 'antigravity';
    // 只显示当前引擎提供的档位，避免把 Pi 的固定列表或旧模型的选择发给 OMP。
    const omp = marker === 'omp' ? ompThinkingChoices(listed, model, guide ? s.guideOmpThinking : s.ompThinking) : null;
    const efforts = omp?.options ?? (agy ? antigravityEffortChoices(listed) : marker === 'pi' ? PI_THINKING : []);
    const thinking = omp?.value ?? (agy ? markerModelInUse(s.antigravityEffort, efforts) : guide ? s.guidePiThinking : s.piThinking);
    const setThinking = omp ? (value: string) => s.setOmpThinking(kind, value) : agy ? s.setAntigravityEffort : guide ? s.setGuidePiThinking : s.setPiThinking;
    const discovered = (listed?.providers.find((p) => p.id === marker)?.models ?? []).length > 0;
    const label = choices.find((c) => c.value === model)?.label ?? (model || "默认");
    const sendModel = model && !(marker === 'cursor' && model.toLowerCase() === 'auto');
    const effortLabel = marker === 'pi' && thinking ? effortWord(thinking) : efforts.find((e) => e.value === thinking && e.value)?.label;
    return {
      ...base,
      models: choices,
      model,
      setModel,
      effortName: agy ? "投入程度" : "思考",
      efforts,
      effort: efforts.length > 0 ? thinking : '',
      setEffort: efforts.length > 0 ? setThinking : () => {},
      fast: null,
      notice: discovered
        ? modelFallbackNotice(saved, choices.map((c) => ({ id: c.value, label: c.label })), model, engineName)
        : null,
      catalogEngine: null,
      experimental: true,
      ready: available && (guide || profileReady),
      summary: launchSummary([engineName, label, effortLabel]),
      buildParams: (extra) => ({
        provider: guide ? 'guide' : marker,
        label: guide ? "引导式审阅" : "代码审阅",
        ...(guide ? { engine: marker } : {}),
        ...(sendModel ? { model } : {}),
        ...(marker === 'pi' || (efforts.length > 0 && thinking) ? { thinking } : {}),
        ...(!guide && profileId !== BUILTIN_PROFILE ? { reviewProfileId: profileId } : {}),
        ...(guide && extra?.instructions?.trim() ? { instructions: extra.instructions.trim() } : {}),
      }),
    };
  };

  return {
    review: side('review'),
    guide: side('guide'),
    capabilities: listed,
    catalogs,
    profiles,
    profileId,
    setProfileId: (id) => s.setReviewProfileId(id, reviewEngine),
    refreshProfiles,
    addProfile,
  };
}
