// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * LessonMarkdown — renders ClearLearn lesson content as formatted HTML.
 *
 * Lesson content is Markdown; renderLessonMarkdown() produces safe
 * HTML (raw HTML in the content is escaped), so dangerouslySetInnerHTML
 * here cannot inject markup.
 *
 * @module @clearcompliance/webapp
 */

import { renderLessonMarkdown } from '@/lib/lessonMarkdown';

export function LessonMarkdown({ content }: { content: string }) {
  return (
    <div
      className="lesson-markdown text-sm leading-relaxed"
      dangerouslySetInnerHTML={{ __html: renderLessonMarkdown(content) }}
    />
  );
}
