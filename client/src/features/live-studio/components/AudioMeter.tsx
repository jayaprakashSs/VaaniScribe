export function AudioMeter({
  levels,
  active,
}: {
  levels: number[];
  active: boolean;
}) {
  return (
    <div
      aria-hidden="true"
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 3,
        height: 24,
        padding: '0 4px',
      }}
    >
      {levels.map((level, idx) => {
        const clamped = active ? Math.max(0.14, Math.min(1, level)) : 0.14;
        return (
          <span
            key={idx}
            style={{
              width: 3,
              height: `${Math.round(clamped * 22)}px`,
              borderRadius: 2,
              backgroundColor: active ? 'var(--brand-600)' : 'var(--border-strong)',
              transition: 'height 80ms ease',
            }}
          />
        );
      })}
    </div>
  );
}
