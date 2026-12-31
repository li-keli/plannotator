// @generated — DO NOT EDIT. Source: packages/shared/review-blame.ts
import { classifyForgeHost, normalizeForgeHost } from './forge-refs.ts';
import { unquoteGitPath } from "./diff-paths.ts";
import { apiArgs, encodeProject, fetchGlFileContent } from "./pr-gitlab.ts";
import { resolvePRFullStackBaseRef } from "./pr-stack.ts";
import { encodeApiFilePath, type GitlabMRMetadata, type PRDiffScope, type PRMetadata, type PRRuntime } from "./pr-types.ts";
import type { RepoInfo } from "./repo.ts";
import {
  findPatchFileEntry, readDiffSideText, resolveDiffSideSources, validateFilePath,
  type DiffType, type GitContext, type ReviewGitRuntime,
} from "./review-core.ts";
import type { WorkspaceReviewSession } from "./review-workspace.ts";

/** 旧版本中由同一提交最后修改的连续行；接口只返回展示信息，不返回邮箱和源码。 */
export interface ReviewBlameRange {
  /** 旧文件起始行，1 起算，含本行。 */
  start: number;
  /** 旧文件结束行，含本行。 */
  end: number;
  /** 最后修改这些行的完整提交 ID。 */
  sha: string;
  /** 提交作者的显示名称。 */
  author: string;
  /** 作者时间，Unix 毫秒。 */
  time: number;
  /** 提交标题。 */
  summary: string;
  /** 作者邮箱与本机当前仓库的 Git 邮箱一致时为真。 */
  mine: boolean;
  /** 能确定托管平台时提供的提交详情链接。 */
  url?: string;
  /** 可定位到该段源码的固定版本文件地址，不包含行号锚点。 */
  fileUrl?: string;
  /** 该段首行在归属提交里的行号（从 1 开始）；远程只提供基线坐标时省略。 */
  sourceStart?: number;
}

/** 两个评审服务为单次历史查询提供的当前差异与只读数据源。 */
interface ReviewBlameRequest {
  /** 页面请求的展示路径、旧行闭区间和可选快照。 */
  params: URLSearchParams;
  /** 当前评审补丁，文件白名单和重命名来源。 */
  patch: string;
  /** 读取最新快照标识，防止查询中切换版本。 */
  snapshotId: () => string;
  /** 本地命令使用评审服务的 Git 执行器。 */
  git: ReviewGitRuntime;
  /** GitLab 平台请求使用现有认证的 glab 执行器。 */
  platform: PRRuntime;
  /** 静态补丁没有可用的仓库历史。 */
  staticPatch: boolean;
  /** 普通本地评审的仓库位置和 VCS 类型。 */
  context?: GitContext;
  /** 本地仓库的托管平台与项目路径；没有远端时不生成链接。 */
  repo?: RepoInfo | null;
  /** 本地评审选中的比较模式。 */
  diffType: DiffType;
  /** 服务按文件展开规则解析的比较基线。 */
  base: string;
  /** 多仓库评审按文件定位实际子仓。 */
  workspace?: Pick<WorkspaceReviewSession, "resolveFileTarget">;
  /** 当前平台评审元数据，本地评审不传。 */
  pr?: PRMetadata;
  /** 区分平台单层补丁和本地全栈补丁。 */
  scope: PRDiffScope;
  /** 已就绪的平台评审检出目录；尚未检出时为空。 */
  prCwd?: string | null;
}

/** 从 Git 增量输出还原旧行范围和归属提交中的文件坐标，按旧行号排序。
 *
 * 同一提交只有首块带作者信息，后续块复用它。索引里尚未提交的行没有历史，不能标作 HEAD 或本人提交。
 */
function parseBlame(output: string, email: string, blob: string | undefined): ReviewBlameRange[] {
  const commits = new Map<string, ReviewBlameRange>();
  const ranges: ReviewBlameRange[] = [];
  let range: ReviewBlameRange | undefined;
  for (const line of output.split("\n")) {
    if (!range) {
      const header = /^([\da-f]{40,64}) (\d+) (\d+) (\d+)$/.exec(line);
      if (!header) continue;
      const sha = header[1]!;
      const start = Number(header[3]);
      const end = start + Number(header[4]) - 1;
      const previous = commits.get(sha);
      range = previous ? { ...previous, start, end } : { start, end, sha, author: "", time: 0, summary: "", mine: false };
      // 每个块独立记录原行号，同一提交的不同块可能因中间插入代码而偏移。
      range.sourceStart = Number(header[2]);
    } else if (line.startsWith("author ")) range.author = line.slice(7);
    else if (line.startsWith("author-mail <")) range.mine = !!email && line.slice(13, -1).toLowerCase() === email;
    else if (line.startsWith("author-time ")) range.time = Number(line.slice(12)) * 1000;
    else if (line.startsWith("summary ")) range.summary = line.slice(8);
    else if (line.startsWith("filename ")) {
      if (!/^0+$/.test(range.sha)) {
        // filename 是本次提交时的路径，不一定等于 MR 的旧路径。
        if (blob) range.fileUrl = blob + range.sha + "/" + unquoteGitPath(line.slice(9)).split("/").map(encodeURIComponent).join("/");
        commits.set(range.sha, range);
        ranges.push(range);
      }
      range = undefined;
    }
  }
  return ranges.sort((a, b) => a.start - b.start);
}

/** 读取本地旧版本指定行的提交归属及原文件链接，Git 找不到该版本时返回空结果。
 *
 * 未暂存差异的左侧是索引而非 HEAD；通过标准输入给 Git 原始索引内容，让它处理行号偏移。
 */
async function localBlame(git: ReviewGitRuntime, cwd: string | undefined, path: string, rev: string, start: number, end: number, email: string, blob: string | undefined) {
  const args = ["blame", "--incremental", "-L", `${start},${end}`];
  let stdin: string | undefined;
  if (rev === ":0") {
    const content = await readDiffSideText(git, { kind: "object", rev, path }, cwd);
    if (content === null) return [];
    stdin = content;
    args.push("--contents", "-");
  } else {
    // 比较基线可由请求指定。只把一个已解析的提交传给 blame，不能将基线当作命令参数或提交范围。
    if (rev === "HEAD" || rev === "HEAD~1" || /^[\da-f]{40,64}$/.test(rev)) {
      args.push(rev);
    } else {
      const commit = await git.runGit(["rev-parse", "--verify", "--end-of-options", `${rev}^{commit}`], { cwd });
      if (commit.exitCode !== 0) return [];
      args.push(commit.stdout.trim());
    }
  }
  const result = await git.runGit([...args, "--", path], { cwd, stdin, interaction: "forbid" });
  return result.exitCode === 0 ? parseBlame(result.stdout, email, blob) : [];
}

/** 通过 GitLab 的行区间接口读取单层 MR 旧版本，不向平台发送本机身份。
 *
 * 平台按文件顺序返回提交和对应行数组。旧版可能忽略区间；只有完整匹配原文件才从第 1 行计算并裁剪。
 */
async function gitlabBlame(platform: PRRuntime, pr: GitlabMRMetadata, path: string, rev: string, start: number, end: number, email: string) {
  const query = new URLSearchParams({ ref: rev, "range[start]": String(start), "range[end]": String(end) });
  const endpoint = `projects/${encodeProject(pr.projectPath)}/repository/files/${encodeApiFilePath(path)}/blame?${query}`;
  const result = await platform.runCommand("glab", apiArgs(pr.host, endpoint));
  if (result.exitCode !== 0) return [];
  const groups = JSON.parse(result.stdout);
  let count = 0;
  for (const { lines } of groups) {
    if (!Array.isArray(lines) || !lines.length) return [];
    count += lines.length;
  }
  const requested = end - start + 1;
  if (count < requested) return [];
  let next = start;
  if (count > requested) {
    // 超出请求长度并不能证明响应从首行开始。按同一版本的原文核对，拒绝截断或错位的结果。
    if (count < end) return [];
    const raw = await fetchGlFileContent(platform, pr, rev, path);
    if (raw === null) return [];
    const source = raw.replace(/\r?\n$/, "").split(/\r?\n/);
    if (source.length !== count) return [];
    let index = 0;
    for (const { lines } of groups) {
      for (const line of lines) if (source[index++] !== line) return [];
    }
    next = 1;
  }
  const ranges: ReviewBlameRange[] = [];
  for (const { commit, lines } of groups) {
    const first = next;
    next += lines.length;
    if (next <= start) continue;
    if (first > end) break;
    const time = Date.parse(commit.authored_date);
    if (!Number.isFinite(time) || !/^[\da-f]{40,64}$/.test(commit.id)
      || typeof commit.author_name !== "string" || typeof commit.title !== "string") return [];
    ranges.push({
      start: Math.max(first, start), end: Math.min(next - 1, end), sha: commit.id, author: commit.author_name, time,
      summary: commit.title, mine: !!email && commit.author_email?.toLowerCase() === email,
    });
  }
  return ranges;
}

/** 为当前补丁的旧行查询历史，返回两个 HTTP 服务共用的状态码与 JSON 内容。
 *
 * 只接受补丁展示路径，旧路径一律取自服务端。平台单层补丁按平台基线查找，全栈补丁按实际检出的合并基点查找。
 */
export async function handleReviewBlameRequest(request: ReviewBlameRequest) {
  const { params, git, context, pr, workspace, prCwd } = request;
  const path = params.get("path");
  const start = params.get("start") ?? "";
  const end = params.get("end") ?? "";
  const snapshot = params.get("snapshot");
  const stale = { status: 409, body: { error: "评审版本已变化" } };
  const unavailable = { status: 404, body: { error: "当前行没有可用的提交历史" } };
  if (!path || !/^[1-9]\d*$/.test(start) || !/^[1-9]\d*$/.test(end) || !Number.isSafeInteger(+end) || +start > +end) {
    return { status: 400, body: { error: "请指定文件和有效的旧行范围" } };
  }
  if (snapshot !== null && snapshot !== request.snapshotId()) return stale;
  if (request.staticPatch) return unavailable;
  const entry = findPatchFileEntry(request.patch, path);
  if (!entry?.oldPath || entry.isBinary) return unavailable;
  try {
    validateFilePath(path);
    if (entry.oldPath !== path) validateFilePath(entry.oldPath);
    let cwd = pr ? prCwd ?? undefined : context?.root ?? context?.cwd;
    let oldPath = entry.oldPath;
    let rev: string;
    if (pr && request.scope === "layer") {
      rev = pr.mergeBaseSha ?? pr.baseSha;
    } else {
      let { diffType, base } = request;
      let filePath = path;
      if (workspace) {
        const target = workspace.resolveFileTarget(path, oldPath);
        ({ cwd, diffType, defaultBranch: base, filePath } = target);
        oldPath = target.oldPath ?? filePath;
      } else if (pr) {
        if (!cwd || !pr.defaultBranch) return unavailable;
        const ref = await resolvePRFullStackBaseRef(git, pr.defaultBranch, cwd);
        if (!ref) return unavailable;
        base = ref;
        diffType = "merge-base";
      } else if (!context || (context.vcsType && context.vcsType !== "git")) return unavailable;
      const sources = await resolveDiffSideSources(git, diffType, base, filePath, oldPath, cwd);
      if (sources?.old?.kind !== "object") return unavailable;
      cwd = sources.cwd;
      rev = sources.old.rev;
      oldPath = sources.old.path;
    }

    // 邮箱仅在服务端进行比较；不把 Git 输出、平台原始对象或命令错误返回浏览器。
    const identity = await git.runGit(["config", "--get", "user.email"], { cwd });
    const email = identity.stdout.trim().toLowerCase();
    const repo = request.repo;
    // 本地远端可能是 SSH 别名，页面链接使用托管平台的 Web 域名。
    const host = normalizeForgeHost(repo?.host);
    const forge = host && classifyForgeHost(host);
    const link = pr?.platform === "gitlab" ? `https://${pr.host}/${pr.projectPath}/-/commit/`
      : pr?.platform === "github" ? `https://${pr.host}/${pr.owner}/${pr.repo}/commit/`
      : forge === "github" ? `https://${host}/${repo!.display}/commit/`
      : forge === "gitlab" ? `https://${host}/${repo!.display}/-/commit/` : undefined;
    const blob = link?.replace(/\/commit\/$/, "/blob/");
    let ranges = pr && !cwd ? [] : await localBlame(git, cwd, oldPath, rev, +start, +end, email, blob);
    if (!ranges.length && pr?.platform === "gitlab" && request.scope === "layer") {
      ranges = await gitlabBlame(request.platform, pr, oldPath, rev, +start, +end, email);
      // GitLab Blame API 不返回归属提交里的原始坐标，只能使用查询时的固定基线和旧文件路径。
      const fileUrl = blob + rev + "/" + oldPath.split("/").map(encodeURIComponent).join("/");
      for (const range of ranges) range.fileUrl = fileUrl;
    }
    if (snapshot !== null && snapshot !== request.snapshotId()) return stale;
    if (!ranges.length) return unavailable;
    if (link) for (const range of ranges) range.url = link + range.sha;
    return { status: 200, body: { ranges } };
  } catch {
    // 路径越界、检出已被释放或平台响应不可读时，都不能展示错误归属。
    return unavailable;
  }
}
