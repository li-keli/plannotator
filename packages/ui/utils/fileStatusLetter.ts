export type FileStatusKey = 'added' | 'deleted' | 'renamed' | 'modified' | 'binary' | 'untracked';

export interface FileStatusLetter {
  letter: string;
  title: string;
  className: string;
}

const NEUTRAL = 'font-medium text-muted-foreground';

const LETTERS: Record<FileStatusKey, FileStatusLetter> = {
  added: { letter: 'A', title: "新增文件", className: 'font-medium text-success' },
  deleted: { letter: 'D', title: "已删除的文件", className: 'font-medium text-destructive' },
  renamed: { letter: 'R', title: "已重命名的文件", className: NEUTRAL },
  modified: { letter: 'M', title: "已修改的文件", className: NEUTRAL },
  binary: { letter: 'B', title: "二进制文件", className: NEUTRAL },
  untracked: { letter: 'U', title: "未跟踪的文件", className: NEUTRAL },
};

export function fileStatusLetter(status: string, options: { oldPath?: string; untracked?: boolean } = {}): FileStatusLetter {
  const key: FileStatusKey = options.untracked ? 'untracked' : status in LETTERS ? (status as FileStatusKey) : 'modified';
  const meta = LETTERS[key];
  if (key === 'renamed' && options.oldPath) return { ...meta, title: `由 ${options.oldPath} 重命名而来` };
  return meta;
}
