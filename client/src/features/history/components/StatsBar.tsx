import { formatLanguageLabel, formatNumber, formatTotalDuration } from '../../../lib/format';
import type { TranscriptionStats } from '../api/transcriptions.api';

export function StatsBar({ stats }: { stats: TranscriptionStats | undefined }) {
  const totalCount = stats?.totalCount ?? 0;
  const totalDuration = stats?.totalDurationSeconds ?? 0;
  const languages = stats?.distinctLanguages ?? [];

  return (
    <section
      className="grid grid-cols-1 sm:grid-cols-3 gap-4"
      aria-label="Summary"
    >
      <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-lg px-5 py-4 flex flex-col gap-1">
        <span className="text-xs font-medium uppercase tracking-wider text-[var(--text-secondary)]">
          Saved Notes
        </span>
        <span className="tabular-nums text-2xl font-semibold tracking-tight leading-tight text-[var(--text-primary)]">
          {formatNumber(totalCount)}
        </span>
      </div>

      <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-lg px-5 py-4 flex flex-col gap-1">
        <span className="text-xs font-medium uppercase tracking-wider text-[var(--text-secondary)]">
          Total Time
        </span>
        <span className="tabular-nums text-2xl font-semibold tracking-tight leading-tight text-[var(--text-primary)]">
          {formatTotalDuration(totalDuration)}
        </span>
      </div>

      <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-lg px-5 py-4 flex flex-col gap-1">
        <span className="text-xs font-medium uppercase tracking-wider text-[var(--text-secondary)]">
          Languages
        </span>
        <span className="tabular-nums text-lg font-semibold tracking-tight pt-1 text-[var(--text-primary)]">
          {languages.length > 0
            ? languages.map(formatLanguageLabel).join(', ')
            : 'None yet'}
        </span>
      </div>
    </section>
  );
}
