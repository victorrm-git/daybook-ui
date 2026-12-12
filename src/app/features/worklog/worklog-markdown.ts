import { WorklogEntry } from '../../shared/models/api.models';

export interface MarkdownLabels {
  title: string;
  done: string;
  learned: string;
  formatDate: (isoDate: string) => string;
}

/** Builds a Markdown document from worklog entries, oldest first. */
export function worklogToMarkdown(entries: WorklogEntry[], from: string, to: string, labels: MarkdownLabels): string {
  const lines = [`# ${labels.title} (${from} → ${to})`, ''];
  for (const entry of [...entries].sort((a, b) => a.date.localeCompare(b.date))) {
    lines.push(`## ${labels.formatDate(entry.date)}`, '');
    if (entry.done.trim()) {
      lines.push(`**${labels.done}**`, '', entry.done.trim(), '');
    }
    if (entry.learned.trim()) {
      lines.push(`**${labels.learned}**`, '', entry.learned.trim(), '');
    }
  }
  return lines.join('\n');
}
