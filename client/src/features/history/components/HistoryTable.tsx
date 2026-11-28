import {
  ChevronLeft,
  ChevronRight,
  FileAudio,
  Pencil,
  Search,
  Trash2,
  Volume2,
} from 'lucide-react';
import { useState } from 'react';
import { Badge, Button, EmptyState, TableSkeleton } from '../../../components/ui/Primitives';
import { useToast } from '../../../components/ui/Toast';
import {
  formatAbsoluteTime,
  formatDuration,
  formatLanguageLabel,
  formatNumber,
  formatRelativeTime,
} from '../../../lib/format';
import {
  type ListTranscriptionsParams,
  type TranscriptionRecord,
  useBulkDeleteTranscriptionsMutation,
  useDeleteTranscriptionMutation,
  useTranscriptionsQuery,
} from '../api/transcriptions.api';
import { DeleteConfirmModal } from './DeleteConfirmModal';
import { StatsBar } from './StatsBar';
import { TranscriptionDrawer } from './TranscriptionDrawer';

export function HistoryTable({ serverTtsAvailable }: { serverTtsAvailable: boolean }) {
  const { pushToast } = useToast();

  const [params, setParams] = useState<ListTranscriptionsParams>({
    page: 1,
    pageSize: 10,
    q: '',
    language: 'all',
    sortBy: 'createdAt',
    sortOrder: 'desc',
  });
  const [searchInput, setSearchInput] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [activeRecord, setActiveRecord] = useState<TranscriptionRecord | null>(null);
  const [pendingDeleteRecord, setPendingDeleteRecord] = useState<TranscriptionRecord | null>(null);
  const [confirmBulkOpen, setConfirmBulkOpen] = useState(false);

  const query = useTranscriptionsQuery(params);
  const deleteMutation = useDeleteTranscriptionMutation();
  const bulkDeleteMutation = useBulkDeleteTranscriptionsMutation();

  const items = query.data?.items ?? [];
  const meta = query.data?.meta;

  const allOnPageSelected =
    items.length > 0 && items.every((item) => selectedIds.includes(item.id));

  const toggleAllOnPage = () => {
    if (allOnPageSelected) {
      setSelectedIds((prev) => prev.filter((id) => !items.some((item) => item.id === id)));
    } else {
      const next = new Set(selectedIds);
      for (const item of items) next.add(item.id);
      setSelectedIds(Array.from(next));
    }
  };

  const toggleOne = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const handleQuickSpeak = (record: TranscriptionRecord) => {
    if (!('speechSynthesis' in window)) {
      pushToast('Audio playback is not supported in this browser.', 'error');
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(record.content);
    const hasDevanagari = /[\u0900-\u097F]/.test(record.content);
    utterance.lang = hasDevanagari || record.primaryLanguage === 'hi-IN' ? 'hi-IN' : 'en-IN';
    window.speechSynthesis.speak(utterance);
  };

  const handleConfirmSingleDelete = async () => {
    if (!pendingDeleteRecord) return;
    try {
      await deleteMutation.mutateAsync(pendingDeleteRecord.id);
      setSelectedIds((prev) => prev.filter((id) => id !== pendingDeleteRecord.id));
      setPendingDeleteRecord(null);
      pushToast('Note deleted', 'info');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Could not delete note', 'error');
    }
  };

  const handleConfirmBulkDelete = async () => {
    try {
      const res = await bulkDeleteMutation.mutateAsync(selectedIds);
      setSelectedIds([]);
      setConfirmBulkOpen(false);
      pushToast(`Deleted ${res.deletedCount} notes`, 'info');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Could not delete selected notes', 'error');
    }
  };

  return (
    <>
      <StatsBar stats={meta?.stats} />

      <section className="surface-card" aria-labelledby="history-heading">
        <div className="card-header">
          <div className="card-title-group">
            <h2 id="history-heading" className="card-title">
              Saved Notes
            </h2>
            <p className="card-subtitle">
              Click any note to read, edit, listen, or download.
            </p>
          </div>
        </div>

        <div className="toolbar">
          <div className="toolbar-filters">
            <div className="search-wrap">
              <Search size={15} className="search-icon" strokeWidth={1.75} />
              <input
                type="search"
                className="input search-input"
                value={searchInput}
                onChange={(e) => {
                  const val = e.target.value;
                  setSearchInput(val);
                  setParams((prev) => ({ ...prev, q: val, page: 1 }));
                }}
                placeholder="Search notes..."
                aria-label="Search saved notes"
              />
            </div>

            <select
              className="select"
              style={{ width: 165 }}
              value={params.language}
              onChange={(e) =>
                setParams((prev) => ({ ...prev, language: e.target.value, page: 1 }))
              }
              aria-label="Filter by language"
            >
              <option value="all">All Languages</option>
              <option value="multilingual">Hindi + English</option>
              <option value="hi">Hindi</option>
              <option value="en">English</option>
            </select>

            <select
              className="select"
              style={{ width: 160 }}
              value={`${params.sortBy}:${params.sortOrder}`}
              onChange={(e) => {
                const [sortBy, sortOrder] = e.target.value.split(':') as [
                  ListTranscriptionsParams['sortBy'],
                  ListTranscriptionsParams['sortOrder'],
                ];
                setParams((prev) => ({ ...prev, sortBy, sortOrder, page: 1 }));
              }}
              aria-label="Sort notes"
            >
              <option value="createdAt:desc">Newest First</option>
              <option value="createdAt:asc">Oldest First</option>
              <option value="durationSeconds:desc">Longest First</option>
              <option value="title:asc">Title (A–Z)</option>
            </select>
          </div>
        </div>

        {selectedIds.length > 0 ? (
          <div className="bulk-bar">
            <span style={{ fontSize: 13, fontWeight: 500 }}>
              {selectedIds.length} selected
            </span>
            <div style={{ display: 'flex', gap: 8 }}>
              <Button variant="ghost" size="sm" onClick={() => setSelectedIds([])}>
                Cancel
              </Button>
              <Button variant="danger" size="sm" onClick={() => setConfirmBulkOpen(true)}>
                <Trash2 size={14} strokeWidth={1.75} />
                Delete Selected
              </Button>
            </div>
          </div>
        ) : null}

        {query.isError ? (
          <div style={{ padding: 20 }}>
            <div className="alert alert-error" role="alert">
              <span>
                Could not load saved notes:{' '}
                {query.error instanceof Error ? query.error.message : 'Unknown error'}
              </span>
              <Button variant="secondary" size="sm" onClick={() => void query.refetch()}>
                Try Again
              </Button>
            </div>
          </div>
        ) : query.isLoading ? (
          <TableSkeleton rows={4} />
        ) : items.length === 0 ? (
          <EmptyState
            icon={<FileAudio size={32} strokeWidth={1.5} />}
            title={
              params.q || params.language !== 'all'
                ? 'No matching notes'
                : 'No saved notes yet'
            }
            description={
              params.q || params.language !== 'all'
                ? 'Try another search word or switch back to All Languages.'
                : 'Press Start Speaking above to record your first Hindi or English note.'
            }
            action={
              params.q || params.language !== 'all' ? (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setSearchInput('');
                    setParams((prev) => ({ ...prev, q: '', language: 'all', page: 1 }));
                  }}
                >
                  Show All Notes
                </Button>
              ) : undefined
            }
          />
        ) : (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col" style={{ width: 36 }}>
                    <input
                      type="checkbox"
                      checked={allOnPageSelected}
                      onChange={toggleAllOnPage}
                      aria-label="Select all notes on this page"
                    />
                  </th>
                  <th scope="col">Note</th>
                  <th scope="col">Language</th>
                  <th scope="col" className="num-col">
                    Length
                  </th>
                  <th scope="col">Saved</th>
                  <th scope="col" className="num-col">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody>
                {items.map((row) => (
                  <tr key={row.id}>
                    <td>
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(row.id)}
                        onChange={() => toggleOne(row.id)}
                        aria-label={`Select ${row.title}`}
                      />
                    </td>
                    <td>
                      <button
                        type="button"
                        className="row-title-btn"
                        onClick={() => setActiveRecord(row)}
                      >
                        {row.title}
                      </button>
                      <p className="row-snippet">{row.content}</p>
                    </td>
                    <td>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                        {(row.detectedLanguages.length > 0
                          ? row.detectedLanguages
                          : [row.primaryLanguage]
                        ).map((lang) => (
                          <Badge key={lang} tone="brand">
                            {formatLanguageLabel(lang)}
                          </Badge>
                        ))}
                      </div>
                    </td>
                    <td className="num-col">{formatDuration(row.durationSeconds)}</td>
                    <td
                      title={formatAbsoluteTime(row.createdAt)}
                      style={{ color: 'var(--text-secondary)', whiteSpace: 'nowrap' }}
                    >
                      {formatRelativeTime(row.createdAt)}
                    </td>
                    <td>
                      <div className="row-actions">
                        <Button
                          variant="ghost"
                          size="sm"
                          iconOnly
                          title="Listen"
                          aria-label={`Listen to ${row.title}`}
                          onClick={() => handleQuickSpeak(row)}
                        >
                          <Volume2 size={15} strokeWidth={1.75} />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          iconOnly
                          title="Edit"
                          aria-label={`Edit ${row.title}`}
                          onClick={() => setActiveRecord(row)}
                        >
                          <Pencil size={15} strokeWidth={1.75} />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          iconOnly
                          title="Delete"
                          aria-label={`Delete ${row.title}`}
                          onClick={() => setPendingDeleteRecord(row)}
                        >
                          <Trash2 size={15} strokeWidth={1.75} />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {meta && meta.total > 0 ? (
          <div className="pagination-bar">
            <span className="tabular-nums">
              Showing {(meta.page - 1) * meta.pageSize + 1} to{' '}
              {Math.min(meta.page * meta.pageSize, meta.total)} of {formatNumber(meta.total)}
            </span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Button
                variant="secondary"
                size="sm"
                disabled={meta.page <= 1}
                onClick={() => setParams((prev) => ({ ...prev, page: prev.page - 1 }))}
              >
                <ChevronLeft size={14} strokeWidth={1.75} />
                Previous
              </Button>
              <span className="tabular-nums">
                Page {meta.page} of {meta.totalPages}
              </span>
              <Button
                variant="secondary"
                size="sm"
                disabled={meta.page >= meta.totalPages}
                onClick={() => setParams((prev) => ({ ...prev, page: prev.page + 1 }))}
              >
                Next
                <ChevronRight size={14} strokeWidth={1.75} />
              </Button>
            </div>
          </div>
        ) : null}
      </section>

      <TranscriptionDrawer
        record={activeRecord}
        serverTtsAvailable={serverTtsAvailable}
        onClose={() => setActiveRecord(null)}
      />

      <DeleteConfirmModal
        open={Boolean(pendingDeleteRecord)}
        title="Delete note?"
        description={
          pendingDeleteRecord
            ? `Are you sure you want to delete "${pendingDeleteRecord.title}"?`
            : ''
        }
        isDeleting={deleteMutation.isPending}
        onConfirm={() => void handleConfirmSingleDelete()}
        onClose={() => setPendingDeleteRecord(null)}
      />

      <DeleteConfirmModal
        open={confirmBulkOpen}
        title={`Delete ${selectedIds.length} notes?`}
        description="These selected notes will be permanently removed."
        isDeleting={bulkDeleteMutation.isPending}
        onConfirm={() => void handleConfirmBulkDelete()}
        onClose={() => setConfirmBulkOpen(false)}
      />
    </>
  );
}
