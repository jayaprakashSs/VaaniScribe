import { Copy, FilePlus2, Mic, RotateCcw, Save, Square } from 'lucide-react';
import { useState } from 'react';
import { Badge, Button } from '../../../components/ui/Primitives';
import { useToast } from '../../../components/ui/Toast';
import { formatDuration, formatLanguageLabel } from '../../../lib/format';
import { useCreateTranscriptionMutation } from '../../history/api/transcriptions.api';
import {
  type EnginePreference,
  type LanguageHint,
  useLiveTranscription,
} from '../hooks/useLiveTranscription';
import { AudioMeter } from './AudioMeter';
import { ManualEntryModal } from './ManualEntryModal';

const LANGUAGE_OPTIONS: { value: LanguageHint; label: string }[] = [
  { value: 'multilingual', label: 'Hindi + English' },
  { value: 'hi-IN', label: 'Hindi' },
  { value: 'en-IN', label: 'English' },
  { value: 'auto', label: 'Auto' },
];

export function LiveStudio({
  serverSttAvailable,
}: {
  serverSttAvailable: boolean;
}) {
  const { pushToast } = useToast();
  const createMutation = useCreateTranscriptionMutation();

  const [languageHint, setLanguageHint] = useState<LanguageHint>('multilingual');
  const [engineOverride, setEngineOverride] = useState<EnginePreference | null>(null);
  const [titleInput, setTitleInput] = useState('');
  const [manualModalOpen, setManualModalOpen] = useState(false);

  const engine: EnginePreference = engineOverride ?? (serverSttAvailable ? 'server' : 'browser');

  const {
    liveState,
    activeProvider,
    segments,
    interimText,
    fullText,
    elapsedSeconds,
    levels,
    isMicQuiet,
    errorMessage,
    start,
    stop,
    clear,
  } = useLiveTranscription();

  const isListening = liveState === 'listening' || liveState === 'connecting';
  const liveWordCount = fullText ? fullText.split(/\s+/).filter(Boolean).length : 0;

  const handleToggle = async () => {
    if (isListening) {
      await stop();
    } else {
      await start(languageHint, engine);
    }
  };

  const handleSaveToHistory = async () => {
    if (!fullText) return;
    if (isListening) await stop();
    try {
      await createMutation.mutateAsync({
        ...(titleInput.trim() ? { title: titleInput.trim() } : {}),
        content: fullText,
        primaryLanguage: languageHint,
        provider: engine === 'browser' ? 'browser-web-speech' : activeProvider,
        durationSeconds: elapsedSeconds,
        segments,
      });
      pushToast('Note saved', 'success');
      setTitleInput('');
      clear();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Could not save note', 'error');
    }
  };

  const handleCopy = async () => {
    if (!fullText) return;
    await navigator.clipboard.writeText(fullText);
    pushToast('Copied to clipboard', 'info');
  };

  return (
    <section className="card-surface overflow-hidden" aria-labelledby="live-studio-heading">
      {/* Header */}
      <div className="px-5 sm:px-6 py-4 border-b border-[var(--border-subtle)] flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h2
            id="live-studio-heading"
            className="m-0 text-base font-semibold tracking-tight text-[var(--text-primary)]"
          >
            Voice to Text
          </h2>
          <p className="m-0 mt-0.5 text-[13px] text-[var(--text-secondary)]">
            Speak in Hindi, English, or both — your words appear live below.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {liveState === 'listening' ? (
            <Badge tone="danger">
              <span className="w-1.5 h-1.5 rounded-full bg-[var(--danger-600)] record-pulse" />
              Listening
            </Badge>
          ) : liveState === 'connecting' ? (
            <Badge tone="brand">Starting mic…</Badge>
          ) : null}

          <Button variant="secondary" size="sm" onClick={() => setManualModalOpen(true)}>
            <FilePlus2 size={14} strokeWidth={1.75} />
            Type Note
          </Button>
        </div>
      </div>

      {/* Controls Bar */}
      <div className="px-5 sm:px-6 py-3.5 bg-[var(--bg-muted)] border-b border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Button
            variant={isListening ? 'danger' : 'primary'}
            onClick={() => void handleToggle()}
            className="h-10 px-5 font-semibold"
          >
            {isListening ? (
              <>
                <Square size={14} strokeWidth={2} />
                Stop
              </>
            ) : (
              <>
                <Mic size={15} strokeWidth={2} />
                Start Speaking
              </>
            )}
          </Button>

          <div className="flex items-center gap-2.5 px-3 h-10 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-default)]">
            <AudioMeter levels={levels} active={liveState === 'listening'} />
            <span className="tabular-nums text-[13px] font-medium text-[var(--text-secondary)]">
              {formatDuration(elapsedSeconds)}
            </span>
          </div>
        </div>

        {/* Language Segmented Pills */}
        <div
          className="inline-flex items-center p-0.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-default)]"
          role="group"
          aria-label="Spoken language"
        >
          {LANGUAGE_OPTIONS.map((opt) => {
            const active = languageHint === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                disabled={isListening}
                onClick={() => setLanguageHint(opt.value)}
                className={`px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                  active
                    ? 'bg-[var(--brand-600)] text-white'
                    : 'bg-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Quiet Microphone Warning */}
      {liveState === 'listening' && isMicQuiet ? (
        <div
          className="mx-5 sm:mx-6 mt-4 px-4 py-2.5 rounded-lg border border-[var(--warning-600)] bg-[var(--warning-50)] text-[var(--warning-600)] text-xs font-medium"
          role="status"
        >
          No audio detected from your microphone — check that your mic is unmuted or selected in browser settings.
        </div>
      ) : null}

      {/* Error Alert */}
      {errorMessage ? (
        <div
          className="mx-5 sm:mx-6 mt-4 px-4 py-3 rounded-lg border border-[var(--danger-600)] bg-[var(--danger-50)] text-[var(--danger-600)] flex items-center justify-between gap-3 text-sm"
          role="alert"
        >
          <span>{errorMessage}</span>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              setEngineOverride('browser');
              void start(languageHint, 'browser');
            }}
          >
            Try Again
          </Button>
        </div>
      ) : null}

      {/* Live Transcript Canvas */}
      <div className="p-5 sm:p-6">
        <div
          className={`rounded-xl border min-h-[240px] max-h-[380px] overflow-y-auto p-4 sm:p-5 flex flex-col gap-2.5 transition-colors duration-200 ${
            isListening
              ? 'bg-[var(--brand-50)] border-[var(--brand-100)]'
              : 'bg-[var(--bg-app)] border-[var(--border-subtle)]'
          }`}
          aria-live="polite"
          aria-label="Live text output"
        >
          {segments.length === 0 && !interimText ? (
            <div className="my-auto py-8 flex flex-col items-center text-center gap-2.5">
              <div className="w-11 h-11 rounded-xl bg-[var(--bg-muted)] text-[var(--text-tertiary)] flex items-center justify-center">
                <Mic size={20} strokeWidth={1.6} />
              </div>
              <p className="m-0 text-sm font-medium text-[var(--text-primary)]">
                {isListening ? 'Listening… speak now' : 'Ready when you are'}
              </p>
              <p className="m-0 text-[13px] text-[var(--text-secondary)] max-w-sm">
                {isListening
                  ? 'Talk normally in Hindi, English, or a mix of both.'
                  : 'Press Start Speaking above and your words will appear here in real time.'}
              </p>
            </div>
          ) : (
            <>
              {segments.map((seg) => (
                <div
                  key={seg.id}
                  className="flex items-start gap-3 px-3.5 py-2.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)]"
                >
                  <span className="font-mono text-[11px] text-[var(--text-tertiary)] pt-1 shrink-0 tabular-nums">
                    {formatDuration(seg.timestampMs / 1000)}
                  </span>
                  <p className="flex-1 m-0 text-[15px] leading-relaxed text-[var(--text-primary)] break-words">
                    {seg.text}
                  </p>
                  <Badge tone="neutral">{formatLanguageLabel(seg.language)}</Badge>
                </div>
              ))}
              {interimText ? (
                <div className="flex items-start gap-3 px-3.5 py-2.5 rounded-lg bg-[var(--bg-surface)] border border-dashed border-[var(--brand-500)]">
                  <span className="font-mono text-[11px] text-[var(--brand-600)] pt-1 shrink-0">
                    …
                  </span>
                  <p className="flex-1 m-0 text-[15px] leading-relaxed text-[var(--text-secondary)] break-words">
                    {interimText}
                  </p>
                </div>
              ) : null}
            </>
          )}
        </div>

        {/* Save Bar */}
        <div className="mt-4 pt-4 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-3">
          <div className="flex-1 min-w-[200px]">
            <input
              type="text"
              className="input-base h-9"
              value={titleInput}
              onChange={(e) => setTitleInput(e.target.value)}
              placeholder="Title for this note (optional)"
              aria-label="Title for this note"
            />
          </div>

          <div className="flex items-center gap-2">
            {liveWordCount > 0 ? (
              <span className="tabular-nums text-xs text-[var(--text-tertiary)] mr-1">
                {liveWordCount} {liveWordCount === 1 ? 'word' : 'words'}
              </span>
            ) : null}
            <Button
              variant="ghost"
              size="sm"
              disabled={!fullText || isListening}
              onClick={clear}
            >
              <RotateCcw size={14} strokeWidth={1.75} />
              Clear
            </Button>
            <Button
              variant="secondary"
              size="sm"
              disabled={!fullText}
              onClick={() => void handleCopy()}
            >
              <Copy size={14} strokeWidth={1.75} />
              Copy
            </Button>
            <Button
              variant="primary"
              disabled={!fullText || createMutation.isPending}
              onClick={() => void handleSaveToHistory()}
            >
              <Save size={14} strokeWidth={1.75} />
              {createMutation.isPending ? 'Saving…' : 'Save Note'}
            </Button>
          </div>
        </div>
      </div>

      <ManualEntryModal open={manualModalOpen} onClose={() => setManualModalOpen(false)} />
    </section>
  );
}
