import type { ButtonHTMLAttributes, ReactNode } from 'react';

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'danger-outline';
type ButtonSize = 'md' | 'sm';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  iconOnly?: boolean;
  children: ReactNode;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary: 'bg-[var(--brand-600)] text-white border-transparent hover:bg-[var(--brand-500)]',
  secondary:
    'bg-[var(--bg-surface)] text-[var(--text-primary)] border-[var(--border-default)] hover:bg-[var(--bg-hover)]',
  ghost:
    'bg-transparent text-[var(--text-secondary)] border-transparent hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]',
  danger: 'bg-[var(--danger-600)] text-white border-transparent hover:opacity-90',
  'danger-outline':
    'bg-[var(--bg-surface)] text-[var(--danger-600)] border-[var(--border-default)] hover:bg-[var(--danger-50)] hover:border-[var(--danger-600)]',
};

export function Button({
  variant = 'secondary',
  size = 'md',
  iconOnly = false,
  className = '',
  type = 'button',
  children,
  ...rest
}: ButtonProps) {
  const sizeClass = iconOnly
    ? 'h-8 w-8 p-0'
    : size === 'sm'
      ? 'h-8 px-2.5 text-[13px]'
      : 'h-9 px-3.5 text-sm';

  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center gap-2 rounded-md border font-medium whitespace-nowrap cursor-pointer transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${VARIANT_CLASSES[variant]} ${sizeClass} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}

type BadgeTone = 'neutral' | 'brand' | 'success' | 'warning' | 'danger' | 'info';

const BADGE_CLASSES: Record<BadgeTone, string> = {
  neutral: 'bg-[var(--bg-muted)] text-[var(--text-secondary)] border-[var(--border-subtle)]',
  brand: 'bg-[var(--brand-50)] text-[var(--brand-600)] border-transparent',
  success: 'bg-[var(--success-50)] text-[var(--success-600)] border-transparent',
  warning: 'bg-[var(--warning-50)] text-[var(--warning-600)] border-transparent',
  danger: 'bg-[var(--danger-50)] text-[var(--danger-600)] border-transparent',
  info: 'bg-[var(--info-50)] text-[var(--info-600)] border-transparent',
};

export function Badge({
  tone = 'neutral',
  children,
  className = '',
}: {
  tone?: BadgeTone;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 h-5.5 px-2 rounded-md border text-xs font-medium whitespace-nowrap ${BADGE_CLASSES[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="px-6 py-12 text-center flex flex-col items-center gap-2.5">
      <div className="text-[var(--text-tertiary)]">{icon}</div>
      <h3 className="m-0 text-base font-semibold text-[var(--text-primary)]">{title}</h3>
      <p className="m-0 text-sm text-[var(--text-secondary)] max-w-md">{description}</p>
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  );
}

export function TableSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="p-5 flex flex-col gap-4">
      {Array.from({ length: rows }).map((_, idx) => (
        <div
          key={idx}
          className="grid grid-cols-[2fr_1fr_80px_100px] gap-4 items-center animate-pulse"
        >
          <div className="flex flex-col gap-1.5">
            <div className="h-3.5 w-3/5 rounded bg-[var(--bg-muted)]" />
            <div className="h-2.5 w-5/6 rounded bg-[var(--bg-muted)]" />
          </div>
          <div className="h-3.5 w-3/4 rounded bg-[var(--bg-muted)]" />
          <div className="h-3.5 w-3/5 rounded bg-[var(--bg-muted)] ml-auto" />
          <div className="h-3.5 w-4/5 rounded bg-[var(--bg-muted)] ml-auto" />
        </div>
      ))}
    </div>
  );
}
