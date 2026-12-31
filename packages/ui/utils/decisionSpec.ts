/**
 * Pure state→spec mapping for the unified header decision control.
 *
 * No React, no DOM, no imports — this is what keeps the state matrix testable
 * in the plain `bun test` lane and keeps "both apps and both states are data,
 * not forked components" true. `DecisionControl.tsx` renders whatever this
 * returns; the apps translate ids into handlers.
 *
 * NOT host-supported surface: like ActionMenu/ConfirmDialog, this module is
 * app-shared chrome and is deliberately absent from the README supported-import
 * list and the strict-consumer tsconfig.
 *
 * Labels, subtitles and confirm strings are the approved prototype's
 * (DESIGN_final-proposal.html `spec()`), authoritative over any older branch
 * or mock copy — except where a later maintainer ruling supersedes it: the
 * non-gate empty menu carries ONE composer ("Send a note…"), and no
 * user-facing string uses an em dash.
 */

export type DecisionActionId =
  | 'primary'              // the left segment
  | 'note-with-approval'   // "Approve with a note…" (approval flows only)
  | 'request-changes'      // "Request changes…"
  | 'note-with-feedback'   // "Send with a note…"
  | 'approve-with-notes'   // review + gate-annotate; capability-gated
  | 'discard-and-finish';  // "Done/Approve, discard n annotations…"

/**
 * Rows only one host offers, so the other hosts' handler maps stay as they
 * are (`DecisionControlProps.handlers` takes them optionally).
 * `decide-in-host`: plan review in Claude Code, "Decide in Claude Code
 * instead" (`DecisionPlanInput.hostDialogApproval`).
 */
export type DecisionExtraActionId = 'decide-in-host';

export type DecisionTone = 'success' | 'primary' | 'neutral' | 'destructive';

export interface DecisionPrimary {
  id: 'primary';
  label: string;            // 'Done' | 'Approve' | 'Send Feedback' | 'Post Comments'
  shortLabel?: string;      // 'Send' — the lg-breakpoint label
  mobileLabel?: string;     // compact/touch row label
  title: string;            // tooltip / aria description
  tone: Exclude<DecisionTone, 'destructive'>;
  icon?: 'check' | 'send';
  /**
   * Platform self-approval (PR6, §3.4): rendered dimmed but NOT disabled.
   * The reason surfaces through the shared Tooltip + aria-describedby (the
   * native title is deliberately dropped when muted, pinned by test), and
   * every invocation path (click, Mod+Enter, compact row) is a no-op. The
   * caret stays live so the menu's non-approve paths remain reachable.
   */
  muted?: boolean;
}

export interface DecisionComposer {
  title: string;            // popover back-button title, e.g. 'Send with a note'
  actionLabel: string;      // the composer's own button, e.g. 'Send feedback with note'
  tone: Exclude<DecisionTone, 'destructive'>;
  icon?: 'check' | 'send';
  placeholder: string;      // 'Add a note...'
}

export interface DecisionConfirm {
  title: string;
  message: string;
  confirmText: string;
}

export interface DecisionMenuItem {
  id: Exclude<DecisionActionId, 'primary'> | DecisionExtraActionId;
  label: string;
  subtitle: string;
  tone: DecisionTone;
  /** `handover`: the arrow the product uses for going elsewhere (LaunchDialog, the Inbox announcement). */
  icon?: 'check' | 'send' | 'handover';
  dividerBefore?: boolean;
  composer?: DecisionComposer;   // present ⇒ the item morphs the popover
  confirm?: DecisionConfirm;     // present ⇒ the item raises one confirm
  /**
   * Platform self-approval (PR6, §3.4): the row renders disabled with the
   * reason in its subtitle. Muted rather than removed, so the menu still
   * documents the path and no state is a dead end (the non-approve rows
   * stay live).
   */
  muted?: boolean;
}

export interface DecisionSpec {
  primary: DecisionPrimary;
  items: DecisionMenuItem[];
}

export interface DecisionSpecInput {
  app: 'annotate' | 'review' | 'plan';
  /** Annotate: `gate`. Review and plan: ignored — their primary decision IS approval. */
  gate: boolean;
  /** The annotation count interpolated into the menu's discard and note copy (never the primary label). */
  count: number;
  /**
   * Whether there is anything to send. Deliberately separate from `count`:
   * annotate counts direct edits / saved-file changes / attachments as
   * feedback with count 0 (`hasFeedbackContent` in the annotate app).
   */
  hasFeedback: boolean;
  /** Does the runtime deliver feedback on approve? Gates every approve-carrying item. */
  approvalNotesSupported: boolean;
  /**
   * PR6 (§3.4): presence selects the platform (PR/MR destination) arm — the
   * same DecisionSpec shape with NO composer and NO confirm items, ever:
   * every platform action opens the existing ReviewSubmissionDialog, whose
   * own general-comment textarea is the only note field on that side (a
   * second composer would double-post via buildFileScopedBody).
   * `approvalNotesSupported` is deliberately ignored by this arm — the
   * platform posts to the forge API natively — so approve-carrying items
   * gate only on `selfAuthored`, muted rather than removed.
   */
  platform?: DecisionPlatformInput;
  /**
   * #1057: the plan-review arm's extra facts (only read when `app` is
   * `'plan'`). Absent means no answers, no edits, no agent switch.
   */
  plan?: DecisionPlanInput;
}

/**
 * Plan review (#1057). Plan approval is the same decision as review's, with
 * three plan-only facts: `:::question` answers (an answers-only deny reads as
 * answers, not as a rejection), direct edits (they ride the deny and, where
 * supported, the approval), and the agent an OpenCode approval hands off to.
 */
export interface DecisionPlanInput {
  /** How many of `count` are answers to the plan's questions. */
  answers: number;
  /** Direct edits ride the feedback (they are not in `count`). */
  directEdits: boolean;
  /** The only feedback is answers: the primary reads "Send answers". */
  answersOnly: boolean;
  /** Named where notes on approval would be lost ("Claude Code"). */
  agentName: string;
  /** OpenCode: the agent approval switches to, shown as "Approve → build". */
  approveTarget?: string;
  /**
   * The only feedback is file changes the reviewer already saved to disk
   * (Edit Mode on a source-backed document). Approving drops nothing, the
   * agent just isn't told, so the approve-away row says that instead of
   * "discard". The value is the confirm's sentence ("Your saved file change
   * is already on disk. The agent won't be told about it.").
   */
  savedFilesOnly?: string;
  /**
   * The host can leave the decision to its own plan dialog (Claude Code
   * shows its dialog in the terminal): one more row, "Decide in Claude Code
   * instead", which closes the review without deciding. With feedback it
   * raises the close warning first: that dialog takes no comments.
   */
  hostDialogApproval?: boolean;
}

export interface DecisionPlatformInput {
  /** Platform display name ('GitHub' / 'GitLab') — named in the self-approval tooltip. */
  label: string;
  /** The PR/MR noun ('PR' / 'MR') the short mute reason uses. */
  mrLabel: string;
  /** The viewer authored this PR/MR: approve paths mute, never disappear. */
  selfAuthored: boolean;
  /**
   * #1611: whether the platform has a real request-changes decision. `false`
   * makes the request-changes rows say they post as a comment. Absent keeps
   * the original copy, so a host that never sets it renders exactly what it
   * rendered before. When supported, a self-authored PR mutes Request changes
   * too and adds a live "Comment…" row so the empty state is never a dead end.
   */
  requestChangesSupported?: boolean;
  /**
   * `false` keeps Request changes live on a self-authored PR (GitLab accepts
   * it from the author). Absent follows `selfAuthored`.
   */
  selfRequestChangesBlocked?: boolean;
}

export const DECISION_NOTE_PLACEHOLDER = "添加备注...";

function annotationNoun(count: number): string {
  return "批注";
}

/**
 * The empty state: no feedback to send, the primary is the positive finish.
 * `approvalFlow` (gate annotate, or review) makes it `Approve`; plain annotate
 * gets `Done`.
 */
function buildEmptySpec(input: DecisionSpecInput, approvalFlow: boolean): DecisionSpec {
  // "Approve with a note…" carries a note on the approve channel, which four
  // runtimes still discard — it renders only where the advert says delivery
  // works (never an item that silently drops content). Non-gate annotate has
  // no approve channel and no positive-note item at all: the maintainer ruled
  // the old "Done with a note…" / "Request changes…" pair collapsed into the
  // single "Send a note…" below, because their only difference was framing on
  // the same /api/feedback transport.
  const positive: DecisionMenuItem | null = approvalFlow && input.approvalNotesSupported
    ? {
        id: 'note-with-approval',
        label: "批准并附言…",
        subtitle: "批准并附上一段简短说明",
        tone: 'success',
        icon: 'check',
        composer: {
          title: "批准并附言",
          actionLabel: "批准并发送附言",
          tone: 'success',
          icon: 'check',
          placeholder: DECISION_NOTE_PLACEHOLDER,
        },
      }
    : null;

  const requestChanges: DecisionMenuItem = approvalFlow
    ? {
        id: 'request-changes',
        // Frozen copy (maintainer-approved): 'Request changes…'.
        label: "要求修改…",
        subtitle: "撰写总体反馈，作为修改请求发送",
        tone: 'primary',
        icon: 'send',
        dividerBefore: positive !== null,
        composer: {
          title: "要求修改",
          actionLabel: "作为反馈发送",
          tone: 'primary',
          icon: 'send',
          placeholder: DECISION_NOTE_PLACEHOLDER,
        },
      }
    : {
        // Maintainer ruling (empty-menu collapse): the one non-gate composer.
        // Same id and route as the old change request (plain /api/feedback,
        // no approval framing) — only the copy is new. Free prose, NOT frozen.
        id: 'request-changes',
        label: "发送附言…",
        subtitle: "撰写附言并作为反馈发送",
        tone: 'primary',
        icon: 'send',
        dividerBefore: false,
        composer: {
          title: "发送附言",
          actionLabel: "作为反馈发送",
          tone: 'primary',
          icon: 'send',
          placeholder: DECISION_NOTE_PLACEHOLDER,
        },
      };

  return {
    primary: approvalFlow
      ? {
          id: 'primary',
          // Frozen copy (maintainer-approved): 'Approve'.
          label: "批准",
          title: "批准：不要求修改",
          tone: 'success',
          icon: 'check',
        }
      : {
          id: 'primary',
          // Frozen copy (maintainer-approved): 'Done'.
          label: "完成",
          title: "完成：记录你已审阅且无反馈",
          // Maintainer ruling (post-demo): Done without a gate is a positive
          // finish, NOT an approval — no success tone, no check icon, so it
          // can never be mistaken for the gate/review Approve.
          tone: 'neutral',
        },
    items: positive ? [positive, requestChanges] : [requestChanges],
  };
}

/**
 * The feedback state: something to send, the primary is `Send Feedback`.
 * Identical across apps; only the discard item's verb follows the flow.
 */
function buildFeedbackSpec(input: DecisionSpecInput, approvalFlow: boolean): DecisionSpec {
  const { count } = input;
  const noun = annotationNoun(count);

  const items: DecisionMenuItem[] = [
    {
      id: 'note-with-feedback',
      label: "附言发送…",
      subtitle:
        count > 0
          ? `在你的 ${count} ${noun} 之外补充总体说明`
          : "在你的反馈之外补充总体说明",
      tone: 'primary',
      icon: 'send',
      composer: {
        title: "附言发送",
        actionLabel: "发送反馈及附言",
        tone: 'primary',
        icon: 'send',
        placeholder: DECISION_NOTE_PLACEHOLDER,
      },
    },
  ];

  // The divider separates "send" alternates from "approve away" alternates —
  // it sits before whichever approve-flavoured item comes first.
  let dividerPending = true;

  // Capability-gated only (F2 ruling, maintainer-confirmed): at count 0 the feedback is direct edits / saved-file
  // changes / attachments, and a capable approve transport delivers those too,
  // so the item stays offered with zero-form copy — no "0 annotations"
  // language. Subtitles are free prose, NOT frozen.
  if (approvalFlow && input.approvalNotesSupported) {
    items.push({
      id: 'approve-with-notes',
      // Frozen copy (maintainer-approved): 'Approve with notes'.
      label: "批准并附注",
      subtitle:
        count > 0
          ? `批准，并将你的 ${count} ${noun} 作为非强制性建议一并发送`
          : "批准，并将你的编辑和附件作为非强制性建议一并发送",
      tone: 'success',
      icon: 'check',
      dividerBefore: dividerPending,
    });
    dividerPending = false;
  }

  // Destructive by definition — it throws the annotations away — so it always
  // carries the one confirm the new model keeps. With count 0 there is nothing
  // to discard and the item is omitted.
  if (count > 0) {
    items.push({
      id: 'discard-and-finish',
      label: approvalFlow
        ? `批准并舍弃 ${count} ${noun}…`
        : `完成并舍弃 ${count} ${noun}…`,
      subtitle: "将要求确认，批注不会发送",
      tone: 'destructive',
      icon: 'check',
      dividerBefore: dividerPending,
      // L5: neutral wording — the count can include findings from other
      // tools, and the non-gate record still carries any direct edits.
      // Free prose, NOT frozen.
      confirm: approvalFlow
        ? {
            title: `舍弃 ${count} ${noun} 并批准？`,
            message:
              "这些批注都属于修改请求，包括来自其他工具的批注。舍弃批注并批准即表示告知智能体无需修改。",
            // Frozen copy (maintainer-approved): 'Discard & approve'.
            confirmText: 'Discard & approve',
          }
        : {
            title: `舍弃 ${count} ${noun} 并完成？`,
            message:
              "这些批注都属于修改请求，包括来自其他工具的批注。舍弃批注并完成将发送肯定的审阅记录，直接编辑的内容仍会一并发送。",
            // Frozen copy (maintainer-approved): 'Discard & finish'.
            confirmText: 'Discard & finish',
          },
    });
  }

  return {
    primary: {
      id: 'primary',
      // Frozen copy (maintainer-approved): 'Send Feedback'.
      label: "发送反馈",
      shortLabel: "发送",
      mobileLabel: "发送反馈",
      title: "向智能体发送反馈",
      tone: 'primary',
      icon: 'send',
    },
    items,
  };
}

/**
 * The platform (PR) arm — PR6, §3.4, per the approved DESIGN_header-pr-mode
 * mock. Reuses the agent ids so the handler Record stays closed, but every
 * item is composer-less and confirm-less: labels tell the reviewer which mode
 * the ReviewSubmissionDialog opens in, nothing more. `discard-and-finish` is
 * never emitted — the dialog owns what happens to unsent annotations.
 */
function buildPlatformSpec(input: DecisionSpecInput, platform: DecisionPlatformInput): DecisionSpec {
  const { selfAuthored } = platform;
  const noun = platform.mrLabel === 'MR' ? "合并请求" : "拉取请求";
  // Frozen copy (maintainer-approved): the self-approval mute reason.
  const selfReason = `你无法在 ${platform.label} 上批准自己的 ${noun}。`;
  const selfReasonShort = `你无法批准自己的 ${platform.mrLabel}`;
  const requestChangesUnsupported = platform.requestChangesSupported === false;
  // GitHub refuses REQUEST_CHANGES on your own PR, exactly like APPROVE.
  const requestChangesMuted = selfAuthored
    && platform.requestChangesSupported === true
    && platform.selfRequestChangesBlocked !== false;
  const selfRequestChangesShort = `你无法对自己的 ${platform.mrLabel} 要求修改`;
  const postsAsComment = `将作为评论发布；${platform.label} 不支持“要求修改”审阅方式`;

  if (!input.hasFeedback) {
    return {
      primary: {
        id: 'primary',
        // Frozen copy (maintainer-approved): 'Approve'.
        label: "批准",
        title: selfAuthored ? selfReason : "批准：无需修改",
        tone: 'success',
        icon: 'check',
        ...(selfAuthored ? { muted: true } : {}),
      },
      items: [
        {
          id: 'note-with-approval',
          // Approved design (PR6 detail confirmed): the empty-state platform
          // menu is "Approve with a comment…" + "Request changes…".
          label: "批准并附上评论…",
          subtitle: selfAuthored
            ? selfReasonShort
            : "打开提交对话框，评论将随审阅正文一并提交",
          tone: 'success',
          icon: 'check',
          ...(selfAuthored ? { muted: true } : {}),
        },
        {
          id: 'request-changes',
          // Frozen copy (maintainer-approved): 'Request changes…'.
          label: "要求修改…",
          subtitle: requestChangesMuted
            ? selfRequestChangesShort
            : requestChangesUnsupported
              ? postsAsComment
              : "通过对话框提交总体反馈，不含行内评论",
          tone: 'primary',
          icon: 'send',
          dividerBefore: true,
          ...(requestChangesMuted ? { muted: true } : {}),
        },
        // With Request changes muted on your own PR, a neutral comment is the
        // live path (the empty state is never a dead end).
        ...(requestChangesMuted
          ? [{
              id: 'note-with-feedback' as const,
              label: "评论…",
              subtitle: "通过对话框将总体反馈作为中立评论提交",
              tone: 'primary' as const,
              icon: 'send' as const,
            }]
          : []),
      ],
    };
  }

  return {
    primary: {
      id: 'primary',
      // Frozen copy (maintainer-approved): 'Post Comments'.
      label: "发布评论",
      shortLabel: "发布",
      mobileLabel: "发布评论",
      title: `将审阅发布到 ${platform.label}`,
      tone: 'primary',
      icon: 'send',
    },
    items: [
      {
        id: 'approve-with-notes',
        label: "批准并附上评论…",
        subtitle: selfAuthored ? selfReasonShort : "以批准模式打开提交对话框",
        tone: 'success',
        icon: 'check',
        ...(selfAuthored ? { muted: true } : {}),
      },
      {
        id: 'note-with-feedback',
        label: "发布评论，然后…",
        subtitle: requestChangesUnsupported
          ? postsAsComment
          : requestChangesMuted
            ? `将作为中立评论发布；你无法对自己的 ${platform.mrLabel} 要求修改`
            : "在对话框中选择要求修改或保持中立",
        tone: 'primary',
        icon: 'send',
        dividerBefore: true,
      },
    ],
  };
}

/** Frozen label (owner-approved mock): the plan primary when only answers are ready. */
const SEND_ANSWERS = "发送回答";
/** The longest agent name the Approve primary carries before it is cut. */
const APPROVE_TARGET_MAX = 24;

function approveTargetSuffix(target: string | undefined): string {
  const name = target?.trim();
  if (!name) return '';
  const cut = name.length > APPROVE_TARGET_MAX ? `${name.slice(0, APPROVE_TARGET_MAX - 1)}…` : name;
  return ` → ${cut}`;
}

/**
 * What the plan feedback is, in the reviewer's words: `2 answers`,
 * `3 annotations`, `1 answer and 2 annotations`, `direct edits`. Mirrors the
 * editor's describeFeedbackLoss so the menu and the close warnings agree;
 * duplicated here because this module imports nothing.
 */
function planFeedbackPhrase(count: number, plan: DecisionPlanInput): { text: string; plural: boolean } {
  const answers = Math.min(Math.max(plan.answers, 0), Math.max(count, 0));
  const others = Math.max(count, 0) - answers;
  const parts = [
    answers > 0 ? `${answers} answer${answers === 1 ? '' : 's'}` : '',
    others > 0 ? `${others} ${annotationNoun(others)}` : '',
    plan.directEdits ? 'direct edits' : '',
  ].filter(Boolean);
  if (parts.length === 0) return { text: 'feedback', plural: false };
  const text = parts.length === 1
    ? parts[0]
    : `${parts.slice(0, -1).join(', ')} 和 ${parts[parts.length - 1]}`;
  return { text, plural: parts.length > 1 || answers + others > 1 || plan.directEdits };
}

/**
 * "Decide in Claude Code instead" (`DecisionPlanInput.hostDialogApproval`):
 * not an approval. It closes the review and leaves the decision to the
 * host's own plan dialog, so it is plain (no green, no check) and last.
 */
function decideInHostItem(agentName: string, confirm?: DecisionConfirm): DecisionMenuItem {
  return {
    id: 'decide-in-host',
    label: `改在 ${agentName} 中决定`,
    subtitle: '',
    tone: 'primary',
    icon: 'handover',
    dividerBefore: true,
    ...(confirm ? { confirm } : {}),
  };
}

/**
 * The plan arm (#1057, approved proposal "plan-review-decision-control").
 * Empty: the approval-flow empty spec (Approve; "Approve with a note…" where
 * the host takes notes on approval; "Request changes…"), the Approve label
 * naming OpenCode's hand-off agent. Feedback: Send Feedback, or Send answers
 * for answers only; then the approve-away alternates, each saying what
 * happens to the feedback on THIS host: "Approve with notes" only where the
 * server advertises delivery, and "Approve, discard …" always (its subtitle
 * and confirm name the agent when that is the only way to approve).
 */
function buildPlanSpec(input: DecisionSpecInput): DecisionSpec {
  const plan: DecisionPlanInput = input.plan ?? {
    answers: 0,
    directEdits: false,
    answersOnly: false,
    agentName: "智能体",
  };
  const target = approveTargetSuffix(plan.approveTarget);

  if (!input.hasFeedback) {
    const empty = buildEmptySpec(input, true);
    return {
      primary: target ? { ...empty.primary, label: `${empty.primary.label}${target}` } : empty.primary,
      items: plan.hostDialogApproval ? [...empty.items, decideInHostItem(plan.agentName)] : empty.items,
    };
  }

  const { text: what, plural } = planFeedbackPhrase(input.count, plan);
  const sendLabel = plan.answersOnly ? SEND_ANSWERS : "发送反馈";
  const items: DecisionMenuItem[] = [
    {
      id: 'note-with-feedback',
      label: plan.answersOnly ? "发送回答并附言…" : "附言发送…",
      subtitle: `在你的 ${what} 之外补充总体说明`,
      tone: 'primary',
      icon: 'send',
      composer: {
        title: "附言发送",
        actionLabel: plan.answersOnly ? "发送回答及附言" : "发送反馈及附言",
        tone: 'primary',
        icon: 'send',
        placeholder: DECISION_NOTE_PLACEHOLDER,
      },
    },
  ];

  if (input.approvalNotesSupported) {
    items.push({
      id: 'approve-with-notes',
      // Frozen copy (maintainer-approved): 'Approve with notes'.
      label: `批准并附上建议${target}`,
      subtitle: `批准，并将你的 ${what} ${plural ? 'ride' : 'rides'} 作为非强制性建议一并发送`,
      tone: 'success',
      icon: 'check',
      dividerBefore: true,
    });
  }

  const pronoun = plural ? 'them' : 'it';
  if (plan.savedFilesOnly) {
    // Nothing is lost on approval: the changes stay on disk. Same confirm
    // (one click away from a plain Approve would hide that the agent is not
    // told), different words.
    items.push({
      id: 'discard-and-finish',
      label: "批准但不通知智能体…",
      subtitle: "已保存到磁盘，不会通知智能体。将要求确认",
      tone: 'destructive',
      icon: 'check',
      dividerBefore: !input.approvalNotesSupported,
      confirm: {
        title: "批准但不通知智能体？",
        message: plan.savedFilesOnly,
        // Frozen copy (maintainer-approved): 'Discard & approve' is the
        // discard confirm's; this one discards nothing.
        confirmText: "批准",
      },
    });
  } else items.push({
    id: 'discard-and-finish',
    label: `批准并舍弃 ${what}…`,
    subtitle: input.approvalNotesSupported
      ? "将要求确认，不会发送任何内容"
      : `${plan.agentName} 不支持在批准时附言，将要求确认`,
    tone: 'destructive',
    icon: 'check',
    dividerBefore: !input.approvalNotesSupported,
    confirm: {
      title: `舍弃 ${what} 并批准？`,
      message: input.approvalNotesSupported
        ? `批准时不附上 ${pronoun} 即表示告知智能体无需修改。`
        : `${plan.agentName} 不支持在批准时接收反馈，因此你的 ${what} 将会丢失。如要发送 ${pronoun}，请使用 ${sendLabel}。`,
      // Frozen copy (maintainer-approved): 'Discard & approve'.
      confirmText: 'Discard & approve',
    },
  });
  if (plan.hostDialogApproval) {
    // Claude Code's dialog takes no comments: the close warning the
    // annotation session's Close raises, and nothing is sent.
    items.push(decideInHostItem(plan.agentName, {
      title: "反馈不会发送",
      message: plan.savedFilesOnly ?? `关闭后，你的 ${what} 将会丢失。如要发送 ${pronoun}，请改用 ${sendLabel}。`,
      confirmText: "仍要关闭",
    }));
  }

  return {
    primary: plan.answersOnly
      ? {
          id: 'primary',
          // Frozen copy (owner-approved mock): 'Send answers'.
          label: SEND_ANSWERS,
          mobileLabel: SEND_ANSWERS,
          title: "向智能体发送回答",
          tone: 'primary',
          icon: 'send',
        }
      : {
          id: 'primary',
          // Frozen copy (maintainer-approved): 'Send Feedback'.
          label: "发送反馈",
          shortLabel: "发送",
          mobileLabel: "发送反馈",
          title: "向智能体发送反馈",
          tone: 'primary',
          icon: 'send',
        },
    items,
  };
}

export function buildDecisionSpec(input: DecisionSpecInput): DecisionSpec {
  // PR6 (§3.4): the platform destination maps onto the same spec shape with
  // no composer items; presence of the arm selects it outright.
  if (input.platform) return buildPlatformSpec(input, input.platform);
  if (input.app === 'plan') return buildPlanSpec(input);
  // Review's primary positive decision IS approval, gate flag or not.
  const approvalFlow = input.app === 'review' || input.gate;
  return input.hasFeedback
    ? buildFeedbackSpec(input, approvalFlow)
    : buildEmptySpec(input, approvalFlow);
}
