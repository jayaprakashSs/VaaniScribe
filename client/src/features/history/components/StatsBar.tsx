import { formatLanguageLabel, formatNumber, formatTotalDuration } from '../../../lib/format';
import type { TranscriptionStats } from '../api/transcriptions.api';

export function StatsBar({ stats }: { stats: TranscriptionStats | undefined }) {
  const totalCount = stats?.totalCount ?? 0;
  const totalDuration = stats?.totalDurationSeconds ?? 0;
  const languages = stats?.distinctLanguages ?? [];

  return (
    <section
      className="kpi-grid"
      style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}
      aria-label="Summary"
    >
      <div className="kpi-card">
        <span className="kpi-label">Saved Notes</span>
        <span className="kpi-value tabular-nums">{formatNumber(totalCount)}</span>
      </div>

      <div className="kpi-card">
        <span className="kpi-label">Total Time</span>
        <span className="kpi-value tabular-nums">{formatTotalDuration(totalDuration)}</span>
      </div>

      <div className="kpi-card">
        <span className="kpi-label">Languages</span>
        <span className="kpi-value tabular-nums" style={{ fontSize: 18, paddingTop: 4 }}>
          {languages.length > 0
            ? languages.map(formatLanguageLabel).join(', ')
            : 'None yet'}
        </span>
      </div>
    </section>
  );
}
