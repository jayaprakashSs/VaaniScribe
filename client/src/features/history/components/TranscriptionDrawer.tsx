import { Copy, Download, Save, Square, Trash2, Volume2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Dialog } from '../../../components/ui/Dialog';
import { Badge, Button } from '../../../components/ui/Primitives';
import { useToast } from '../../../components/ui/Toast';
import {
  formatAbsoluteTime,
  formatDuration,
  formatLanguageLabel,
} from '../../../lib/format';
import { downloadTranscription, type ExportFormat } from '../../../lib/export';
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
      pushToast('Audio playback is not supported in this browser.', 'error');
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
      pushToast('Title and text cannot be empty.', 'error');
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
      pushToast('Note saved', 'success');
      onClose();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Could not save note', 'error');
    }
  };

  const handleDelete = async () => {
    if (!record) return;
    try {
      await deleteMutation.mutateAsync(record.id);
      setConfirmDeleteOpen(false);
      pushToast('Note deleted', 'info');
      onClose();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Could not delete note', 'error');
    }
  };

  const handleExport = (format: ExportFormat) => {
    if (!record) return;
    downloadTranscription(record, title, content, notes, format);
    pushToast(`Downloaded as .${format}`, 'info');
  };

  return (
    <>
      <Dialog
        open={Boolean(record)}
        onClose={() => {
          stopPlayback();
          onClose();
        }}
        title="Edit Note"
        variant="drawer"
        footer={
          <div className="w-full flex items-center justify-between gap-2">
            <Button
              variant="danger-outline"
              size="sm"
              onClick={() => setConfirmDeleteOpen(true)}
            >
              <Trash2 size={14} strokeWidth={1.75} />
              Delete
            </Button>
            <div className="flex gap-2">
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
                {updateMutation.isPending ? 'Saving...' : 'Save'}
              </Button>
            </div>
          </div>
        }
      >
        {record ? (
          <>
            <div className="flex flex-wrap items-center gap-2 pb-3 border-b border-[var(--border-subtle)]">
              {record.detectedLanguages.map((lang) => (
                <Badge key={lang} tone="brand">
                  {formatLanguageLabel(lang)}
                </Badge>
              ))}
              <span className="tabular-nums text-xs text-[var(--text-secondary)]">
                {formatDuration(record.durationSeconds)} · {formatAbsoluteTime(record.createdAt)}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2 p-3 rounded-lg bg-[var(--bg-muted)] border border-[var(--border-subtle)]">
              <Button
                variant={isSpeaking ? 'danger' : 'primary'}
                size="sm"
                onClick={() => void handleReadAloud()}
              >
                {isSpeaking ? (
                  <>
                    <Square size={14} strokeWidth={1.75} />
                    Stop
                  </>
                ) : (
                  <>
                    <Volume2 size={14} strokeWidth={1.75} />
                    Listen
                  </>
                )}
              </Button>

              <select
                className="input-base w-24 h-8 text-[13px] py-1"
                value={speechRate}
                onChange={(e) => setSpeechRate(Number(e.target.value))}
                aria-label="Speed"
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
                  pushToast('Copied to clipboard', 'info');
                }}
              >
                <Copy size={14} strokeWidth={1.75} />
                Copy
              </Button>

              <Button variant="ghost" size="sm" onClick={() => handleExport('txt')}>
                <Download size={14} strokeWidth={1.75} />
                TXT
              </Button>
              <Button variant="ghost" size="sm" onClick={() => handleExport('md')}>
                <Download size={14} strokeWidth={1.75} />
                MD
              </Button>
              <Button variant="ghost" size="sm" onClick={() => handleExport('json')}>
                <Download size={14} strokeWidth={1.75} />
                JSON
              </Button>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="drawer-title" className="text-[13px] font-medium">
                Title
              </label>
              <input
                id="drawer-title"
                className="input-base h-9"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={200}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="drawer-language" className="text-[13px] font-medium">
                Language
              </label>
              <select
                id="drawer-language"
                className="input-base h-9"
                value={primaryLanguage}
                onChange={(e) => setPrimaryLanguage(e.target.value)}
              >
                <option value="multilingual">Hindi + English</option>
                <option value="hi-IN">Hindi</option>
                <option value="en-IN">English (India)</option>
                <option value="en-US">English (US)</option>
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="drawer-content" className="text-[13px] font-medium">
                Text
              </label>
              <textarea
                id="drawer-content"
                className="input-base min-h-[180px] resize-y leading-relaxed"
                value={content}
                onChange={(e) => setContent(e.target.value)}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="drawer-notes" className="text-[13px] font-medium">
                Extra Notes{' '}
                <span className="text-xs font-normal text-[var(--text-secondary)]">(optional)</span>
              </label>
              <textarea
                id="drawer-notes"
                className="input-base min-h-[72px] resize-y leading-relaxed"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Add any extra details..."
              />
            </div>
          </>
        ) : null}
      </Dialog>

      <DeleteConfirmModal
        open={confirmDeleteOpen}
        title="Delete note?"
        description="This note will be permanently deleted."
        isDeleting={deleteMutation.isPending}
        onConfirm={() => void handleDelete()}
        onClose={() => setConfirmDeleteOpen(false)}
      />
    </>
  );
}
