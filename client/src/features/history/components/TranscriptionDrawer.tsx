import { Copy, Download, Save, Square, Trash2, Volume2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Dialog } from '../../../components/ui/Dialog';
import { Badge, Button } from '../../../components/ui/Primitives';
import { useToast } from '../../../components/ui/Toast';
import {
  formatAbsoluteTime,
  formatDuration,
  formatLanguageLabel,
  formatNumber,
} from '../../../lib/format';
import {
  type TranscriptionRecord,
  useDeleteTranscriptionMutation,
  useUpdateTranscriptionMutation,
} from '../api/transcriptions.api';
import { DeleteConfirmModal } from './DeleteConfirmModal';

export function TranscriptionDrawer({
  record,
  serverTtsAvailable,
  onClose,
}: {
  record: TranscriptionRecord | null;
  serverTtsAvailable: boolean;
  onClose: () => void;
}) {
  const { pushToast } = useToast();
  const updateMutation = useUpdateTranscriptionMutation();
  const deleteMutation = useDeleteTranscriptionMutation();

  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [primaryLanguage, setPrimaryLanguage] = useState('multilingual');
  const [notes, setNotes] = useState('');
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [speechRate, setSpeechRate] = useState(1);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    if (record) {
      setTitle(record.title);
      setContent(record.content);
      setPrimaryLanguage(record.primaryLanguage);
      setNotes(record.notes ?? '');
    }
    return () => {
      stopPlayback();
    };
  }, [record]);

  const stopPlayback = () => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    setIsSpeaking(false);
  };

  const handleReadAloud = async () => {
    if (!content.trim()) return;
    if (isSpeaking) {
      stopPlayback();
      return;
    }

    if (serverTtsAvailable) {
      try {
        setIsSpeaking(true);
        const response = await fetch('/api/v1/tts/synthesize', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: content, speed: speechRate }),
        });
        if (!response.ok) {
          throw new Error('Server TTS failed');
        }
        const blob = await response.blob();
        const url = URL.createObjectURL(blob);
        const audio = new Audio(url);
        audioRef.current = audio;
        audio.onended = () => {
          URL.revokeObjectURL(url);
          setIsSpeaking(false);
        };
        audio.onerror = () => {
          URL.revokeObjectURL(url);
          setIsSpeaking(false);
        };
        await audio.play();
        return;
      } catch {
        setIsSpeaking(false);
      }
    }

    if (!('speechSynthesis' in window)) {
      pushToast('Text-to-Speech is not supported in this browser.', 'error');
      return;
    }

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(content);
    utterance.rate = speechRate;
    const hasDevanagari = /[\u0900-\u097F]/.test(content);
    utterance.lang = hasDevanagari || primaryLanguage === 'hi-IN' ? 'hi-IN' : 'en-IN';
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);
    setIsSpeaking(true);
    window.speechSynthesis.speak(utterance);
  };

  const handleSave = async () => {
    if (!record) return;
    if (!title.trim() || !content.trim()) {
      pushToast('Title and transcript content cannot be empty.', 'error');
      return;
    }
    try {
      await updateMutation.mutateAsync({
        id: record.id,
        payload: {
          title: title.trim(),
          content: content.trim(),
          primaryLanguage,
          notes: notes.trim() || null,
        },
      });
      pushToast('Saved changes to transcription', 'success');
      onClose();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Failed to update record', 'error');
    }
  };

  const handleDelete = async () => {
    if (!record) return;
    try {
      await deleteMutation.mutateAsync(record.id);
      setConfirmDeleteOpen(false);
      pushToast('Transcription deleted', 'info');
      onClose();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Failed to delete record', 'error');
    }
  };

  const handleExportTxt = () => {
    if (!record) return;
    const blob = new Blob(
      [
        `Title: ${title}\nLanguage: ${primaryLanguage}\nProvider: ${record.provider}\nCreated: ${record.createdAt}\n\n${content}\n`,
      ],
      { type: 'text/plain;charset=utf-8' },
    );
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${title.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'transcript'}.txt`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <>
      <Dialog
        open={Boolean(record)}
        onClose={() => {
          stopPlayback();
          onClose();
        }}
        title="Edit Transcription"
        variant="drawer"
        footer={
          <div
            style={{
              width: '100%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 8,
            }}
          >
            <Button
              variant="danger-outline"
              size="sm"
              onClick={() => setConfirmDeleteOpen(true)}
            >
              <Trash2 size={14} strokeWidth={1.75} />
              Delete
            </Button>
            <div style={{ display: 'flex', gap: 8 }}>
              <Button
                variant="secondary"
                onClick={() => {
                  stopPlayback();
                  onClose();
                }}
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                disabled={updateMutation.isPending}
                onClick={() => void handleSave()}
              >
                <Save size={14} strokeWidth={1.75} />
                {updateMutation.isPending ? 'Saving...' : 'Save Changes'}
              </Button>
            </div>
          </div>
        }
      >
        {record ? (
          <>
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                gap: 8,
                paddingBottom: 12,
                borderBottom: '1px solid var(--border-subtle)',
              }}
            >
              <Badge tone="brand">{record.provider}</Badge>
              {record.detectedLanguages.map((lang) => (
                <Badge key={lang} tone="neutral">
                  {formatLanguageLabel(lang)}
                </Badge>
              ))}
              <span className="tabular-nums" style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                {formatNumber(record.wordCount)} words · {formatDuration(record.durationSeconds)} ·{' '}
                {formatAbsoluteTime(record.createdAt)}
              </span>
            </div>

            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                gap: 8,
                padding: 12,
                borderRadius: 'var(--radius-sm)',
                backgroundColor: 'var(--bg-muted)',
              }}
            >
              <Button
                variant={isSpeaking ? 'danger' : 'secondary'}
                size="sm"
                onClick={() => void handleReadAloud()}
              >
                {isSpeaking ? (
                  <>
                    <Square size={14} strokeWidth={1.75} />
                    Stop Audio
                  </>
                ) : (
                  <>
                    <Volume2 size={14} strokeWidth={1.75} />
                    Read Aloud (TTS)
                  </>
                )}
              </Button>

              <select
                className="select"
                style={{ width: 96, height: 32, fontSize: 13 }}
                value={speechRate}
                onChange={(e) => setSpeechRate(Number(e.target.value))}
                aria-label="Playback speed"
              >
                <option value={0.85}>0.85x</option>
                <option value={1}>1.0x</option>
                <option value={1.25}>1.25x</option>
                <option value={1.5}>1.5x</option>
              </select>

              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  void navigator.clipboard.writeText(content);
                  pushToast('Copied transcript text', 'info');
                }}
              >
                <Copy size={14} strokeWidth={1.75} />
                Copy
              </Button>

              <Button variant="ghost" size="sm" onClick={handleExportTxt}>
                <Download size={14} strokeWidth={1.75} />
                Export .txt
              </Button>
            </div>

            <div className="field">
              <label htmlFor="drawer-title" className="field-label">
                Title
              </label>
              <input
                id="drawer-title"
                className="input"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={200}
              />
            </div>

            <div className="field">
              <label htmlFor="drawer-language" className="field-label">
                Primary Language
              </label>
              <select
                id="drawer-language"
                className="select"
                value={primaryLanguage}
                onChange={(e) => setPrimaryLanguage(e.target.value)}
              >
                <option value="multilingual">Multilingual (Hindi + English)</option>
                <option value="hi-IN">Hindi</option>
                <option value="en-IN">English (India)</option>
                <option value="en-US">English (US)</option>
                <option value="en">English</option>
                <option value="hi">Hindi</option>
              </select>
            </div>

            <div className="field">
              <label htmlFor="drawer-content" className="field-label">
                Transcript Content
              </label>
              <textarea
                id="drawer-content"
                className="textarea"
                style={{ minHeight: 180 }}
                value={content}
                onChange={(e) => setContent(e.target.value)}
              />
            </div>

            <div className="field">
              <label htmlFor="drawer-notes" className="field-label">
                Notes <span className="field-hint">(optional)</span>
              </label>
              <textarea
                id="drawer-notes"
                className="textarea"
                style={{ minHeight: 72 }}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Add summary or context notes..."
              />
            </div>
          </>
        ) : null}
      </Dialog>

      <DeleteConfirmModal
        open={confirmDeleteOpen}
        title="Delete transcription?"
        description="This permanently removes the transcript record from the database. This action cannot be undone."
        isDeleting={deleteMutation.isPending}
        onConfirm={() => void handleDelete()}
        onClose={() => setConfirmDeleteOpen(false)}
      />
    </>
  );
}
