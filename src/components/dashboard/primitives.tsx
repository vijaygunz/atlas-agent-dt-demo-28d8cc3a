import { useEffect, useRef, useState, type ReactNode } from "react";
import { Area, AreaChart, ResponsiveContainer } from "recharts";

import { cn } from "@/lib/utils";
import type { HeroTile, StatusTone } from "@/data/dashboard";

export const TONE_DOT: Record<StatusTone, string> = {
  green: "bg-primary",
  amber: "bg-[oklch(0.78_0.16_75)]",
  red: "bg-destructive",
};

export const TONE_STROKE: Record<StatusTone, string> = {
  green: "var(--primary)",
  amber: "oklch(0.78 0.16 75)",
  red: "var(--destructive)",
};

/** Staggered fade + slide-up wrapper. */
export function Reveal({
  delay = 0,
  className,
  children,
}: {
  delay?: number;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={cn("atlas-reveal min-w-0", className)} style={{ animationDelay: `${delay}ms` }}>
      {children}
    </div>
  );
}

/** Animated count-up. Renders the final value immediately on the server. */
export function CountUp({
  value,
  decimals = 0,
  prefix = "",
  suffix = "",
  durationMs = 900,
}: {
  value: number;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  durationMs?: number;
}) {
  const [display, setDisplay] = useState(value);
  const frame = useRef<number>(0);

  useEffect(() => {
    const start = performance.now();
    const tick = (t: number) => {
      const p = Math.min(1, (t - start) / durationMs);
      const eased = 1 - Math.pow(1 - p, 3);
      setDisplay(value * eased);
      if (p < 1) frame.current = requestAnimationFrame(tick);
    };
    frame.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame.current);
  }, [value, durationMs]);

  return (
    <span>
      {prefix}
      {display.toLocaleString("en-SG", {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
      })}
      {suffix}
    </span>
  );
}

function Ring({ pct, tone }: { pct: number; tone: StatusTone }) {
  const r = 26;
  const c = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(100, pct));
  return (
    <svg viewBox="0 0 64 64" className="size-16">
      <circle cx="32" cy="32" r={r} fill="none" stroke="var(--muted)" strokeWidth="6" />
      <circle
        cx="32"
        cy="32"
        r={r}
        fill="none"
        stroke={TONE_STROKE[tone]}
        strokeWidth="6"
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={c - (clamped / 100) * c}
        transform="rotate(-90 32 32)"
        className="atlas-ring"
        style={{ ["--ring-len" as string]: `${c}` }}
      />
    </svg>
  );
}

export function HeroMetric({
  tile,
  delay,
  tour,
}: {
  tile: HeroTile;
  delay: number;
  tour?: string;
}) {
  const decimals = tile.display.includes(".") ? 1 : 0;
  const numeric = Number(tile.display.replace(/[^\d.-]/g, ""));
  const suffix = tile.display.trim().endsWith("%") ? "%" : "";
  const good = tile.delta >= 0;

  return (
    <Reveal delay={delay}>
      <div
        data-tour={tour}
        className="relative overflow-hidden rounded-xl border border-border bg-card p-5 shadow-[var(--shadow-card)]"
      >
        <div className="absolute inset-x-0 bottom-0 h-16 opacity-25">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={tile.spark} margin={{ top: 0, right: 0, bottom: 0, left: 0 }}>
              <defs>
                <linearGradient id={`hero-${tile.id}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={TONE_STROKE[tile.tone]} stopOpacity={0.6} />
                  <stop offset="100%" stopColor={TONE_STROKE[tile.tone]} stopOpacity={0} />
                </linearGradient>
              </defs>
              <Area
                type="monotone"
                dataKey="y"
                stroke={TONE_STROKE[tile.tone]}
                strokeWidth={2}
                fill={`url(#hero-${tile.id})`}
                isAnimationActive
                animationDuration={900}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        <div className="relative flex items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className={cn("size-2 rounded-full", TONE_DOT[tile.tone])} />
              <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {tile.label}
              </span>
            </div>
            <div className="mt-3 text-4xl font-semibold tracking-tight tabular-nums">
              <CountUp value={numeric} decimals={decimals} suffix={suffix} />
              {tile.suffix ? (
                <span className="ml-1 text-lg text-muted-foreground">{tile.suffix}</span>
              ) : null}
            </div>
            <p
              className={cn(
                "mt-2 text-xs font-medium",
                good ? "text-primary" : "text-destructive",
              )}
            >
              {good ? "▲" : "▼"} {Math.abs(tile.delta)} {tile.deltaSuffix}
            </p>
          </div>
          <Ring pct={tile.ringPct} tone={tile.tone} />
        </div>

        <p className="relative mt-4 text-xs text-muted-foreground">{tile.footnote}</p>
      </div>
    </Reveal>
  );
}
