/** 识别隔离 SVG 图片和需要宿主授权的 HTML 页面。 */

function fenceLanguage(language?: string): string | undefined {
  return language?.trim().split(/\s+/, 1)[0]?.toLowerCase();
}

/** ```html: a live page in a sandboxed frame. */
export function isHtmlEmbedLanguage(language?: string): boolean {
  return fenceLanguage(language) === 'html';
}

/** ```svg: a drawing, shown as an image (it never runs). */
export function isSvgFenceLanguage(language?: string): boolean {
  return fenceLanguage(language) === 'svg';
}
