/** An id the store writes in a refusal, for agents: a question or action item's key, or a record's own id. */
const ID = String.raw`(?:[qa]-[0-9a-f]{8}(?:-\d{1,3})?|[a-z]{2,6}_[0-9A-Z]{20,})`;
const NAMES_AN_ID = new RegExp(String.raw`\b${ID}`);
const NOT_FOUND = new RegExp(String.raw`^No ([a-z][a-z -]*?) \S*${ID}`);

/** What the person reads for a refusal whose own words name an id, by its code. `{it}`: the question or action item. */
const PLAIN: Record<string, string> = {
  question_superseded: "{it}已不再适用。",
  question_already_sent: "{it}已回答。",
  question_revision_conflict: "{it}在你打开后发生了变更。",
  action_closed: "{it}已不再适用。",
  action_already_sent: "{it}已发送给智能体。",
  ask_damaged: "此对话已损坏，已被搁置。你的问题未保存。请重新提问以开始新对话。",
  artifact_removed: "该产物已被永久移除。",
  card_moved: "该卡片已交给另一台计算机上的智能体。未做任何更改。",
  name_taken: "该名称已被另一个项目占用。未做任何更改。",
  already_combining: "其中一个讨论串已在合并中。",
  combine_not_found: "该合并任务已不存在。",
  not_a_swarm: "该讨论串不是智能体群组。",
  swarm_off: "该讨论串中的智能体群组已停用。",
};

/**
 * A refusal as the person reads it: its own words, unless they name an id. Then its plain words (`asked`: the question
 * or action item's own, when the window has them), else `fallback`. By the code and the words alone, which every
 * version of a linked computer sends.
 */
export function refusalWords(code: string, words: string, fallback: string, asked?: string): string {
  if (!NAMES_AN_ID.test(words)) return words;
  const gone = NOT_FOUND.exec(words);
  const plain = gone ? "{it}已不存在。" : code === 'action_closed' && words.includes(' is closed:') ? "{it}已完成。" : Object.hasOwn(PLAIN, code) ? PLAIN[code]! : fallback;
  const it = asked ? `“${asked}”` : `该${gone ? gone[1] : code.startsWith('action_') ? 'action item' : 'question'}`;
  return plain.replace('{it}', () => it);
}
