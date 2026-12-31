import type { AgentCapabilities } from '@plannotator/ui/types';
import type { AgentLaunchParams } from '@plannotator/ui/hooks/useAgentJobs';
import { useEffect } from 'react';
import { useAgentSettings } from '@plannotator/ui/hooks/useAgentSettings';
import { useEngineChoices } from '@plannotator/ui/hooks/useEngineChoices';
import { antigravityEffortChoices, markerModelChoices, markerModelInUse, ompThinkingChoices, type OmpThinkingChoices } from '@plannotator/ui/hooks/useLaunchConfig';
import { useModelCatalogs, type ModelCatalogs } from '@plannotator/ui/hooks/useModelCatalogs';
import type { ReviewEngine } from '@plannotator/ui/hooks/useAgentSettings';
import { REVIEW_ENGINE_LABEL } from '@plannotator/ui/components/AgentsTab';

export const GUIDE_ENGINES = Object.keys(REVIEW_ENGINE_LABEL) as ReviewEngine[];

// Marker-engine fallbacks until the server delivers the live catalogs on the
// capability entries (mirrors AgentsTab's fallbacks).
const CURSOR_FALLBACK = [{ value: 'auto', label: "自动" }];
const OPENCODE_FALLBACK = [{ value: '', label: "默认" }];
const PI_FALLBACK = [{ value: '', label: "默认" }];
const COPILOT_FALLBACK = [{ value: '', label: "默认" }];

export type GuideModelOption = { value: string; label: string };

/** 导读启动页和重新生成入口共用的选项与启动参数，调用方应使用生效值而非过期偏好。 */
export interface GuideLaunchState {
  /** The persisted agent settings bundle (pickers read/write through this). */
  settings: ReturnType<typeof useAgentSettings>;
  /** Claude / Codex model catalogs (discovered from the installed CLIs). */
  catalogs: ModelCatalogs;
  guideAvailable: boolean;
  availableEngines: ReviewEngine[];
  /** Effective engine: the persisted choice, snapped to an available one. */
  engine: ReviewEngine;
  cursorOptions: GuideModelOption[];
  opencodeOptions: GuideModelOption[];
  piOptions: GuideModelOption[];
  /** 包含 CLI 默认值和完整 provider/model 的 OMP 目录。 */
  ompOptions: GuideModelOption[];
  /** 仅包含当前 OMP 模型实际接受的档位及生效值。 */
  ompThinking: OmpThinkingChoices;
  copilotOptions: GuideModelOption[];
  effectiveCursorModel: string;
  effectiveOpencodeModel: string;
  effectivePiModel: string;
  /** 导读实际使用的 OMP selector；空串让 CLI 自选。 */
  effectiveOmpModel: string;
  effectiveCopilotModel: string;
  /** AGY 模型选择器，空值使用会话默认模型。 */
  antigravityModel: { value: string; options: GuideModelOption[] };
  /** ACP 未报告思考档位时选项为空，不显示控件也不传档位。 */
  antigravityEffort: { value: string; options: GuideModelOption[] };
  /** Whether a guide launch can be attempted at all on this machine. */
  canLaunch: boolean;
  /** Build the launch params for the current effective engine + models.
   *  `instructions` is the caller's LIVE textarea value (GuideEmptyState),
   *  sent so a just-typed preference can never race the server-side save;
   *  callers without an editor (GuideView Regenerate) pass nothing and the
   *  server applies its stored standing instructions. */
  buildParams: (instructions?: string) => AgentLaunchParams;
}

/**
 * Shared guide-launch defaults: resolves the persisted engine/model settings
 * against the live capability catalogs and builds the exact AgentLaunchParams
 * shape the server expects (one shape per engine, mirroring AgentsTab's
 * buildGuideLaunch). Used by GuideEmptyState's Generate button and by
 * GuideView's "Regenerate" hint on an outdated saved guide, so both launch
 * surfaces stay in lockstep.
 */
export function useGuideLaunch(
  capabilities: AgentCapabilities | null,
  /** Fetch the guide engine's model catalog. Off where no launch is offered
   *  (viewing a guide that is not outdated), so merely reading a saved guide
   *  never spawns a CLI. */
  { loadModels = true }: { loadModels?: boolean } = {},
): GuideLaunchState {
  const catalogs = useModelCatalogs(capabilities);
  const settings = useAgentSettings(catalogs, capabilities?.providers.find((p) => p.id === 'omp'));
  const {
    guideEngine,
    guideClaudeModel,
    guideClaudeEffort,
    guideCodexModel,
    guideCodexReasoning,
    guideCursorModel,
    guideOpencodeModel,
    guidePiModel,
    guidePiThinking,
    guideCopilotModel,
  } = settings;

  const providerAvailable = (id: string) =>
    capabilities?.providers.some((p) => p.id === id && p.available) ?? false;
  const guideAvailable = providerAvailable('guide');
  const availableEngines = GUIDE_ENGINES.filter(providerAvailable);
  // 与智能体面板一致：旧引擎不可用时优先选回打开评审的 OMP。
  const fromOmp = capabilities?.providers.some((p) => p.id === 'omp' && p.currentModel !== undefined && p.available);
  const engine: ReviewEngine = providerAvailable(guideEngine) ? guideEngine : fromOmp ? 'omp' : (availableEngines[0] ?? guideEngine);
  // 阅读未过期的导读时不启动 AGY 探测，仅在启动或重新生成时加载。
  const listed = useEngineChoices(capabilities, loadModels ? engine : '');
  const agyModels = markerModelChoices(listed, 'antigravity');
  const agyEfforts = antigravityEffortChoices(listed);
  const agyModel = markerModelInUse(settings.savedModels.guideAntigravity, agyModels);
  const agyEffort = agyEfforts.length ? markerModelInUse(settings.guideAntigravityEffort, agyEfforts) : '';
  const loadCatalog = catalogs.load;
  useEffect(() => {
    if (loadModels) loadCatalog(engine);
  }, [loadModels, loadCatalog, engine]);

  // Marker model catalogs are discovered server-side and delivered on the
  // capability entry; fall back to the engine-default option until then.
  // Mirrors AgentsTab's per-engine catalog semantics exactly: opencode/pi
  // PREPEND their engine-managed "Default" ('' value) to the discovered list —
  // the discovered catalogs are real models only, and dropping Default left a
  // saved-default user with a blank pill and no way back after picking a
  // concrete model. Cursor REPLACES: its discovered list natively includes
  // 'auto', so prepending would duplicate it.
  const markerModels = (id: 'cursor' | 'opencode' | 'pi' | 'copilot', fallback: GuideModelOption[]): GuideModelOption[] => {
    const models = capabilities?.providers.find((p) => p.id === id)?.models;
    if (!models || models.length === 0) return fallback;
    const discovered = models.map((m) => ({ value: m.id, label: m.label }));
    return id === 'cursor' ? discovered : [...fallback, ...discovered];
  };

  const cursorOptions = markerModels('cursor', CURSOR_FALLBACK);
  const opencodeOptions = markerModels('opencode', OPENCODE_FALLBACK);
  const piOptions = markerModels('pi', PI_FALLBACK);
  // 与智能体面板共用目录和档位解析，重新生成也不会带上已失效的值。
  const ompOptions = markerModelChoices(capabilities, 'omp');
  const effectiveOmpModel = markerModelInUse(settings.savedModels.guideOmp, ompOptions);
  const ompThinking = ompThinkingChoices(capabilities, effectiveOmpModel, settings.guideOmpThinking);
  const copilotOptions = markerModels('copilot', COPILOT_FALLBACK);

  // A stale saved model id is reconciled at read time: if it's not in the
  // current catalog, fall back to the catalog's first entry rather than
  // POSTing a dead model id to the server. ('' / Default is present in the
  // opencode/pi catalogs after the prepend above, so a saved '' stays valid.)
  const effectiveModel = (saved: string, options: GuideModelOption[]): string =>
    options.some((o) => o.value === saved) ? saved : (options[0]?.value ?? saved);

  const effectiveCursorModel = effectiveModel(guideCursorModel, cursorOptions);
  const effectiveOpencodeModel = effectiveModel(guideOpencodeModel, opencodeOptions);
  const effectivePiModel = effectiveModel(guidePiModel, piOptions);
  const effectiveCopilotModel = effectiveModel(guideCopilotModel, copilotOptions);

  // Config shapes mirror AgentsTab's buildGuideLaunch exactly — one shape
  // per engine, so the server sees identical launches from every surface.
  // Extra instructions (#1265) are server-stored; only the launch page's
  // live editor value rides the body (explicit wins server-side), so a
  // surface without an editor omits the field and the server applies the
  // stored standing instructions itself.
  const buildParams = (instructions?: string): AgentLaunchParams => {
    const live = instructions?.trim();
    const params = buildEngineParams();
    return live ? { ...params, instructions: live } : params;
  };

  /** 按实际引擎生成启动参数；默认模型和档位不覆盖 ACP 会话选择。 */
  const buildEngineParams = (): AgentLaunchParams =>
    engine === 'antigravity'
      ? {
          provider: 'guide',
          label: "引导式审阅",
          engine,
          ...(agyModel ? { model: agyModel } : {}),
          ...(agyEffort ? { thinking: agyEffort } : {}),
        }
    : engine === 'cursor'
      ? {
          provider: 'guide',
          label: "引导式审阅",
          engine: 'cursor',
          ...(effectiveCursorModel && effectiveCursorModel.toLowerCase() !== 'auto' ? { model: effectiveCursorModel } : {}),
        }
      : engine === 'opencode'
        ? {
            provider: 'guide',
            label: "引导式审阅",
            engine: 'opencode',
            ...(effectiveOpencodeModel ? { model: effectiveOpencodeModel } : {}),
          }
        : engine === 'pi'
          ? {
              provider: 'guide',
              label: "引导式审阅",
              engine: 'pi',
              ...(effectivePiModel ? { model: effectivePiModel } : {}),
              thinking: guidePiThinking,
            }
          : engine === 'omp'
            ? {
                provider: 'guide',
                label: "引导式审阅",
                engine,
                ...(effectiveOmpModel ? { model: effectiveOmpModel } : {}),
                ...(ompThinking.value ? { thinking: ompThinking.value } : {}),
              }
            : engine === 'copilot'
              ? {
                  provider: 'guide',
                  label: "引导式审阅",
                  engine: 'copilot',
                  ...(effectiveCopilotModel ? { model: effectiveCopilotModel } : {}),
                }
              : {
                  provider: 'guide',
                  label: "引导式审阅",
                  engine,
                  model: engine === 'claude' ? guideClaudeModel : guideCodexModel,
                  ...(engine === 'claude'
                    ? { effort: guideClaudeEffort }
                    : { reasoningEffort: guideCodexReasoning }),
                };

  // Claude/Codex launches wait for their catalog to settle so a launch never
  // uses an unresolved pick (the catalog always settles; fallback on failure).
  const modelsReady = engine === 'claude' || engine === 'codex' ? catalogs[engine].settled : true;

  return {
    settings,
    catalogs,
    guideAvailable,
    availableEngines,
    engine,
    cursorOptions,
    opencodeOptions,
    piOptions,
    ompOptions,
    ompThinking,
    effectiveOmpModel,
    copilotOptions,
    effectiveCursorModel,
    effectiveOpencodeModel,
    effectivePiModel,
    effectiveCopilotModel,
    antigravityModel: { value: agyModel, options: agyModels },
    antigravityEffort: { value: agyEffort, options: agyEfforts },
    canLaunch: guideAvailable && availableEngines.length > 0 && modelsReady,
    buildParams,
  };
}
