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
  primary:
    'bg-[var(--brand-600)] text-white border-transparent hover:bg-[var(--brand-500)] shadow-xs',
  secondary:
    'bg-[var(--bg-surface)] text-[var(--text-primary)] border-[var(--border-default)] hover:bg-[var(--bg-hover)] hover:border-[var(--border-strong)]',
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
    ? size === 'sm'
      ? 'h-8 w-8 p-0'
      : 'h-9 w-9 p-0'
    : size === 'sm'
      ? 'h-8 px-3 text-[13px]'
      : 'h-9 px-4 text-sm';

  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center gap-2 rounded-lg border font-medium whitespace-nowrap cursor-pointer transition-colors duration-150 disabled:opacity-50 disabled:cursor-not-allowed ${VARIANT_CLASSES[variant]} ${sizeClass} ${className}`}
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
      className={`inline-flex items-center gap-1.5 h-6 px-2.5 rounded-full border text-xs font-medium whitespace-nowrap ${BADGE_CLASSES[tone]} ${className}`}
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
      <div className="w-11 h-11 rounded-xl bg-[var(--bg-muted)] text-[var(--text-tertiary)] flex items-center justify-center mb-1">
        {icon}
      </div>
      <h3 className="m-0 text-[15px] font-semibold text-[var(--text-primary)]">{title}</h3>
      <p className="m-0 text-[13px] text-[var(--text-secondary)] max-w-xs leading-relaxed">
        {description}
      </p>
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  );
}

export function TableSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="divide-y divide-[var(--border-subtle)]">
      {Array.from({ length: rows }).map((_, idx) => (
        <div key={idx} className="px-5 py-4 flex flex-col gap-2 animate-pulse">
          <div className="flex items-center justify-between gap-3">
            <div className="h-4 w-2/5 rounded bg-[var(--bg-muted)]" />
            <div className="h-5 w-20 rounded-full bg-[var(--bg-muted)]" />
          </div>
          <div className="h-3 w-4/5 rounded bg-[var(--bg-muted)]" />
          <div className="h-3 w-1/3 rounded bg-[var(--bg-muted)]" />
        </div>
      ))}
    </div>
  );
}
