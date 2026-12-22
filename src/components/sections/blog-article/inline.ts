// Tiny, safe inline markup used by blog copy stored in content files (Tina-friendly plain strings):
//   **bold**  *emphasis*  [text](href)  and "\n" for a line break. Everything else is HTML-escaped.
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const safeHref = (h: string) => (/^(\/|#|https:\/\/|mailto:)/.test(h) ? h : '#');

export function inlineHtml(text: string): string {
  return esc(text)
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_m, t: string, h: string) => `<a href="${safeHref(h.replace(/&amp;/g, '&'))}">${t}</a>`)
    .replace(/\*\*([^*]+)\*\*/g, '<span class="sap-article__bold">$1</span>')
    .replace(/(^|[^*])\*([^*\n]+)\*(?!\*)/g, '$1<em>$2</em>')
    .replace(/\n/g, '<br>');
}

/** Blank-line separated paragraphs -> array of inline html strings. */
export const paragraphs = (body: string): string[] =>
  body
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map(inlineHtml);
