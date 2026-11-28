import { useState, type FormEvent } from 'react';
import { Dialog } from '../../../components/ui/Dialog';
import { Button } from '../../../components/ui/Primitives';
import { useToast } from '../../../components/ui/Toast';
import { useCreateTranscriptionMutation } from '../../history/api/transcriptions.api';

export function ManualEntryModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { pushToast } = useToast();
  const createMutation = useCreateTranscriptionMutation();

  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [primaryLanguage, setPrimaryLanguage] = useState('multilingual');
  const [notes, setNotes] = useState('');
  const [touchedContent, setTouchedContent] = useState(false);

  const contentError =
    touchedContent && !content.trim() ? 'Please enter some text before saving.' : null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setTouchedContent(true);
    if (!content.trim()) return;

    try {
      await createMutation.mutateAsync({
        ...(title.trim() ? { title: title.trim() } : {}),
        content: content.trim(),
        primaryLanguage,
        provider: 'manual-entry',
        durationSeconds: 0,
        notes: notes.trim() || null,
      });
      pushToast('Note saved', 'success');
      setTitle('');
      setContent('');
      setNotes('');
      setTouchedContent(false);
      onClose();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Could not save note', 'error');
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Add Note"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="primary"
            type="submit"
            form="manual-transcription-form"
            disabled={createMutation.isPending}
          >
            {createMutation.isPending ? 'Saving...' : 'Save Note'}
          </Button>
        </>
      }
    >
      <form
        id="manual-transcription-form"
        onSubmit={(e) => void handleSubmit(e)}
        className="flex flex-col gap-3.5"
      >
        <div className="flex flex-col gap-1.5">
          <label htmlFor="manual-title" className="text-[13px] font-medium">
            Title <span className="text-xs font-normal text-[var(--text-secondary)]">(optional)</span>
          </label>
          <input
            id="manual-title"
            className="input-base h-9"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g., Morning Call"
            maxLength={200}
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="manual-language" className="text-[13px] font-medium">
            Language
          </label>
          <select
            id="manual-language"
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
          <label htmlFor="manual-content" className="text-[13px] font-medium">
            Text
          </label>
          <textarea
            id="manual-content"
            className="input-base min-h-[120px] resize-y leading-relaxed"
            value={content}
            onBlur={() => setTouchedContent(true)}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Type or paste Hindi and English text here..."
          />
          {contentError ? (
            <span className="text-xs text-[var(--danger-600)]">{contentError}</span>
          ) : null}
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="manual-notes" className="text-[13px] font-medium">
            Extra Notes{' '}
            <span className="text-xs font-normal text-[var(--text-secondary)]">(optional)</span>
          </label>
          <input
            id="manual-notes"
            className="input-base h-9"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Optional reminder or context"
          />
        </div>
      </form>
    </Dialog>
  );
}
