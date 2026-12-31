// @generated — DO NOT EDIT. Source: packages/shared/review-agent-gone-words.ts
/**
 * Every word a person reads when the agent that asked for a code review is
 * gone, or cannot take its decision right now (packages/shared/review-agent-gone.ts).
 * Kept in this one file because the owner approves them: change a sentence
 * here, nowhere else.
 *
 * Read by the review servers' refusal (Bun and Pi, through
 * packages/shared/review-agent-gone.ts), the review page (packages/ui/utils/sendFailure.ts,
 * packages/ui/components/SendFailureToast.tsx), and the CLI
 * (apps/hook/server/review-agent-watch.ts). The Claude Code mod imports
 * nothing outside its own folder, so its one line is a copy of
 * `REVIEW_AGENT_GONE_MOD_LOG` (apps/hook/hooks/mod/controller.ts).
 */

/** The refusal codes `/api/feedback` answers with (both servers), read by the page. */
export const AGENT_GONE_CODE = "agent_gone";
export const AGENT_AWAY_CODE = "agent_away";
export const NO_SESSION_CODE = "no_session";

/** The server's refusal `error` (410 agent_gone, 409 agent_away, 410 no_session). */
export const AGENT_GONE_REFUSAL_ERROR = "发起此次审阅的智能体已退出。未发送任何内容，你的评论已保留。";
export const AGENT_AWAY_REFUSAL_ERROR = "目前没有可接收此次审阅的智能体会话。未发送任何内容，你的评论已保留。";
export const NO_SESSION_REFUSAL_ERROR = "此次审阅没有关联的智能体会话可供发送。未发送任何内容，你的评论已保留。";

/**
 * The page's reason. Under the "Feedback not sent" / "Approval not sent"
 * toast after a refused Send, and, for the agent being gone, the notice the
 * page shows as soon as it hears it (before any Send).
 */
export const AGENT_GONE_REASON = "发起此次审阅的智能体已退出。你的评论已保留。";
export const AGENT_AWAY_REASON = "目前没有可接收此次审阅的智能体会话。你的评论已保留。";
export const NO_SESSION_REASON = "此次审阅没有关联的智能体会话可供发送。你的评论已保留。";

/** The CLI's stderr line when it ends a review whose agent is gone and whose page was closed. */
export const AGENT_GONE_CLI_LINE = "Plannotator：发起此次审阅的智能体已退出，因此审阅结束。审阅草稿已保留。";

/** The Claude Code mod's log line for a review the CLI ended that way (`<subject>` is the review's subject). */
export const REVIEW_AGENT_GONE_MOD_LOG = (subject: string): string =>
  `${subject} 的审阅结束时，没有对应的 Claude Code 会话处于打开状态。你的评论已保存为草稿；重新打开对相同变更的审阅即可恢复。`;
