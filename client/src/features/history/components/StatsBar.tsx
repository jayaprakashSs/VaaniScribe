import { formatLanguageLabel, formatNumber, formatTotalDuration } from '../../../lib/format';
import type { TranscriptionStats } from '../api/transcriptions.api';

export function StatsBar({ stats }: { stats: TranscriptionStats | undefined }) {
  const totalCount = stats?.totalCount ?? 0;
  const totalDuration = stats?.totalDurationSeconds ?? 0;
  const languages = stats?.distinctLanguages ?? [];

  return (
    <section className="grid grid-cols-3 gap-3 mb-4" aria-label="Summary">
      <div className="card-surface px-4 py-3 flex flex-col gap-0.5">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-tertiary)]">
          Notes
        </span>
        <span className="tabular-nums text-xl font-semibold tracking-tight text-[var(--text-primary)]">
          {formatNumber(totalCount)}
        </span>
      </div>

      <div className="card-surface px-4 py-3 flex flex-col gap-0.5">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-tertiary)]">
          Time
        </span>
        <span className="tabular-nums text-xl font-semibold tracking-tight text-[var(--text-primary)]">
          {formatTotalDuration(totalDuration)}
        </span>
      </div>

      <div className="card-surface px-4 py-3 flex flex-col gap-0.5 min-w-0">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-tertiary)]">
          Languages
        </span>
        <span className="text-sm font-semibold tracking-tight pt-1 truncate text-[var(--text-primary)]">
          {languages.length > 0 ? languages.map(formatLanguageLabel).join(', ') : 'None yet'}
        </span>
      </div>
    </section>
  );
}
