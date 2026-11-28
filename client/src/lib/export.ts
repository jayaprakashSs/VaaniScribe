import type { TranscriptionRecord } from '../features/history/api/transcriptions.api';
import { formatAbsoluteTime, formatDuration, formatLanguageLabel } from './format';

export type ExportFormat = 'txt' | 'md' | 'json';

function slugifyFilename(title: string): string {
  return (
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'note'
  );
}

export function buildExportContent(
  record: TranscriptionRecord,
  title: string,
  content: string,
  notes: string,
  format: ExportFormat,
): { body: string; mimeType: string; extension: string } {
  if (format === 'json') {
    const payload = {
      id: record.id,
      title,
      content,
      notes: notes.trim() || null,
      primaryLanguage: record.primaryLanguage,
      detectedLanguages: record.detectedLanguages,
      durationSeconds: record.durationSeconds,
      wordCount: record.wordCount,
      createdAt: record.createdAt,
      segments: record.segments,
    };
    return {
      body: JSON.stringify(payload, null, 2),
      mimeType: 'application/json;charset=utf-8',
      extension: 'json',
    };
  }

  if (format === 'md') {
    const languages = (
      record.detectedLanguages.length > 0 ? record.detectedLanguages : [record.primaryLanguage]
    )
      .map(formatLanguageLabel)
      .join(', ');

    const lines: string[] = [
      `# ${title}`,
      '',
      `- **Date:** ${formatAbsoluteTime(record.createdAt)}`,
      `- **Duration:** ${formatDuration(record.durationSeconds)}`,
      `- **Languages:** ${languages}`,
      '',
      '## Transcript',
      '',
      content.trim(),
    ];

    if (record.segments.length > 0) {
      lines.push('', '## Timestamped Segments', '');
      for (const seg of record.segments) {
        lines.push(`- \`${formatDuration(seg.timestampMs / 1000)}\` ${seg.text}`);
      }
    }

    if (notes.trim()) {
      lines.push('', '## Notes', '', notes.trim());
    }

    lines.push('');
    return {
      body: lines.join('\n'),
      mimeType: 'text/markdown;charset=utf-8',
      extension: 'md',
    };
  }

  return {
    body: `${title}\n\n${content}\n`,
    mimeType: 'text/plain;charset=utf-8',
    extension: 'txt',
  };
}

export function downloadTranscription(
  record: TranscriptionRecord,
  title: string,
  content: string,
  notes: string,
  format: ExportFormat,
): void {
  const { body, mimeType, extension } = buildExportContent(record, title, content, notes, format);
  const blob = new Blob([body], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${slugifyFilename(title)}.${extension}`;
  link.click();
  URL.revokeObjectURL(url);
}
