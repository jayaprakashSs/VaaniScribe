import { X } from 'lucide-react';
import { useEffect, type ReactNode } from 'react';
import { Button } from './Primitives';

interface DialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
  variant?: 'modal' | 'drawer';
}

export function Dialog({
  open,
  onClose,
  title,
  children,
  footer,
  variant = 'modal',
}: DialogProps) {
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const isDrawer = variant === 'drawer';

  return (
    <div
      className={isDrawer ? 'drawer-backdrop' : 'backdrop'}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        className={isDrawer ? 'drawer-panel' : 'modal-panel'}
        role="dialog"
        aria-modal="true"
        aria-labelledby="dialog-heading"
      >
        <div className="dialog-header">
          <h2 id="dialog-heading" className="dialog-title">
            {title}
          </h2>
          <Button
            variant="ghost"
            size="sm"
            iconOnly
            aria-label="Close dialog"
            onClick={onClose}
          >
            <X size={16} strokeWidth={1.75} />
          </Button>
        </div>
        <div className="dialog-body">{children}</div>
        {footer ? <div className="dialog-footer">{footer}</div> : null}
      </div>
    </div>
  );
}
