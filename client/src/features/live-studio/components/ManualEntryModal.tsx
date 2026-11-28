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
        style={{ display: 'flex', flexDirection: 'column', gap: 14 }}
      >
        <div className="field">
          <label htmlFor="manual-title" className="field-label">
            Title <span className="field-hint">(optional)</span>
          </label>
          <input
            id="manual-title"
            className="input"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g., Morning Call"
            maxLength={200}
          />
        </div>

        <div className="field">
          <label htmlFor="manual-language" className="field-label">
            Language
          </label>
          <select
            id="manual-language"
            className="select"
            value={primaryLanguage}
            onChange={(e) => setPrimaryLanguage(e.target.value)}
          >
            <option value="multilingual">Hindi + English</option>
            <option value="hi-IN">Hindi</option>
            <option value="en-IN">English (India)</option>
            <option value="en-US">English (US)</option>
          </select>
        </div>

        <div className="field">
          <label htmlFor="manual-content" className="field-label">
            Text
          </label>
          <textarea
            id="manual-content"
            className="textarea"
            value={content}
            onBlur={() => setTouchedContent(true)}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Type or paste Hindi and English text here..."
          />
          {contentError ? <span className="field-error">{contentError}</span> : null}
        </div>

        <div className="field">
          <label htmlFor="manual-notes" className="field-label">
            Extra Notes <span className="field-hint">(optional)</span>
          </label>
          <input
            id="manual-notes"
            className="input"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Optional reminder or context"
          />
        </div>
      </form>
    </Dialog>
  );
}
