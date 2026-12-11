// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Lesson Markdown renderer (dependency-free)
 *
 * ClearLearn lesson content is Markdown (# headings, **bold**, | tables,
 * - lists, ``` code fences, - [ ] checklists) but LearnPage rendered
 * it as raw text in a whitespace-pre-wrap div, so every table showed
 * as raw pipes. There is no Markdown library in the webapp
 * dependencies, and adding one for this would be a new dependency
 * plus lockfile churn — so this is a small renderer for exactly the
 * constructs the seed content uses.
 *
 * Safety: raw HTML in the content is escaped before any Markdown
 * transform runs, so a lesson can never inject markup. The output is
 * intended for dangerouslySetInnerHTML in LessonMarkdown.tsx.
 *
 * @module @clearcompliance/webapp
 */

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Inline transforms on already-escaped text: code, bold, italic, links. */
function renderInline(rawText: string): string {
  // Escape first: callers pass raw lesson text, and the output must
  // never contain unescaped markup from the content itself.
  const text = escapeHtml(rawText);
  // `code` first so * / ** inside code spans are not interpreted.
  const codeSpans: string[] = [];
  let out = text.replace(/`([^`]+)`/g, (_m, code: string) => {
    codeSpans.push(`<code>${code}</code>`);
    return `\u0000${codeSpans.length - 1}\u0000`;
  });
  out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  out = out.replace(/\*([^*]+)\*/g, '<em>$1</em>');
  out = out.replace(
    /\[([^\]]+)\]\((https?:\/\/[^)\s]+|\/[^)\s]*)\)/g,
    '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>',
  );
  out = out.replace(/\u0000(\d+)\u0000/g, (_m, i: string) => codeSpans[Number(i)]);
  return out;
}

function splitTableRow(line: string): string[] {
  const trimmed = line.trim().replace(/^\||\|$/g, '');
  return trimmed.split('|').map((cell) => cell.trim());
}

function isTableSeparator(line: string): boolean {
  const cells = splitTableRow(line);
  return cells.length > 0 && cells.every((cell) => /^:?-+:?$/.test(cell));
}

/**
 * Render lesson Markdown to an HTML string. Always returns safe HTML:
 * every character of the input is escaped before formatting is applied.
 */
export function renderLessonMarkdown(markdown: string): string {
  const lines = markdown.replace(/\r\n?/g, '\n').split('\n');
  const html: string[] = [];
  let i = 0;

  const flushParagraph = (para: string[]) => {
    if (para.length === 0) return;
    html.push(`<p>${renderInline(para.join(' '))}</p>`);
  };

  let paragraph: string[] = [];
  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    // Fenced code block
    if (trimmed.startsWith('```')) {
      flushParagraph(paragraph);
      paragraph = [];
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i += 1;
      }
      i += 1; // closing fence (or EOF)
      html.push(`<pre><code>${escapeHtml(codeLines.join('\n'))}</code></pre>`);
      continue;
    }

    // Table: header row + separator row, then body rows
    if (trimmed.startsWith('|') && i + 1 < lines.length && isTableSeparator(lines[i + 1])) {
      flushParagraph(paragraph);
      paragraph = [];
      const header = splitTableRow(line);
      html.push(
        '<table><thead><tr>' +
          header.map((cell) => `<th>${renderInline(cell)}</th>`).join('') +
          '</tr></thead><tbody>',
      );
      i += 2;
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        const cells = splitTableRow(lines[i]);
        html.push(
          '<tr>' + cells.map((cell) => `<td>${renderInline(cell)}</td>`).join('') + '</tr>',
        );
        i += 1;
      }
      html.push('</tbody></table>');
      continue;
    }

    // Headings
    const heading = /^(#{1,3})\s+(.*)$/.exec(trimmed);
    if (heading) {
      flushParagraph(paragraph);
      paragraph = [];
      const level = heading[1].length;
      html.push(`<h${level}>${renderInline(heading[2])}</h${level}>`);
      i += 1;
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,})$/.test(trimmed)) {
      flushParagraph(paragraph);
      paragraph = [];
      html.push('<hr />');
      i += 1;
      continue;
    }

    // Unordered list (incl. - [ ] / - [x] checklists)
    if (/^[-*]\s+/.test(trimmed)) {
      flushParagraph(paragraph);
      paragraph = [];
      const items: string[] = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i].trim())) {
        const item = lines[i].trim().replace(/^[-*]\s+/, '');
        const check = /^\[([ xX])\]\s+/.exec(item);
        if (check) {
          const checked = check[1].toLowerCase() === 'x' ? ' checked' : '';
          items.push(
            `<li><input type="checkbox" disabled${checked} /> ${renderInline(item.replace(/^\[[ xX]\]\s+/, ''))}</li>`,
          );
        } else {
          items.push(`<li>${renderInline(item)}</li>`);
        }
        i += 1;
      }
      html.push(`<ul>${items.join('')}</ul>`);
      continue;
    }

    // Ordered list
    if (/^\d+\.\s+/.test(trimmed)) {
      flushParagraph(paragraph);
      paragraph = [];
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        const item = lines[i].trim().replace(/^\d+\.\s+/, '');
        items.push(`<li>${renderInline(item)}</li>`);
        i += 1;
      }
      html.push(`<ol>${items.join('')}</ol>`);
      continue;
    }

    // Blockquote
    if (trimmed.startsWith('> ')) {
      flushParagraph(paragraph);
      paragraph = [];
      html.push(`<blockquote><p>${renderInline(trimmed.slice(2))}</p></blockquote>`);
      i += 1;
      continue;
    }

    // Blank line ends a paragraph
    if (trimmed === '') {
      flushParagraph(paragraph);
      paragraph = [];
      i += 1;
      continue;
    }

    paragraph.push(trimmed);
    i += 1;
  }
  flushParagraph(paragraph);
  return html.join('\n');
}
