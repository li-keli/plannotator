import type { ReviewBlameRange } from '@plannotator/shared/review-blame';

/** 同一快照内，按文件和旧行号共享查询；跨章节复用尚未完成的请求。 */
type LineReads = Map<number, Promise<ReviewBlameRange[]>>;
const files = new Map<string, LineReads>();
let currentSnapshot: string | undefined;

/**
 * 返回当前可见旧行的提交区间，缺失的连续行合并查询。
 *
 * 行号按显示顺序传入。折叠区域不在列表中，不为两个相距很远的改动读取整份历史。
 * 同一快照中无历史的行也复用结果，网络或服务异常则允许下次重新查询。
 */
export async function readBlame(snapshot: string, base: string | undefined, path: string, lines: number[]) {
  if (currentSnapshot !== snapshot) {
    files.clear();
    currentSnapshot = snapshot;
  }
  const params = new URLSearchParams({ snapshot, path });
  if (base) params.set('base', base);
  const key = params.toString();
  let reads = files.get(key);
  if (!reads) files.set(key, reads = new Map());
  const pending = new Set<Promise<ReviewBlameRange[]>>();
  for (let i = 0; i < lines.length; i++) {
    const start = lines[i];
    const existing = reads.get(start);
    if (existing) {
      pending.add(existing);
      continue;
    }
    let end = start;
    while (lines[i + 1] === end + 1 && !reads.has(end + 1)) end = lines[++i];
    const request = fetch(`/api/review-blame?${key}&start=${start}&end=${end}`)
      .then(async (response): Promise<ReviewBlameRange[]> => {
        // 滚动时多个可见行会重复命中同一区间，避免反复查询没有历史的区间。
        if (response.status === 404) return [];
        if (!response.ok) throw new Error(`Blame: ${response.status}`);
        return (await response.json()).ranges;
      })
      .catch(() => {
        // 历史不可用时保留普通差异，不把失败结果写进会话缓存。
        for (let n = start; n <= end; n++) reads.delete(n);
        return [];
      });
    for (let n = start; n <= end; n++) reads.set(n, request);
    pending.add(request);
  }
  const byLine = new Map<number, ReviewBlameRange>();
  for (const ranges of await Promise.all(pending)) {
    for (const range of ranges) {
      for (let n = range.start; n <= range.end; n++) byLine.set(n, range);
    }
  }
  return byLine;
}
