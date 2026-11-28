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
      className={
        isDrawer
          ? 'fixed inset-0 z-50 bg-black/40 flex justify-end'
          : 'fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4'
      }
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        className={
          isDrawer
            ? 'w-full max-w-xl h-full bg-[var(--bg-surface)] border-l border-[var(--border-default)] shadow-xl flex flex-col'
            : 'w-full max-w-lg max-h-[90vh] bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-xl shadow-lg flex flex-col'
        }
        role="dialog"
        aria-modal="true"
        aria-labelledby="dialog-heading"
      >
        <div className="px-5 py-4 border-b border-[var(--border-subtle)] flex items-center justify-between gap-3">
          <h2 id="dialog-heading" className="m-0 text-lg font-semibold">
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
        <div className="p-5 overflow-y-auto flex-1 flex flex-col gap-4">{children}</div>
        {footer ? (
          <div className="px-5 py-3.5 border-t border-[var(--border-subtle)] flex items-center justify-end gap-2">
            {footer}
          </div>
        ) : null}
      </div>
    </div>
  );
}
