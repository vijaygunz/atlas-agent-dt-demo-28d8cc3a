import { Badge } from "@/components/ui/badge";
import type { BenchState, ScheduleRow } from "@/data/resource-manager";
import { cn } from "@/lib/utils";

/** One cell per week in the rolling 13-week window, shaded by booked %. */
export function BookingStrip({ weekly }: { weekly: ScheduleRow["weekly"] }) {
  return (
    <div className="flex gap-0.5" aria-label="13-week bookings">
      {weekly.map((w) => (
        <span
          key={w.week}
          title={w.leave ? `Week ${w.week + 1}: on leave` : `Week ${w.week + 1}: ${w.pct}% booked`}
          className={cn(
            "h-4 w-3 shrink-0 rounded-[2px] border border-border",
            w.leave
              ? "bg-[repeating-linear-gradient(45deg,var(--muted-foreground)_0_1px,transparent_1px_4px)] opacity-60"
              : w.pct >= 100
                ? "bg-primary"
                : w.pct >= 50
                  ? "bg-primary/55"
                  : w.pct > 0
                    ? "bg-primary/25"
                    : "bg-secondary",
          )}
        />
      ))}
    </div>
  );
}

export function BookingLegend() {
  return (
    <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
      {[
        ["bg-primary", "Fully booked"],
        ["bg-primary/55", "50–99%"],
        ["bg-primary/25", "Under 50%"],
        ["bg-secondary", "Free"],
      ].map(([c, l]) => (
        <span key={l} className="flex items-center gap-1.5">
          <span className={cn("h-3 w-3 rounded-[2px] border border-border", c)} />
          {l}
        </span>
      ))}
      <span className="flex items-center gap-1.5">
        <span className="h-3 w-3 rounded-[2px] border border-border bg-[repeating-linear-gradient(45deg,var(--muted-foreground)_0_1px,transparent_1px_4px)] opacity-60" />
        Leave
      </span>
    </div>
  );
}

const BENCH_STYLE: Record<BenchState, string> = {
  "On bench": "border-destructive/40 bg-destructive/10 text-destructive",
  "Partly free": "border-[oklch(0.78_0.16_75)]/40 bg-[oklch(0.78_0.16_75)]/10 text-[oklch(0.55_0.13_75)]",
  "Fully booked": "border-primary/40 bg-primary/10 text-primary",
};

export function BenchBadge({ state }: { state: BenchState }) {
  return (
    <Badge variant="outline" className={cn("font-normal", BENCH_STYLE[state])}>
      {state}
    </Badge>
  );
}
