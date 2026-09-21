import { cn } from "@/lib/utils";
import type { RagStatus } from "@/data/reports";

const STATUS_STROKE: Record<RagStatus, string> = {
  green: "var(--primary)",
  amber: "oklch(0.78 0.16 75)",
  red: "var(--destructive)",
};

export function ProgressRing({
  value,
  status,
  label,
  size = 68,
}: {
  value: number;
  status: RagStatus;
  label: string;
  size?: number;
}) {
  const clamped = Math.max(0, Math.min(100, value));
  const stroke = 7;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;

  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="var(--muted)"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={STATUS_STROKE[status]}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={`${(clamped / 100) * c} ${c}`}
        />
      </svg>
      <span
        className={cn(
          "absolute inset-0 flex items-center justify-center text-xs font-semibold tabular-nums",
        )}
        aria-label={label}
      >
        {Math.round(clamped)}%
      </span>
    </div>
  );
}
