export function Meter({
  label,
  value,
  lowLabel,
  highLabel,
  tone,
}: {
  label: string;
  value: number;
  lowLabel: string;
  highLabel: string;
  tone: "accent" | "comfort";
}) {
  // Comfort reads red→green as it rises; arousal is neutral amber at any level.
  const color =
    tone === "comfort"
      ? value >= 66
        ? "var(--good)"
        : value >= 33
          ? "var(--warn)"
          : "var(--bad)"
      : "var(--accent)";

  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-sm font-medium text-ink">{label}</span>
        <span className="font-mono text-sm text-muted tabular-nums">
          {value}
        </span>
      </div>
      <div
        className="mt-2 h-2 w-full overflow-hidden rounded-full bg-panel-2"
        role="meter"
        aria-valuenow={value}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={label}
      >
        <div
          className="h-full rounded-full transition-[width] duration-700 ease-out"
          style={{ width: `${value}%`, background: color }}
        />
      </div>
      <div className="mt-1.5 flex justify-between text-[11px] text-muted">
        <span>{lowLabel}</span>
        <span>{highLabel}</span>
      </div>
    </div>
  );
}
