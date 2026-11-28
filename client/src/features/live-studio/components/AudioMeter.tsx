export function AudioMeter({
  levels,
  active,
}: {
  levels: number[];
  active: boolean;
}) {
  return (
    <div aria-hidden="true" className="flex items-center gap-[3px] h-6 px-1">
      {levels.map((level, idx) => {
        const clamped = active ? Math.max(0.14, Math.min(1, level)) : 0.14;
        return (
          <span
            key={idx}
            className={`w-[3px] rounded-sm transition-[height] duration-75 ${
              active ? 'bg-[var(--brand-600)]' : 'bg-[var(--border-strong)]'
            }`}
            style={{ height: `${Math.round(clamped * 22)}px` }}
          />
        );
      })}
    </div>
  );
}
