/**
 * The reply box's default words: the Inbox's own, character for character, so the Inbox passes no `words` and draws
 * exactly what it draws today. Each comes from the Inbox file named beside it. A host overrides any of them with
 * `words?: Partial<ReplyBoxWords>`. Frozen: a host cannot change everyone's defaults.
 */
import { plural } from '@plannotator/core/inbox-format';
import type { ReplyBoxWords } from './types';

export const REPLY_BOX_WORDS: Readonly<ReplyBoxWords> = Object.freeze({
  // components/reply/ReplyBox.tsx
  closeTip: "关闭 (Esc)。输入的内容将保留为草稿。",
  closeLabel: "关闭回复框（保留草稿）",
  replyTo: (names: string) => `回复 ${names}`,
  destination: "你的回复",
  send: "发送",
  skillsTip: "技能（也可在回复中输入 /）",
  skillsLabel: "技能",
  noSkills: "未安装任何技能",
  filesCount: (count: number) => `${count} files`,
  filesCountLabel: (count: number) => `已附加 ${count} 个文件。点击查看`,
  discardTip: "丢弃此草稿",
  discardLabel: "丢弃草稿",
  discardMineTip: "丢弃你输入的内容，保留另一窗口中的草稿",
  discardMineLabel: "丢弃我输入的内容",
  dropToAttach: "松开即可添加附件",
  skipped: (count: number) => `发送时将跳过 ${plural(count, 'question')}。`,
  // sendFailure.ts
  sendFailed: "回复未发送。请重新发送以重试。",
  uploading: "请等待文件上传完成。",
  // components/ReplyRecipient.tsx
  recipientTo: 'to',
  recipientEnded: 'ended',
  recipientReader: "未唤醒",
  recipientOld: "更新",
  recipientCount: (count: number) => `${count} agents`,
  recipientChange: (names: string, ended: boolean, noun: 'reply' | 'message') => `收件人：${names}${ended ? ', ended' : ''}。更改此${noun}的收件人`,
  recipientList: (noun: 'reply' | 'message') => `此${noun}的收件人`,
  recipientStartLabel: (label: string, project: string) => `${project}中的 ${label}`,
  recipientStartIn: (project: string) => `在 ${project} 中`,
  recipientStartsLater: "恢复后启动",
  recipientRemoveButton: "移除",
  recipientRemove: (name: string) => `从此讨论串中移除 ${name}`,
  recipientAlso: (name: string) => `同时发送给 ${name}`,
  recipientTagAnother: "提及其他智能体",
  recipientAddHead: "添加智能体",
  recipientHandTo: "移交给",
  recipientHandOffTo: "移交给",
  recipientHandOff: "移交",
  recipientHandOffThread: "移交此讨论串",
  recipientEndedFold: (count: number) => `${count} ended`,
  recipientHeld: (name: string) => `仍然发送：${name} 只有在恢复后才能收到此消息。`,
  // agents/AgentsSection.tsx (the sidebar agent row's ⋯ and its Rename…)
  recipientOptions: (name: string) => `${name} options`,
  recipientRename: "重命名…",
  // tags.ts agentName
  recipientUnknownAgent: "某个智能体",
  // tags.ts namesList
  listJoin: ', ',
  listJoinLast: ' and ',
  // components/ComposerFieldBase.tsx
  tagsNone: "没有可提及的智能体：目前没有智能体在线，也没有智能体读取收件箱。",
  tagsCount: (count: number) => `${count} ${count === 1 ? 'agent' : 'agents'}`,
} satisfies ReplyBoxWords);
