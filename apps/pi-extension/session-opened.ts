/**
 * The in-turn "session opened" notice for Pi's slash commands, the
 * `plannotator` tool and plan review.
 *
 * It always carries the URL, local or remote: a local session whose browser
 * opened fine still needs a way back to a closed tab, and the after-turn notify
 * in `openBrowserForServer` fires too late to render. Only the wording around
 * the URL changes with the session. With PLANNOTATOR_BROWSER=none it also says
 * that no browser is opened, and why.
 */
import { browserNoneReason, resolveBrowserIntent } from "./generated/browser-intent.ts";
import { isLocalOnlyAdvertisedUrl } from "./generated/advertised-url.ts";
import { isRemoteSession } from "./server/network.ts";

export function sessionOpenedMessage(label: string, url: string): string {
	const intent = resolveBrowserIntent(process.env);
	const tail = intent.kind === "none"
		? ` ${browserNoneReason(intent)} 审阅期间可继续聊天。`
		: " 审阅期间可继续聊天。";
	// The link ends its line: a terminal links up to the next space, so a `.` after it would be part of the link.
	if (!isRemoteSession()) return `${label}：${url}
${tail.trimStart()}`;
	// A non-local advertised URL (a tailnet host, a reverse-proxy origin) is
	// directly reachable, so the port-forwarding advice would be wrong.
	return !isLocalOnlyAdvertisedUrl(url)
		? `${label} — 请在你的设备上打开 ${url}。${tail}`
		: `${label} — 请在本机打开 ${url}（必要时请转发端口）。${tail}`;
}
