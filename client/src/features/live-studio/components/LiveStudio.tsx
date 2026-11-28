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

export function LiveStudio({
  serverSttAvailable,
}: {
  serverSttAvailable: boolean;
}) {
  const { pushToast } = useToast();
  const createMutation = useCreateTranscriptionMutation();

  const [languageHint, setLanguageHint] = useState<LanguageHint>('multilingual');
  const [engine, setEngine] = useState<EnginePreference>(
    serverSttAvailable ? 'server' : 'browser',
  );
  const [titleInput, setTitleInput] = useState('');
  const [manualModalOpen, setManualModalOpen] = useState(false);

  const {
    liveState,
    activeProvider,
    segments,
    interimText,
    fullText,
    elapsedSeconds,
    levels,
    errorMessage,
    start,
    stop,
    clear,
  } = useLiveTranscription();

  const isListening = liveState === 'listening' || liveState === 'connecting';

  const handleToggle = async () => {
    if (isListening) {
      await stop();
    } else {
      await start(languageHint, engine);
    }
  };

  const handleSaveToHistory = async () => {
    if (!fullText) return;
    if (isListening) {
      await stop();
    }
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
    <section
      className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-lg"
      aria-labelledby="live-studio-heading"
    >
      <div className="px-5 py-4 border-b border-[var(--border-subtle)] flex items-center justify-between gap-4 flex-wrap">
        <div className="flex flex-col gap-0.5">
          <h2 id="live-studio-heading" className="m-0 text-base font-semibold tracking-tight">
            Voice to Text
          </h2>
          <p className="m-0 text-[13px] text-[var(--text-secondary)]">
            Press Start Speaking and talk in Hindi, English, or a mix of both.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {liveState === 'listening' ? (
            <Badge tone="danger">
              <span className="w-2 h-2 rounded-full bg-[var(--danger-600)] animate-pulse" />
              Listening
            </Badge>
          ) : liveState === 'connecting' ? (
            <Badge tone="brand">Starting mic...</Badge>
          ) : null}

          <Button variant="secondary" size="sm" onClick={() => setManualModalOpen(true)}>
            <FilePlus2 size={14} strokeWidth={1.75} />
            Type Note
          </Button>
        </div>
      </div>

      <div className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <Button
              variant={isListening ? 'danger' : 'primary'}
              onClick={() => void handleToggle()}
            >
              {isListening ? (
                <>
                  <Square size={15} strokeWidth={1.75} />
                  Stop
                </>
              ) : (
                <>
                  <Mic size={15} strokeWidth={1.75} />
                  Start Speaking
                </>
              )}
            </Button>

            <div className="flex items-center gap-3 px-3 py-1.5 rounded-md bg-[var(--bg-muted)] border border-[var(--border-subtle)]">
              <AudioMeter levels={levels} active={liveState === 'listening'} />
              <span className="tabular-nums text-[13px] font-medium">
                {formatDuration(elapsedSeconds)}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="min-w-[170px]">
              <select
                id="language-mode"
                className="input-base h-9"
                value={languageHint}
                disabled={isListening}
                onChange={(e) => setLanguageHint(e.target.value as LanguageHint)}
                aria-label="Spoken language"
              >
                <option value="multilingual">Hindi + English</option>
                <option value="hi-IN">Hindi</option>
                <option value="en-IN">English (India)</option>
                <option value="en-US">English (US)</option>
                <option value="auto">Auto-Detect</option>
              </select>
            </div>

            <div className="min-w-[165px]">
              <select
                id="stt-engine"
                className="input-base h-9"
                value={engine}
                disabled={isListening}
                onChange={(e) => setEngine(e.target.value as EnginePreference)}
                aria-label="Voice mode"
              >
                <option value="server">Cloud AI Voice</option>
                <option value="browser">Browser Voice</option>
              </select>
            </div>
          </div>
        </div>

        {errorMessage ? (
          <div
            className="mt-3.5 px-4 py-3 rounded-md border border-[var(--danger-600)] bg-[var(--danger-50)] text-[var(--danger-600)] flex items-start justify-between gap-3 text-sm"
            role="alert"
          >
            <span>{errorMessage}</span>
            {engine === 'server' ? (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setEngine('browser');
                  void start(languageHint, 'browser');
                }}
              >
                Use Browser Voice
              </Button>
            ) : null}
          </div>
        ) : null}

        <div
          className="mt-4 border border-[var(--border-subtle)] rounded-lg bg-[var(--bg-app)] min-h-[168px] max-h-[300px] overflow-y-auto p-4 flex flex-col gap-2.5"
          aria-live="polite"
          aria-label="Live text output"
        >
          {segments.length === 0 && !interimText ? (
            <p className="text-[var(--text-secondary)] text-sm my-auto">
              Your words will appear here as you speak. Example: &ldquo;Aaj ki meeting 4 PM par
              rakhte hain, please send the link.&rdquo;
            </p>
          ) : (
            <>
              {segments.map((seg) => (
                <div key={seg.id} className="flex items-start gap-3 px-2 py-1.5 rounded-md">
                  <span className="font-mono text-xs text-[var(--text-tertiary)] pt-0.5 shrink-0">
                    {formatDuration(seg.timestampMs / 1000)}
                  </span>
                  <div className="flex-1">
                    <p className="m-0 text-[15px] leading-relaxed text-[var(--text-primary)] break-words">
                      {seg.text}
                    </p>
                  </div>
                  <Badge tone="neutral">{formatLanguageLabel(seg.language)}</Badge>
                </div>
              ))}
              {interimText ? (
                <div className="flex items-start gap-3 px-2 py-1.5 rounded-md bg-[var(--brand-50)]">
                  <span className="font-mono text-xs text-[var(--text-tertiary)] pt-0.5 shrink-0">
                    ...
                  </span>
                  <p className="m-0 text-[15px] leading-relaxed text-[var(--text-primary)] break-words">
                    {interimText}
                  </p>
                </div>
              ) : null}
            </>
          )}
        </div>

        <div className="mt-4 pt-4 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-3">
          <div className="flex-1 min-w-[220px] max-w-[400px]">
            <input
              type="text"
              className="input-base h-9"
              value={titleInput}
              onChange={(e) => setTitleInput(e.target.value)}
              placeholder="Title for this note (optional)"
              aria-label="Title for this note"
            />
          </div>

          <div className="flex items-center gap-2 flex-wrap">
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
              <Save size={15} strokeWidth={1.75} />
              {createMutation.isPending ? 'Saving...' : 'Save Note'}
            </Button>
          </div>
        </div>
      </div>

      <ManualEntryModal open={manualModalOpen} onClose={() => setManualModalOpen(false)} />
    </section>
  );
}
