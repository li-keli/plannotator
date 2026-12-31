import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import type { AgentCapabilities, AgentJobInfo } from '../types';

const hasDom = typeof document !== 'undefined';
const tabModule = hasDom ? await import('./AgentsTab') : null;
const storage = hasDom ? await import('../utils/storage') : null;
const catalogModule = hasDom ? await import('../hooks/useModelCatalogs') : null;

const capabilities = {
  available: true,
  providers: [
    { id: 'claude', name: 'Claude Code', available: true },
    { id: 'guide', name: 'Guided Review', available: true },
  ],
} as AgentCapabilities;

const job = (over: Partial<AgentJobInfo>): AgentJobInfo => ({
  id: 'job-1',
  source: 'agent-job1',
  provider: 'claude',
  label: 'Code Review',
  status: 'done',
  startedAt: 1_000,
  endedAt: 135_000,
  command: [],
  model: 'opus',
  ...over,
}) as AgentJobInfo;

const DEFAULT_PROFILE = { id: 'builtin:default', label: 'Default', source: 'builtin' };
let reviewProfiles: unknown[] = [DEFAULT_PROFILE];
let catalogSkills: unknown[] = [];

let root: Root | null = null;
let host: HTMLDivElement;
const realFetch = globalThis.fetch;

beforeEach(() => {
  if (!hasDom) return;
  const memory = new Map<string, string>();
  storage!.setStorageBackend({
    getItem: (k) => memory.get(k) ?? null,
    setItem: (k, v) => void memory.set(k, v),
    removeItem: (k) => void memory.delete(k),
  });
  catalogModule!.__resetModelCatalogsForTests();
  reviewProfiles = [DEFAULT_PROFILE];
  catalogSkills = [];
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url.startsWith('/api/ai/capabilities')) {
      return Response.json({
        providers: [{
          id: 'claude-agent-sdk',
          modelsSource: 'discovered',
          models: [
            { id: 'opus', label: 'Opus 5.5 (latest)', reasoningEfforts: [{ id: 'high', label: 'High' }], defaultReasoningEffort: 'high' },
            { id: 'sonnet', label: 'Sonnet 5.5 (latest)', default: true, reasoningEfforts: [{ id: 'low', label: 'Low' }], defaultReasoningEffort: 'low' },
          ],
        }],
      });
    }
    if (url === '/api/agents/review-profiles') return Response.json({ profiles: reviewProfiles });
    if (url === '/api/agents/skills') return Response.json({ skills: catalogSkills });
    if (url === '/api/agents/guide-instructions') return Response.json({ instructions: '' });
    return new Response('{}', { status: 404 });
  }) as typeof fetch;
  host = document.createElement('div');
  document.body.appendChild(host);
});

afterEach(() => {
  act(() => root?.unmount());
  root = null;
  host?.remove();
  globalThis.fetch = realFetch;
  storage?.resetStorageBackend();
});

async function render(props: Partial<React.ComponentProps<NonNullable<typeof tabModule>['AgentsTab']>> = {}) {
  const AgentsTab = tabModule!.AgentsTab;
  root ??= createRoot(host);
  await act(async () =>
    root!.render(
      <AgentsTab
        jobs={[]}
        capabilities={capabilities}
        onLaunch={() => null}
        onKillJob={() => {}}
        onKillAll={() => {}}
        externalAnnotations={[]}
        scope="All changes since main · 3 files · +12 −4"
        {...props}
      />,
    ),
  );
  await act(async () => {
    await new Promise((r) => setTimeout(r, 0));
  });
}

const q = (sel: string) => host.querySelector(sel) as HTMLElement | null;

describe.if(hasDom)('Agents tab launch pad', () => {
  // 同名模型必须按 provider 区分；两个面板的选择重开后也不能互相覆盖。
  test('OMP follows the host after capabilities arrive and keeps separate review and guide picks', async () => {
    const launched: unknown[] = [];
    const props = {
      capabilities: {
        ...capabilities,
        providers: [...capabilities.providers, {
          id: 'omp', name: 'Oh My Pi', available: true, currentModel: 'first/same',
          models: [
            { id: 'first/same', label: 'first/Same', thinking: ['high'] },
            { id: 'second/same', label: 'second/Same', thinking: ['max'] },
          ],
        }],
      },
      onLaunch: (params: unknown) => { launched.push(params); },
    };
    await render({ capabilities: null });
    await render(props);
    await act(async () => q('[data-launch-row="guide"] [aria-expanded]')!.click());
    await act(async () => q('[data-launch-row="review"] [aria-expanded]')!.click());
    const review = q('[data-launch-details="review"]')!;
    expect(review.querySelector('[aria-label="Oh My Pi"]')?.getAttribute('aria-checked')).toBe('true');
    await act(async () => q('[data-launch-details="guide"] [aria-label="思考"] [aria-checked="false"]')!.click());
    await act(async () => review.querySelector<HTMLButtonElement>('[data-option-picker] button')!.click());
    const second = Array.from(review.querySelectorAll<HTMLButtonElement>('[aria-pressed]')).find((b) => b.textContent === 'second/Same');
    await act(async () => second!.click());
    await act(async () => review.querySelector<HTMLButtonElement>('[aria-label="思考"] [aria-checked="false"]')!.click());
    await act(async () => root!.unmount());
    root = null;
    await render(props);
    await act(async () => q('[data-launch-start="review"]')!.click());
    await act(async () => q('[data-launch-start="guide"]')!.click());
    expect(launched).toMatchObject([
      { provider: 'omp', model: 'second/same', thinking: 'max' },
      { provider: 'guide', engine: 'omp', model: 'first/same', thinking: 'high' },
    ]);
  });

  // 老版本保存的 Pi 选择优先；OMP 模型不再提供旧档位时不能偷偷传给 CLI。
  test('OMP respects legacy engine picks and omits unsupported thinking', async () => {
    storage!.setItem('plannotator.agents', JSON.stringify({
      reviewEngine: 'pi', pi: { model: '', thinking: 'low' },
      // 当前机器没有 Cursor，导读应回到 OMP 而不是其他可用 CLI。
      guideEngine: 'cursor',
      guideOmp: { model: 'other/model', thinking: 'max' },
    }));
    const launched: unknown[] = [];
    await render({
      capabilities: {
        ...capabilities,
        providers: [
          ...capabilities.providers,
          { id: 'pi', name: 'Pi', available: true },
          { id: 'omp', name: 'Oh My Pi', available: true, currentModel: '', models: [{ id: 'other/model', label: 'other/Model' }] },
        ],
      },
      onLaunch: (params) => { launched.push(params); },
    });
    await act(async () => q('[data-launch-start="review"]')!.click());
    await act(async () => q('[data-launch-start="guide"]')!.click());
    expect(launched[0]).toMatchObject({ provider: 'pi', thinking: 'low' });
    expect(launched[1]).toMatchObject({ provider: 'guide', engine: 'omp', model: 'other/model' });
    expect(launched[1]).not.toHaveProperty('thinking');
  });

  test('one click on Start launches a guide with the defaults, with no dialog in between', async () => {
    const launched: unknown[] = [];
    await render({ onLaunch: (p) => { launched.push(p); return null; } });
    expect(q('[data-launch-scope]')!.textContent).toBe('All changes since main · 3 files · +12 −4');
    await act(async () => q('[data-launch-start="guide"]')!.click());
    expect(launched).toEqual([{ provider: 'guide', label: 'Guided Review', engine: 'claude', model: 'sonnet', effort: 'low' }]);
    expect(document.querySelector('[role="dialog"]')).toBeNull();
    expect(q('[data-launch-details]')).toBeNull();
  });

  test('details fold out in place and stay open next time', async () => {
    await render();
    const toggle = q('[data-launch-row="review"] [aria-expanded]')!;
    await act(async () => toggle.click());
    expect(q('[data-launch-details="review"]')).not.toBeNull();
    await act(async () => root!.unmount());
    root = null;
    await render();
    expect(q('[data-launch-details="review"]')).not.toBeNull();
    expect(q('[data-launch-details="guide"]')).toBeNull();
  });

  // The server's order, deliberately mixed: a person's own skill first, repository skills between.
  const MIXED_PROFILES = [
    DEFAULT_PROFILE,
    { id: 'skill:style-nits', label: 'style-nits', source: 'user', from: 'codex', sourcePath: '/home/.codex/skills/style-nits/SKILL.md' },
    { id: 'repo-skill:security-pass', label: 'security-pass', source: 'repo', from: 'repo', sourcePath: '/shop/.claude/skills/security-pass/SKILL.md' },
    { id: 'skill:pr-review', label: 'pr-review', source: 'user', from: 'claude', sourcePath: '/home/.claude/skills/pr-review/SKILL.md' },
    { id: 'repo-skill:pr-review', label: 'pr-review', source: 'repo', from: 'repo', sourcePath: '/shop/.agents/skills/pr-review/SKILL.md' },
  ];
  const SKILL_ORDER = [['pr-review', 'Repo'], ['security-pass', 'Repo'], ['pr-review', 'Claude'], ['style-nits', 'Codex']];
  /** Each row as [name, tag]; a row with no tag gives [name, null]. */
  const rowWords = (rows: Element[]) =>
    rows.map((row) => {
      const tag = row.querySelector('[data-option-tag], [data-skill-place]');
      return [tag ? row.textContent!.slice(0, row.textContent!.length - tag.textContent!.length) : row.textContent, tag?.textContent ?? null];
    });
  const openFocus = async () => {
    const focus = [...host.querySelectorAll<HTMLElement>('[data-launch-details="review"] button[aria-expanded]')].at(-1)!;
    await act(async () => focus.click());
  };

  test('the review focus tags each skill with where it comes from, repository skills first, each by name', async () => {
    reviewProfiles = MIXED_PROFILES;
    await render();
    await act(async () => q('[data-launch-row="review"] [aria-expanded]')!.click());
    await openFocus();
    const offered = rowWords([...host.querySelectorAll('[data-launch-details="review"] button[aria-pressed]')]);
    expect(offered).toEqual([['Default', null], ...SKILL_ORDER]);
  });

  test('a chosen skill shows its name and tag on the closed focus button', async () => {
    reviewProfiles = MIXED_PROFILES;
    await render();
    await act(async () => q('[data-launch-row="review"] [aria-expanded]')!.click());
    await openFocus();
    const pick = [...host.querySelectorAll<HTMLElement>('[data-launch-details="review"] button[aria-pressed]')].find((b) => b.textContent === 'security-passRepo')!;
    await act(async () => pick.click());
    const focus = [...host.querySelectorAll<HTMLElement>('[data-launch-details="review"] button[aria-expanded]')].at(-1)!;
    expect(focus.getAttribute('aria-expanded')).toBe('false');
    expect(rowWords([focus])).toEqual([['security-pass', 'Repo']]);
  });

  test('"Add a review" lists the skills left to add in the focus order, with the same tags', async () => {
    reviewProfiles = [DEFAULT_PROFILE];
    catalogSkills = [
      { id: 'skill:style-nits', name: 'style-nits', root: 'codex', origin: 'personal', from: 'codex', sourcePath: '/home/.codex/skills/style-nits/SKILL.md', enabled: false },
      { id: 'repo-skill:security-pass', name: 'security-pass', root: 'claude', origin: 'repo', from: 'repo', sourcePath: '/shop/.claude/skills/security-pass/SKILL.md', enabled: false },
      { id: 'skill:pr-review', name: 'pr-review', root: 'claude', origin: 'personal', from: 'claude', sourcePath: '/home/.claude/skills/pr-review/SKILL.md', enabled: false },
      { id: 'skill:old-review', name: 'old-review', root: 'claude', origin: 'personal', from: 'claude', sourcePath: '/home/.claude/skills/old-review/SKILL.md', enabled: true },
      { id: 'repo-skill:pr-review', name: 'pr-review', root: 'universal', origin: 'repo', from: 'repo', sourcePath: '/shop/.agents/skills/pr-review/SKILL.md', enabled: false },
    ];
    await render();
    await act(async () => q('[data-launch-row="review"] [aria-expanded]')!.click());
    await openFocus();
    const add = [...host.querySelectorAll<HTMLElement>('[data-launch-details="review"] button')].find((b) => b.textContent === 'Add a review skill')!;
    await act(async () => add.click());
    await act(async () => {
      await new Promise((r) => setTimeout(r, 0));
    });
    const dialog = document.querySelector('[role="dialog"]')!;
    const rows = [...dialog.querySelectorAll('button')].filter((b) => b.querySelector('[data-skill-place]'));
    expect(rowWords(rows)).toEqual(SKILL_ORDER);
  });

  test('a finished review shows its findings by severity and a click jumps to the most severe one', async () => {
    const opened: unknown[] = [];
    await render({
      jobs: [job({})],
      externalAnnotations: [
        { id: 'n1', source: 'agent-job1', severity: 'nit', filePath: 'a.ts', lineStart: 3 },
        { id: 'i1', source: 'agent-job1', severity: 'important', filePath: 'b.ts', lineStart: 9 },
      ],
      onOpenFinding: (f) => opened.push(f.id),
    });
    const row = q('[data-agent-job-row="done"]')!;
    expect(row.textContent).toContain('Opus 5.5 (latest)');
    expect(row.textContent).toContain('2m 14s');
    expect(q('[data-agent-job-detail]')!.textContent).toBe('1 important · 1 nit');
    await act(async () => row.click());
    expect(opened).toEqual(['i1']);
  });

  test('a running job can be cancelled and a finished one run again with the same model', async () => {
    const killed: string[] = [];
    const launched: unknown[] = [];
    await render({
      jobs: [job({ id: 'run', status: 'running', endedAt: undefined }), job({ id: 'old', effort: 'high', reviewProfileId: 'skill:security' })],
      onKillJob: (id) => killed.push(id),
      onLaunch: (p) => { launched.push(p); return null; },
    });
    await act(async () => (q('[data-agent-job-row="running"] [aria-label="Cancel"]')!).click());
    await act(async () => (q('[data-agent-job-row="done"] [aria-label="Run again"]')!).click());
    expect(killed).toEqual(['run']);
    expect(launched).toEqual([{ provider: 'claude', label: 'Code Review', model: 'opus', effort: 'high', reviewProfileId: 'skill:security' }]);
  });

  test('runs read apart: the engine whole, each run its own model and effort, and its start time in the tooltip', async () => {
    await render({ jobs: [job({ id: 'a', effort: 'low', launchLabel: 'Review: money rounding' }), job({ id: 'b', effort: 'high', reviewProfileLabel: 'Security' })] });
    const rows = [...host.querySelectorAll<HTMLElement>('[data-agent-job-row]')];
    expect(rows).toHaveLength(2);
    const engines = rows.map((row) => row.querySelector('[data-agent-job-engine]')!.textContent);
    expect(engines[0]).not.toBe(engines[1]);
    expect(engines.every((text) => text!.startsWith('Claude'))).toBe(true);
    expect(rows.every((row) => !row.querySelector('[data-agent-job-engine]')!.className.includes('truncate'))).toBe(true);
    expect(rows[0].getAttribute('title')).toContain('started');
    expect(rows.map((row) => row.querySelector('[data-agent-job-label]')!.textContent)).toEqual(expect.arrayContaining(['Review: money rounding', 'Code Review: Security']));
  });
});

