import type { SpaceFileKind } from "./marks";
import type { SpaceStepStatus } from "./types";

/** Every word the space panel draws itself; a host passes its own through `labels`. */
export interface SpaceLabels {
  readonly keyDecisions: string;
  readonly progress: string;
  readonly goal: string;
  readonly untitled: string;
  /** Read out for each step's icon; needs_you and blocked are also shown before the step's note. */
  readonly stepStatus: Readonly<Record<SpaceStepStatus, string>>;
  readonly dropped: (count: number) => string;
  readonly andMore: (first: string, more: number) => string;
  readonly people: string;
  readonly morePeople: (count: number) => string;
  readonly online: string;
  readonly offline: string;
  readonly workingOn: (step: string) => string;
  readonly quietFor: (minutes: number) => string;
  readonly closeTab: (tab: string) => string;
  /** Read after a tab's name while an agent works on its document. */
  readonly liveTab: string;
  readonly thread: string;
  readonly decisions: string;
  /** "1 question for you": a list draws as separate runs of text. */
  readonly questions: (count: number, forYou: boolean) => string | readonly string[];
  /** Between the questions and "10 new". */
  readonly separator: string;
  readonly decisionCount: (count: number, today: number) => string | readonly string[];
  readonly keyFiles: string;
  readonly artifacts: string;
  readonly links: string;
  readonly showAll: (count: number) => string;
  readonly openComments: (count: number) => string;
  /** The word on an artifact with no picture. */
  readonly fileKinds: Readonly<Record<SpaceFileKind, string>>;
  readonly linkMenu: (link: string) => string;
  readonly copyLink: string;
  readonly removeLink: string;
  /** Adding or removing a link failed with no reason given. */
  readonly linkFailed: string;
  readonly addLink: string;
  readonly addLinkHelp: string;
  readonly all: string;
  readonly questionsFilter: string;
  readonly noQuestions: string;
  readonly nothingYet: string;
  readonly noDecisions: string;
  readonly turnedDown: (option: string) => string;
  readonly loadingEarlier: string;
  /** The line above the first item the reader has not seen. */
  readonly newMarker: string;
  readonly writeToEveryone: string;
  readonly send: string;
  readonly question: string;
  readonly questionForYou: string;
  /** The name of the All / Questions / Decisions choice. */
  readonly threadFilter: string;
  /** A send that failed without saying why. */
  readonly notSent: string;
  readonly earlierFailed: string;
  readonly tryAgain: string;
  /** After the asker's pick among a question's choices. */
  readonly recommended: string;
  /** A video attachment's name, read out. */
  readonly videoAttachment: (name: string) => string;
}

const count = new Intl.NumberFormat();

export const defaultSpaceLabels: SpaceLabels = {
  keyDecisions: "关键决策",
  progress: "进度",
  goal: "Goal:",
  untitled: "未命名",
  stepStatus: {
    todo: "待办",
    doing: "进行中",
    done: "完成",
    needs_you: "需要你处理",
    blocked: "已阻止",
    dropped: "已放弃",
  },
  dropped: (count) => `${String(count)} dropped`,
  andMore: (first, more) => `${first}，另有 ${String(more)} 项`,
  people: "成员及其智能体",
  morePeople: (count) => `另有 ${String(count)} 人`,
  online: "在线",
  offline: "离线",
  workingOn: (step) => `正在处理 ${step}`,
  quietFor: (minutes) =>
    minutes < 60 ? `已静默 ${String(minutes)} 分钟` : `已静默 ${String(Math.floor(minutes / 60))} 小时`,
  closeTab: (tab) => `关闭${tab}`,
  liveTab: "有智能体正在处理",
  thread: "讨论串",
  decisions: "决策",
  questions: (n, forYou) => {
    const asked = `${count.format(n)} ${n === 1 ? "question" : "questions"}`;

    return forYou ? [asked, " 待你回答"] : asked;
  },
  separator: "· ",
  decisionCount: (n, today) => (today > 0 ? [count.format(n), ` · 今日新增 ${count.format(today)} 项`] : count.format(n)),
  keyFiles: "关键文件",
  artifacts: "产物",
  links: "链接",
  showAll: (n) => `显示全部 ${String(n)} 项`,
  openComments: (n) => `${String(n)} 条未解决的${"评论"}`,
  fileKinds: { markdown: "Markdown", html: "HTML", code: "Code", image: "图片", video: "视频", pdf: "PDF", other: "文件" },
  linkMenu: (link) => `${link} 的更多操作`,
  copyLink: "复制链接",
  removeLink: "移除链接",
  linkFailed: "操作失败，请重试。",
  addLink: "添加链接",
  addLinkHelp: "添加拉取请求、议题或工单的链接",
  all: "全部",
  questionsFilter: "问题",
  noQuestions: "暂无问题。",
  nothingYet: "这里暂无内容。",
  noDecisions: "暂无关键决策。",
  turnedDown: (option) => `已拒绝：${option}`,
  loadingEarlier: "正在加载更早的消息",
  newMarker: "新建",
  writeToEveryone: "向此计划的所有参与者发送消息",
  send: "发送",
  question: "问题",
  questionForYou: "有个问题想问你",
  threadFilter: "将",
  notSent: "未发送，请重试。",
  earlierFailed: "无法加载更早的消息。",
  tryAgain: "重试",
  recommended: "(recommended)",
  videoAttachment: (name) => `${name}, video`,
};

export type SpaceLabelsInput = Partial<Omit<SpaceLabels, "stepStatus" | "fileKinds">> & {
  readonly stepStatus?: Partial<Record<SpaceStepStatus, string>> | undefined;
  readonly fileKinds?: Partial<Record<SpaceFileKind, string>> | undefined;
};

const defined = <T extends object>(values: T | undefined) =>
  Object.fromEntries(Object.entries(values ?? {}).filter(([, value]) => value !== undefined)) as Partial<T>;

export const spaceLabels = (labels: SpaceLabelsInput | undefined): SpaceLabels =>
  labels === undefined
    ? defaultSpaceLabels
    : {
        ...defaultSpaceLabels,
        ...defined(labels),
        stepStatus: { ...defaultSpaceLabels.stepStatus, ...defined(labels.stepStatus) },
        fileKinds: { ...defaultSpaceLabels.fileKinds, ...defined(labels.fileKinds) },
      };
