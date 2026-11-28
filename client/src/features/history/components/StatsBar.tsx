import { formatLanguageLabel, formatNumber, formatTotalDuration } from '../../../lib/format';
import type { TranscriptionStats } from '../api/transcriptions.api';

export function StatsBar({ stats }: { stats: TranscriptionStats | undefined }) {
  const totalCount = stats?.totalCount ?? 0;
  const totalWords = stats?.totalWords ?? 0;
  const totalDuration = stats?.totalDurationSeconds ?? 0;
  const languages = stats?.distinctLanguages ?? [];

  return (
    <section className="kpi-grid" aria-label="Transcription summary metrics">
      <div className="kpi-card">
        <span className="kpi-label">Saved Transcripts</span>
        <span className="kpi-value tabular-nums">{formatNumber(totalCount)}</span>
        <span className="kpi-meta">Stored in PostgreSQL</span>
      </div>

      <div className="kpi-card">
        <span className="kpi-label">Words Transcribed</span>
        <span className="kpi-value tabular-nums">{formatNumber(totalWords)}</span>
        <span className="kpi-meta">Across all sessions</span>
      </div>

      <div className="kpi-card">
        <span className="kpi-label">Audio Duration</span>
        <span className="kpi-value tabular-nums">{formatTotalDuration(totalDuration)}</span>
        <span className="kpi-meta">Captured speech time</span>
      </div>

      <div className="kpi-card">
        <span className="kpi-label">Languages Detected</span>
        <span className="kpi-value tabular-nums">{languages.length}</span>
        <span className="kpi-meta">
          {languages.length > 0
            ? languages.map(formatLanguageLabel).join(', ')
            : 'No records yet'}
        </span>
      </div>
    </section>
  );
}
