// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Lesson Markdown Renderer Tests
 *
 * Covers every construct the ClearLearn seed content uses, plus the
 * safety property (raw HTML is escaped, never rendered).
 */

import { describe, it, expect } from 'vitest';
import { renderLessonMarkdown } from './lessonMarkdown.js';

describe('renderLessonMarkdown', () => {
  it('renders headings, bold, italic and inline code', () => {
    const html = renderLessonMarkdown('# Title\n\nSome **bold** and *italic* and `code` text.');
    expect(html).toContain('<h1>Title</h1>');
    expect(html).toContain('<strong>bold</strong>');
    expect(html).toContain('<em>italic</em>');
    expect(html).toContain('<code>code</code>');
    expect(html).not.toContain('**');
  });

  it('renders a ## heading', () => {
    expect(renderLessonMarkdown('## Section')).toContain('<h2>Section</h2>');
  });

  it('renders a pipe table (the penalties table from cost-of-tax-debt)', () => {
    const md = [
      '| Offence | Penalty |',
      '|---------|--------|',
      '| Failure to lodge on time | $330 per 28-day period |',
      '| Shortfall — recklessness | 50% of shortfall |',
    ].join('\n');
    const html = renderLessonMarkdown(md);
    expect(html).toContain('<table>');
    expect(html).toContain('<th>Offence</th>');
    expect(html).toContain('<td>$330 per 28-day period</td>');
    expect(html).not.toContain('| Failure to lodge');
    expect(html).toContain('</table>');
  });

  it('renders a fenced code block (the GST chain)', () => {
    const md =
      '```\nG1 = Total sales (GST-inclusive)\nG9 = 1A (GST on sales) = round(G8 / 11)\n```';
    const html = renderLessonMarkdown(md);
    expect(html).toContain('<pre><code>G1 = Total sales (GST-inclusive)');
    expect(html).toContain('round(G8 / 11)');
  });

  it('renders bullet lists and checklists', () => {
    const md = '- First\n- Second\n\n- [ ] Auto-sweep enabled\n- [x] BAS prepared';
    const html = renderLessonMarkdown(md);
    expect(html).toContain('<ul><li>First</li><li>Second</li></ul>');
    expect(html).toContain('<input type="checkbox" disabled /> Auto-sweep enabled');
    expect(html).toContain('<input type="checkbox" disabled checked /> BAS prepared');
  });

  it('renders ordered lists', () => {
    const html = renderLessonMarkdown(
      '1. Pay the debt in full\n2. Place the company into administration',
    );
    expect(html).toContain('<ol><li>Pay the debt in full</li>');
  });

  it('escapes raw HTML instead of rendering it', () => {
    const html = renderLessonMarkdown('<script>alert("x")</script>\n\n- < 1%: Pass (green)');
    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;');
    expect(html).toContain('&lt; 1%: Pass (green)');
  });

  it('renders the real cost-of-tax-debt lesson without raw pipes', () => {
    const md = [
      '# The Cost of Tax Debt',
      '',
      '## General Interest Charge (GIC)',
      '',
      'The ATO charges GIC on all late tax payments:',
      '- **Rate**: ~11% per annum (updated quarterly, base rate + 7%)',
      '- **Compounds daily**: Not simple interest',
      '',
      '| Offence | Penalty |',
      '|---------|--------|',
      '| Failure to lodge on time | $330 per 28-day period, up to 5 periods ($1,650 max for small entities) |',
    ].join('\n');
    const html = renderLessonMarkdown(md);
    expect(html).toContain('<h1>The Cost of Tax Debt</h1>');
    expect(html).toContain('<h2>General Interest Charge (GIC)</h2>');
    expect(html).toContain('<table>');
    expect(html).not.toContain('| Offence');
    expect(html).not.toContain('| Failure to lodge');
  });

  it('returns empty string for empty input', () => {
    expect(renderLessonMarkdown('')).toBe('');
  });
});
