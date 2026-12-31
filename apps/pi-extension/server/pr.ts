/**
 * PR/MR provider for Node.js runtime.
 * Node.js PRRuntime + bound dispatch functions from shared pr-provider.
 */

import { spawn } from "node:child_process";
import { StringDecoder } from "node:string_decoder";
import { refRunnerKill } from "../generated/ref-cards.ts";
import { forgeCliSpawn } from "../generated/cli-lookup.ts";
import { loadConfig, resolveForgejoToken } from "../generated/config.ts";

import {
	isNotFoundCommandFailure,
	type PRMetadata,
	type PRRef,
	type PRReviewFileComment,
	type PRReviewFileLevelComment,
	type PRReviewAction,
	type PRReviewSubmissionResult,
	type PRRuntime,
	type PRStackTree,
	type PRListItem,
	parsePRUrl as parsePRUrlCore,
	parseFileLevelComments as parseFileLevelCommentsCore,
	parsePRReviewAction as parsePRReviewActionCore,
} from "../generated/pr-types.ts";
import {
	checkAuth as checkAuthCore,
	fetchPRContext as fetchPRContextCore,
	fetchPR as fetchPRCore,
	fetchPRFileContent as fetchPRFileContentCore,
	fetchPRFileBytes as fetchPRFileBytesCore,
	fetchPRTree as fetchPRTreeCore,
	fetchPRViewedFiles as fetchPRViewedFilesCore,
	fetchPRStack as fetchPRStackCore,
	fetchPRList as fetchPRListCore,
	getUser as getUserCore,
	markPRFilesViewed as markPRFilesViewedCore,
	submitPRReview as submitPRReviewCore,
} from "../generated/pr-provider.ts";

const nodeCommandRuntime: PRRuntime = {
	async runCommand(cmd, args, options) {
		const signal = options?.signal;
		// With a signal, its own process group (POSIX), so an abort also ends what the command started.
		const group = !!signal && process.platform !== "win32";
		return new Promise((resolve, reject) => {
			// options.env is added to (never replacing) the environment: another gh account's token (#2157). gh / glab
			// by absolute path, also from a folder this process's PATH lacks (packages/shared/cli-lookup.ts).
			const spawnAs = forgeCliSpawn(cmd, { ...process.env, ...options?.env });
			const proc = spawn(spawnAs.command, args, {
				stdio: ["ignore", "pipe", "pipe"],
				windowsHide: true,
				env: spawnAs.env,
				...(group ? { detached: true } : {}),
			});
			const stop = () =>
				refRunnerKill((sig) => {
					if (group && proc.pid) process.kill(-proc.pid, sig);
					else proc.kill(sig);
				});
			if (signal?.aborted) stop();
			else signal?.addEventListener("abort", stop, { once: true });
			const done = () => signal?.removeEventListener("abort", stop);
			let stdout = "";
			let stderr = "";
			// A decoder per stream keeps a UTF-8 character split across two chunks whole.
			const outText = new StringDecoder("utf8");
			const errText = new StringDecoder("utf8");
			proc.stdout?.on("data", (chunk: Buffer) => {
				stdout += outText.write(chunk);
			});
			proc.stderr?.on("data", (chunk: Buffer) => {
				stderr += errText.write(chunk);
			});
			proc.on("error", (error) => {
				done();
				reject(error);
			});
			proc.on("close", (exitCode) => {
				done();
				resolve({ stdout: stdout + outText.end(), stderr: stderr + errText.end(), exitCode: exitCode ?? 1 });
			});
		});
	},
	async runCommandWithInput(cmd, args, input, options) {
		return new Promise((resolve, reject) => {
			const spawnAs = forgeCliSpawn(cmd, { ...process.env, ...options?.env });
			const proc = spawn(spawnAs.command, args, {
				stdio: ["pipe", "pipe", "pipe"],
				windowsHide: true,
				env: spawnAs.env,
			});
			let stdout = "";
			let stderr = "";
			// A decoder per stream keeps a UTF-8 character split across two chunks whole.
			const outText = new StringDecoder("utf8");
			const errText = new StringDecoder("utf8");
			proc.stdout?.on("data", (chunk: Buffer) => {
				stdout += outText.write(chunk);
			});
			proc.stderr?.on("data", (chunk: Buffer) => {
				stderr += errText.write(chunk);
			});
			proc.on("error", reject);
			proc.on("close", (exitCode) => {
				resolve({ stdout: stdout + outText.end(), stderr: stderr + errText.end(), exitCode: exitCode ?? 1 });
			});
			// A gh that exits before reading its input (signed out, a bad flag) closes the pipe: the write then fails
			// with EPIPE. Unhandled, that error ends the process; its exit code and stderr are the real answer.
			proc.stdin?.on("error", () => {});
			proc.stdin?.write(input);
			proc.stdin?.end();
		});
	},
};

// Tests replace the command runner (setPRCommandRuntimeForTests) so no test
// ever runs the real `gh` / `glab`: the review server calls these at startup
// in PR mode (the platform user, viewed files, PR context).
let testRuntime: PRRuntime | null = null;

const prRuntime: PRRuntime = {
	runCommand: (cmd, args, options) => (testRuntime ?? nodeCommandRuntime).runCommand(cmd, args, options),
	runCommandWithInput: (cmd, args, input, options) => {
		const active = testRuntime ?? nodeCommandRuntime;
		if (!active.runCommandWithInput) return Promise.reject(new Error(`${cmd}: this runtime takes no input`));
		return active.runCommandWithInput(cmd, args, input, options);
	},
	// The Forgejo token configured for exactly this origin; artifact fetches send it to that origin only.
	forgejoToken: (origin) => resolveForgejoToken(loadConfig(), origin),
};

/**
 * Tests only: run every PR platform command through `fake` instead of a real
 * process (null puts the real runner back). Set it inside a test and restore
 * it in afterEach: bun runs every test file in one process.
 */
export function setPRCommandRuntimeForTests(fake: PRRuntime | null): void {
	testRuntime = fake;
}

/** The Node command runner, exported for non-PR CLI consumers (commit avatars). */
export const prCommandRuntime: PRRuntime = prRuntime;

export const parsePRUrl = parsePRUrlCore;
export const parseFileLevelComments = parseFileLevelCommentsCore;
export const parsePRReviewAction = parsePRReviewActionCore;
export function checkPRAuth(ref: PRRef) {
	return checkAuthCore(prRuntime, ref);
}
export function getPRUser(ref: PRRef) {
	return getUserCore(prRuntime, ref);
}

/**
 * 为自托管 GitLab 的单次评审提供旧版差异接口，其他站点沿用原运行时。
 *
 * 仅当同一 MR 的 raw_diffs 和 diffs 都返回 404 时读取 changes。
 * 旧接口不分页，若服务端截断文件列表则终止读取，避免把部分差异当作完整结果。
 */
function reviewRuntime(ref: PRRef): PRRuntime {
	if (ref.platform !== "gitlab" || ref.host === "gitlab.com") return prRuntime;

	const mr = `projects/${encodeURIComponent(ref.projectPath)}/merge_requests/${ref.iid}`;
	let rawNotFound = false;
	return {
		...prRuntime,
		/** 保留原命令的主机和取消信号，将旧接口内嵌的差异转换为分页解析器接受的数组。 */
		async runCommand(cmd, args, options) {
			const result = await prRuntime.runCommand(cmd, args, options);
			if (cmd !== "glab" || args[0] !== "api") return result;
			if (args[1] === `${mr}/raw_diffs`) {
				rawNotFound = result.exitCode !== 0 && isNotFoundCommandFailure(result.stderr);
			}
			if (!rawNotFound || args[1] !== `${mr}/diffs?per_page=100` ||
				result.exitCode === 0 || !isNotFoundCommandFailure(result.stderr)) return result;

			const legacy = await prRuntime.runCommand(cmd, ["api", `${mr}/changes`, "--hostname", ref.host], options);
			if (legacy.exitCode !== 0) return legacy;
			const { changes, overflow } = JSON.parse(legacy.stdout);
			if (overflow) throw new Error("GitLab /changes 返回的差异已截断，请在 GitLab 网页查看完整变更。");
			return { ...legacy, stdout: JSON.stringify(changes) };
		},
	};
}

/** 获取评审元数据和补丁；自托管旧版 GitLab 缺少新版接口时改用 changes。 */
export function fetchPR(ref: PRRef) {
	return fetchPRCore(reviewRuntime(ref), ref);
}
export function fetchPRContext(ref: PRRef) {
	return fetchPRContextCore(prRuntime, ref);
}
export function fetchPRFileContent(ref: PRRef, sha: string, filePath: string) {
	return fetchPRFileContentCore(prRuntime, ref, sha, filePath);
}
export function fetchPRFileBytes(ref: PRRef, sha: string, filePath: string, maxBytes: number) {
	return fetchPRFileBytesCore(prRuntime, ref, sha, filePath, maxBytes);
}
/** Every file of one commit from the platform tree API (All files without a checkout). */
export function fetchPRTree(ref: PRRef, sha: string) {
	return fetchPRTreeCore(prRuntime, ref, sha);
}
/**
 * 向目标平台提交评审，评论定位与预览使用相同的差异接口。
 *
 * 按指定提交、评审动作、正文及行级和文件级评论执行，返回平台提交结果。
 */
export function submitPRReview(
	ref: PRRef,
	headSha: string,
	action: PRReviewAction,
	body: string,
	fileComments: PRReviewFileComment[],
	fileLevelComments: PRReviewFileLevelComment[] = [],
): Promise<PRReviewSubmissionResult> {
	return submitPRReviewCore(
		reviewRuntime(ref),
		ref,
		headSha,
		action,
		body,
		fileComments,
		fileLevelComments,
	);
}

export function fetchPRViewedFiles(ref: PRRef): Promise<Record<string, boolean>> {
	return fetchPRViewedFilesCore(prRuntime, ref);
}

export function markPRFilesViewed(
	ref: PRRef,
	prNodeId: string,
	filePaths: string[],
	viewed: boolean,
): Promise<{ failed: string[] }> {
	return markPRFilesViewedCore(prRuntime, ref, prNodeId, filePaths, viewed);
}

export function fetchPRStack(
	ref: PRRef,
	metadata: PRMetadata,
): Promise<PRStackTree | null> {
	return fetchPRStackCore(prRuntime, ref, metadata);
}

export function fetchPRList(
	ref: PRRef,
): Promise<PRListItem[]> {
	return fetchPRListCore(prRuntime, ref);
}
