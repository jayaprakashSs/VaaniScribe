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

      <section
        className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-lg"
        aria-labelledby="history-heading"
      >
        <div className="px-5 py-4 border-b border-[var(--border-subtle)] flex items-center justify-between gap-4 flex-wrap">
          <div className="flex flex-col gap-0.5">
            <h2 id="history-heading" className="m-0 text-base font-semibold tracking-tight">
              Saved Notes
            </h2>
            <p className="m-0 text-[13px]" style={{ color: 'var(--text-secondary)' }}>
              Tap any note to open, edit, or listen to it.
            </p>
          </div>
        </div>

        <div className="px-5 py-4 border-b border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 flex-1">
            <div className="relative min-w-[220px] max-w-[340px] flex-1">
              <Search
                size={15}
                className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--text-tertiary)] pointer-events-none"
                strokeWidth={1.75}
              />
              <input
                type="search"
                className="input-base h-9 pl-8"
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
              className="input-base h-9 w-[165px]"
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
              className="input-base h-9 w-[160px]"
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
          <div className="flex items-center justify-between gap-3 px-5 py-2.5 bg-[var(--brand-50)] border-b border-[var(--border-subtle)]">
            <span className="text-[13px] font-medium">{selectedIds.length} selected</span>
            <div className="flex gap-2">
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
          <div className="p-5">
            <div
              className="px-4 py-3 rounded-md border border-[var(--danger-600)] bg-[var(--danger-50)] text-[var(--danger-600)] flex items-start justify-between gap-3 text-sm"
              role="alert"
            >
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
          <div className="w-full overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr>
                  <th
                    scope="col"
                    className="w-9 px-4 py-2.5 text-xs font-semibold text-[var(--text-secondary)] bg-[var(--bg-muted)] border-b border-[var(--border-subtle)]"
                  >
                    <input
                      type="checkbox"
                      checked={allOnPageSelected}
                      onChange={toggleAllOnPage}
                      aria-label="Select all notes on this page"
                    />
                  </th>
                  <th
                    scope="col"
                    className="px-4 py-2.5 text-xs font-semibold text-[var(--text-secondary)] bg-[var(--bg-muted)] border-b border-[var(--border-subtle)] whitespace-nowrap"
                  >
                    Note
                  </th>
                  <th
                    scope="col"
                    className="px-4 py-2.5 text-xs font-semibold text-[var(--text-secondary)] bg-[var(--bg-muted)] border-b border-[var(--border-subtle)] whitespace-nowrap"
                  >
                    Language
                  </th>
                  <th
                    scope="col"
                    className="px-4 py-2.5 text-xs font-semibold text-[var(--text-secondary)] bg-[var(--bg-muted)] border-b border-[var(--border-subtle)] whitespace-nowrap text-right"
                  >
                    Length
                  </th>
                  <th
                    scope="col"
                    className="px-4 py-2.5 text-xs font-semibold text-[var(--text-secondary)] bg-[var(--bg-muted)] border-b border-[var(--border-subtle)] whitespace-nowrap"
                  >
                    Saved
                  </th>
                  <th
                    scope="col"
                    className="px-4 py-2.5 text-xs font-semibold text-[var(--text-secondary)] bg-[var(--bg-muted)] border-b border-[var(--border-subtle)] whitespace-nowrap text-right"
                  >
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody>
                {items.map((row) => (
                  <tr
                    key={row.id}
                    className="transition-colors hover:bg-[var(--bg-hover)] border-b border-[var(--border-subtle)] last:border-b-0"
                  >
                    <td className="px-4 py-3 align-top">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(row.id)}
                        onChange={() => toggleOne(row.id)}
                        aria-label={`Select ${row.title}`}
                      />
                    </td>
                    <td className="px-4 py-3 text-sm align-top">
                      <button
                        type="button"
                        className="bg-transparent border-0 p-0 text-left font-semibold text-[var(--text-primary)] cursor-pointer hover:text-[var(--brand-600)] hover:underline"
                        onClick={() => setActiveRecord(row)}
                      >
                        {row.title}
                      </button>
                      <p className="mt-1 mb-0 text-[13px] text-[var(--text-secondary)] max-w-[520px] line-clamp-2">
                        {row.content}
                      </p>
                    </td>
                    <td className="px-4 py-3 align-top">
                      <div className="flex flex-wrap gap-1">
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
                    <td className="px-4 py-3 text-sm align-top text-right tabular-nums whitespace-nowrap">
                      {formatDuration(row.durationSeconds)}
                    </td>
                    <td
                      title={formatAbsoluteTime(row.createdAt)}
                      className="px-4 py-3 text-sm align-top text-[var(--text-secondary)] whitespace-nowrap"
                    >
                      {formatRelativeTime(row.createdAt)}
                    </td>
                    <td className="px-4 py-3 align-top">
                      <div className="flex items-center justify-end gap-1">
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
          <div className="flex items-center justify-between px-5 py-3 border-t border-[var(--border-subtle)] text-[13px] text-[var(--text-secondary)] flex-wrap gap-3">
            <span className="tabular-nums">
              Showing {(meta.page - 1) * meta.pageSize + 1} to{' '}
              {Math.min(meta.page * meta.pageSize, meta.total)} of {formatNumber(meta.total)}
            </span>
            <div className="flex items-center gap-2">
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
