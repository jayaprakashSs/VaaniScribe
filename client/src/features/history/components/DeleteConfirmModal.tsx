import { Dialog } from '../../../components/ui/Dialog';
import { Button } from '../../../components/ui/Primitives';

export function DeleteConfirmModal({
  open,
  title,
  description,
  isDeleting,
  onConfirm,
  onClose,
}: {
  open: boolean;
  title: string;
  description: string;
  isDeleting: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={title}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={isDeleting}>
            Cancel
          </Button>
          <Button variant="danger" onClick={onConfirm} disabled={isDeleting}>
            {isDeleting ? 'Deleting...' : 'Delete'}
          </Button>
        </>
      }
    >
      <p className="m-0 text-sm text-[var(--text-secondary)]">{description}</p>
    </Dialog>
  );
}
