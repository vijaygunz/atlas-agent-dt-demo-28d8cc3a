import { AVAILABILITY_STYLES } from "@/data/definitions";
import { Badge } from "@/components/ui/badge";
import type { BenchState, ScheduleRow } from "@/data/resource-manager";
import { cn } from "@/lib/utils";
import { weekTooltip } from '@/data/calendar';

/** One cell per week in the rolling 13-week window, shaded by booked %. */
export function BookingStrip({ weekly }: { weekly: ScheduleRow["weekly"] }) {
  return (
    <div className="flex gap-0.5" aria-label="13-week bookings">
      {weekly.map((w) => (
        <span
          key={w.week}
          title={`${weekTooltip(w.week)}: ${w.availability.workingDays===0?'Outside working period':w.availability.state} · ${w.availability.freeDays.toFixed(1)} free days / ${w.availability.workingDays} working days · ${w.availability.availabilityFte.toFixed(2)} availability FTE`}
          className={cn(
            "h-4 w-3 shrink-0 rounded-[2px] border border-border",
            w.availability.workingDays===0?'bg-muted':AVAILABILITY_STYLES[w.availability.state],
          )}
        />
      ))}
    </div>
  );
}

export function BookingLegend() {
  return (
    <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
      {Object.entries(AVAILABILITY_STYLES).map(([state,style])=><span key={state} className="flex items-center gap-1.5"><span className={cn("size-3 rounded-sm border border-border",style)}/>{state}</span>)}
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
