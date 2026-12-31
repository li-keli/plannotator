/**
 * Re-ask (approval "inbox-reask", 2026-10-20): the person asks the agent
 * that asked for its questions still open in the thread again, together in
 * one new message, with fresh context. The agent's new message replaces the
 * old cards (`Replaces:` lines) or closes those that no longer apply
 * (`supersedes`); until then the old ones stay open.
 *
 * Pure: which sessions a Re-ask goes to, and the words around it. One note
 * per session (owner's rule 3): a thread where two sessions asked gets two.
 * Picks the person made and has not sent go with the note as answers
 * (owner's rule 2); only the rest are asked again.
 */

import type { InboxMessageWire, InboxQuestion } from '@plannotator/core/inbox-types';
import { agentName, plural } from '@plannotator/core/inbox-format';
import { isReaskNote, isWaiting, itemsOf, type ReaskTarget } from '@plannotator/core/inbox-reask';

// Which sessions a Re-ask goes to lives in core (the server's Re-ask all takes the same ones); kept here by name.
export { reaskTargets, type ReaskTarget } from '@plannotator/core/inbox-reask';

/**
 * Re-ask is offered when a question or action item waits in the thread (open,
 * or a question picked and not sent; owner, 2026-10-23: "re-ask should show
 * for even 1 question back in a thread") and some session has an open one it
 * can be asked for again. `messages`: the thread's live ones.
 */
export function reaskOffered(targets: readonly ReaskTarget[], messages?: readonly InboxMessageWire[]): boolean {
  const waiting = messages
    ? messages.reduce((n, m) => n + (m.author.kind === 'agent' ? itemsOf(m).filter(isWaiting).length : 0), 0)
    : targets.reduce((n, t) => n + t.open + t.picked, 0);
  return waiting >= 1 && targets.some((t) => t.kind === 'reask' && t.open > 0);
}

/** "Claude Code", "Claude Code and Pi", or "2 sessions" when two share a name. */
export function reaskWho(targets: readonly ReaskTarget[]): string {
  const names = targets.filter((t) => t.kind === 'reask').map((t) => t.name);
  if (names.length === 1) return names[0]!;
  if (new Set(names).size < names.length) return `${names.length} sessions`;
  return `${names.slice(0, -1).join(', ')} 和 ${names.at(-1)}`;
}

/**
 * "the open question", "the 3 open questions", "the open action item", "the 2
 * open questions and 1 action item": what a Re-ask asks about.
 */
export function reaskItems(open: number, actions: number): string {
  const questions = open - actions;
  if (actions === 0) return open === 1 ? "待解答的问题" : `${open} 个待解答的问题`;
  if (questions === 0) return actions === 1 ? "待处理的行动项" : `${actions} 个待处理的行动项`;
  return `${plural(questions, 'open question')}和${plural(actions, 'action item')}`;
}

/** The button's tooltip: what pressing it does. */
export function reaskTooltip(targets: readonly ReaskTarget[]): string {
  const open = targets.reduce((n, t) => n + t.open, 0);
  const actions = targets.reduce((n, t) => n + (t.actions ?? 0), 0);
  const picks = targets.reduce((n, t) => n + t.picked, 0);
  const several = targets.filter((t) => t.kind === 'reask').length > 1;
  const pickWords = picks > 0 ? ` 你的${plural(picks, 'pick')}也${"是"}一并发送。` : '';
  // One open question or action item: singular words, nothing to put "together".
  if (open === 1) {
    const item = actions === 1 ? "待处理的行动项" : "待解答的问题";
    return `请 ${reaskWho(targets)} 结合最新上下文重新询问${item}。如果不再适用，该项将关闭；在此之前，它会在这里保持待处理状态。${pickWords}`;
  }
  if (actions > 0) {
    const items = reaskItems(open, actions).replace(/^the /, several ? 'their ' : 'the ');
    return `请 ${reaskWho(targets)} 结合最新上下文${several ? 'each together in one message' : 'together in one message'}重新询问${items}。不再适用的项目将关闭；在此之前，它们会在这里保持待处理状态。${pickWords}`;
  }
  const what = `结合最新上下文${several ? 'each together in one message' : 'together in one message'}重新询问${several ? 'their' : 'the'} ${open} 个待解答的问题`;
  return `请 ${reaskWho(targets)} 询问${what}。不再适用的问题将关闭；在此之前，它们会在这里保持待处理状态。${pickWords}`;
}

/** The note's line in the thread. `picks`: answers that went with it; `actions`: how many of `asked` are action items. */
export function reaskNoteSentence(agent: string, asked: number, picks: number, actions = 0): string {
  if (actions > 0) {
    const items = reaskItems(asked, actions);
    const line =
      asked === 1
        ? `你已请 ${agent} 重新询问${items}。在重新询问之前，该项会在这里保持待处理状态。`
        : `你已请 ${agent} 在一条消息中重新询问${items}。在重新询问之前，这些项目会在这里保持待处理状态。`;
    return picks > 0 ? `${line} 你的${plural(picks, 'pick')}也已一并发送。` : line;
  }
  const head =
    asked === 1
      ? `你已请 ${agent} 重新询问待解答的问题。在重新询问之前，该问题会在这里保持待处理状态。`
      : `你已请 ${agent} 在一条消息中重新询问 ${asked} 个待解答的问题。在重新询问之前，这些问题会在这里保持待处理状态。`;
  return picks > 0 ? `${head} 你的${plural(picks, 'pick')}也已一并发送。` : head;
}

/**
 * The note a question was last asked again in, while it is still open.
 * `messageId`: the message that holds the question (not the question's own
 * `message_id`, which a record may lack).
 */
export function reaskedIn(
  messages: readonly InboxMessageWire[],
  messageId: string,
  question: Pick<InboxQuestion, 'key' | 'state'>,
): InboxMessageWire | null {
  if (question.state !== 'open') return null;
  const id = `${messageId}/${question.key}`;
  return [...messages].reverse().find((m) => isReaskNote(m) && (m.reask ?? []).includes(id)) ?? null;
}

/** Who a Re-ask note went to: the agent of the message it answers, else `fallback` (the thread's asker). */
export function reaskNoteAgent(answered: InboxMessageWire['author'] | undefined, fallback: string): string {
  return answered?.kind === 'agent' ? agentName(answered) : fallback;
}
