import {
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileAudio,
  Pencil,
  Search,
  Square,
  Trash2,
  Volume2,
} from 'lucide-react';
import { useEffect, useState } from 'react';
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
    pageSize: 8,
    q: '',
    language: 'all',
    sortBy: 'createdAt',
    sortOrder: 'desc',
  });
  const [searchInput, setSearchInput] = useState('');
  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [activeRecord, setActiveRecord] = useState<TranscriptionRecord | null>(null);
  const [pendingDeleteRecord, setPendingDeleteRecord] = useState<TranscriptionRecord | null>(null);
  const [confirmBulkOpen, setConfirmBulkOpen] = useState(false);

  const query = useTranscriptionsQuery(params);
  const deleteMutation = useDeleteTranscriptionMutation();
  const bulkDeleteMutation = useBulkDeleteTranscriptionsMutation();

  const items = query.data?.items ?? [];
  const meta = query.data?.meta;

  useEffect(() => {
    return () => {
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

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
    if (speakingId === record.id) {
      window.speechSynthesis.cancel();
      setSpeakingId(null);
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(record.content);
    const hasDevanagari = /[\u0900-\u097F]/.test(record.content);
    utterance.lang = hasDevanagari || record.primaryLanguage === 'hi-IN' ? 'hi-IN' : 'en-IN';
    utterance.onend = () => setSpeakingId(null);
    utterance.onerror = () => setSpeakingId(null);
    setSpeakingId(record.id);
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
      setSelectMode(false);
      setConfirmBulkOpen(false);
      pushToast(`Deleted ${res.deletedCount} notes`, 'info');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Could not delete selected notes', 'error');
    }
  };

  return (
    <>
      <StatsBar stats={meta?.stats} />

      <section className="card-surface overflow-hidden" aria-labelledby="history-heading">
        {/* Header */}
        <div className="px-5 py-4 border-b border-[var(--border-subtle)] flex items-center justify-between gap-3">
          <div>
            <h2
              id="history-heading"
              className="m-0 text-base font-semibold tracking-tight text-[var(--text-primary)]"
            >
              Saved Notes
            </h2>
            <p className="m-0 mt-0.5 text-[13px] text-[var(--text-secondary)]">
              Click any note to read, edit, listen, or download.
            </p>
          </div>

          {items.length > 0 ? (
            <Button
              variant={selectMode ? 'secondary' : 'ghost'}
              size="sm"
              onClick={() => {
                setSelectMode((prev) => !prev);
                setSelectedIds([]);
              }}
            >
              {selectMode ? (
                <>
                  <CheckSquare size={14} strokeWidth={1.75} />
                  Done
                </>
              ) : (
                <>
                  <Square size={14} strokeWidth={1.75} />
                  Select
                </>
              )}
            </Button>
          ) : null}
        </div>

        {/* Search & Filters Row */}
        <div className="px-5 py-3 bg-[var(--bg-muted)] border-b border-[var(--border-subtle)] flex flex-wrap sm:flex-nowrap items-center gap-2">
          <div className="relative flex-1 min-w-[160px]">
            <Search
              size={15}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-tertiary)] pointer-events-none"
              strokeWidth={1.75}
            />
            <input
              type="search"
              className="input-base h-9 pl-9"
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
            className="input-base h-9 w-[134px] shrink-0"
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
            className="input-base h-9 w-[124px] shrink-0"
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
            <option value="createdAt:desc">Newest</option>
            <option value="createdAt:asc">Oldest</option>
            <option value="durationSeconds:desc">Longest</option>
            <option value="title:asc">Title (A–Z)</option>
          </select>
        </div>

        {/* Multi-select Bulk Toolbar */}
        {selectMode ? (
          <div className="flex items-center justify-between gap-3 px-5 py-2.5 bg-[var(--brand-50)] border-b border-[var(--border-subtle)]">
            <label className="inline-flex items-center gap-2 text-[13px] font-medium text-[var(--text-primary)] cursor-pointer">
              <input
                type="checkbox"
                checked={allOnPageSelected}
                onChange={toggleAllOnPage}
                aria-label="Select all notes on this page"
              />
              {selectedIds.length > 0 ? `${selectedIds.length} selected` : 'Select all'}
            </label>
            <div className="flex items-center gap-2">
              {selectedIds.length > 0 ? (
                <Button variant="danger" size="sm" onClick={() => setConfirmBulkOpen(true)}>
                  <Trash2 size={14} strokeWidth={1.75} />
                  Delete ({selectedIds.length})
                </Button>
              ) : null}
            </div>
          </div>
        ) : null}

        {/* Content */}
        {query.isError ? (
          <div className="p-5">
            <div
              className="px-4 py-3 rounded-lg border border-[var(--danger-600)] bg-[var(--danger-50)] text-[var(--danger-600)] flex items-center justify-between gap-3 text-sm"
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
            icon={<FileAudio size={22} strokeWidth={1.6} />}
            title={
              params.q || params.language !== 'all' ? 'No matching notes' : 'No saved notes yet'
            }
            description={
              params.q || params.language !== 'all'
                ? 'Try a different keyword or switch back to All Languages.'
                : 'Speak into the recorder on the left and click Save Note to keep it here.'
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
          <ul className="m-0 p-0 list-none divide-y divide-[var(--border-subtle)]">
            {items.map((row) => {
              const isSelected = selectedIds.includes(row.id);
              const isPlaying = speakingId === row.id;
              const langs =
                row.detectedLanguages.length > 0 ? row.detectedLanguages : [row.primaryLanguage];

              return (
                <li
                  key={row.id}
                  className={`group px-5 py-4 transition-colors duration-150 cursor-pointer flex items-start gap-3 ${
                    isSelected ? 'bg-[var(--brand-50)]' : 'hover:bg-[var(--bg-hover)]'
                  }`}
                  onClick={() => {
                    if (selectMode) {
                      toggleOne(row.id);
                    } else {
                      setActiveRecord(row);
                    }
                  }}
                >
                  {selectMode ? (
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => toggleOne(row.id)}
                      onClick={(e) => e.stopPropagation()}
                      aria-label={`Select ${row.title}`}
                      className="mt-1 shrink-0"
                    />
                  ) : null}

                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="m-0 text-sm font-semibold text-[var(--text-primary)] truncate">
                        {row.title}
                      </h3>

                      <div
                        className="flex items-center gap-0.5 shrink-0 -mt-1 -mr-1.5"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <Button
                          variant={isPlaying ? 'primary' : 'ghost'}
                          size="sm"
                          iconOnly
                          title={isPlaying ? 'Stop listening' : 'Listen'}
                          aria-label={isPlaying ? `Stop listening to ${row.title}` : `Listen to ${row.title}`}
                          onClick={() => handleQuickSpeak(row)}
                        >
                          {isPlaying ? (
                            <Square size={13} strokeWidth={2} />
                          ) : (
                            <Volume2 size={15} strokeWidth={1.75} />
                          )}
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          iconOnly
                          title="Edit"
                          aria-label={`Edit ${row.title}`}
                          onClick={() => setActiveRecord(row)}
                        >
                          <Pencil size={14} strokeWidth={1.75} />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          iconOnly
                          title="Delete"
                          aria-label={`Delete ${row.title}`}
                          onClick={() => setPendingDeleteRecord(row)}
                        >
                          <Trash2 size={14} strokeWidth={1.75} />
                        </Button>
                      </div>
                    </div>

                    <p className="mt-1 mb-2 text-[13px] leading-relaxed text-[var(--text-secondary)] line-clamp-2 break-words">
                      {row.content}
                    </p>

                    <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-tertiary)]">
                      {langs.map((lang) => (
                        <Badge key={lang} tone="brand">
                          {formatLanguageLabel(lang)}
                        </Badge>
                      ))}
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        <Clock size={12} strokeWidth={1.75} />
                        {formatDuration(row.durationSeconds)}
                      </span>
                      <span title={formatAbsoluteTime(row.createdAt)}>
                        · {formatRelativeTime(row.createdAt)}
                      </span>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        {/* Pagination */}
        {meta && meta.total > 0 ? (
          <div className="flex items-center justify-between px-5 py-3 border-t border-[var(--border-subtle)] bg-[var(--bg-muted)] text-xs text-[var(--text-secondary)] flex-wrap gap-2">
            <span className="tabular-nums">
              Showing {(meta.page - 1) * meta.pageSize + 1}–
              {Math.min(meta.page * meta.pageSize, meta.total)} of {formatNumber(meta.total)}
            </span>
            {meta.totalPages > 1 ? (
              <div className="flex items-center gap-1.5">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={meta.page <= 1}
                  onClick={() => setParams((prev) => ({ ...prev, page: prev.page - 1 }))}
                >
                  <ChevronLeft size={14} strokeWidth={1.75} />
                  Prev
                </Button>
                <span className="tabular-nums px-1.5">
                  {meta.page} / {meta.totalPages}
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
            ) : null}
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
