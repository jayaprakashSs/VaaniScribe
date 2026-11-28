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
    <section className="surface-card" aria-labelledby="live-studio-heading">
      <div className="card-header">
        <div className="card-title-group">
          <h2 id="live-studio-heading" className="card-title">
            Voice to Text
          </h2>
          <p className="card-subtitle">
            Press Start Speaking and talk in Hindi, English, or a mix of both.
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          {liveState === 'listening' ? (
            <Badge tone="danger">
              <span className="live-dot recording" />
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

      <div className="card-body">
        <div className="studio-controls">
          <div className="studio-left">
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

            <div className="meter-box">
              <AudioMeter levels={levels} active={liveState === 'listening'} />
              <span className="tabular-nums" style={{ fontSize: 13, fontWeight: 500 }}>
                {formatDuration(elapsedSeconds)}
              </span>
            </div>
          </div>

          <div className="studio-right">
            <div style={{ minWidth: 170 }}>
              <select
                id="language-mode"
                className="select"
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

            <div style={{ minWidth: 165 }}>
              <select
                id="stt-engine"
                className="select"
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
          <div className="alert alert-error" style={{ marginTop: 14 }} role="alert">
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

        <div className="transcript-stage" aria-live="polite" aria-label="Live text output">
          {segments.length === 0 && !interimText ? (
            <p className="transcript-placeholder">
              Your words will appear here as you speak. Example: &ldquo;Aaj ki meeting 4 PM par
              rakhte hain, please send the link.&rdquo;
            </p>
          ) : (
            <>
              {segments.map((seg) => (
                <div key={seg.id} className="segment-row">
                  <span className="segment-time">{formatDuration(seg.timestampMs / 1000)}</span>
                  <div style={{ flex: 1 }}>
                    <p className="segment-text">{seg.text}</p>
                  </div>
                  <Badge tone="neutral">{formatLanguageLabel(seg.language)}</Badge>
                </div>
              ))}
              {interimText ? (
                <div className="segment-row interim">
                  <span className="segment-time">...</span>
                  <p className="segment-text">{interimText}</p>
                </div>
              ) : null}
            </>
          )}
        </div>

        <div className="studio-footer">
          <div style={{ flex: 1, minWidth: 220, maxWidth: 400 }}>
            <input
              type="text"
              className="input"
              value={titleInput}
              onChange={(e) => setTitleInput(e.target.value)}
              placeholder="Title for this note (optional)"
              aria-label="Title for this note"
            />
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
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
