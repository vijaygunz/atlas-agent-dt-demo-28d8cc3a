import { getRegionProfile, countryInRegion, getActiveRegion } from '@/config/regions';
import { getSeaAlerts } from './sea-alerts';
/**
 * Resource Manager alerts, computed from allocations, leave and pipeline:
 * roll-offs, over-allocation, soft-bookings during leave and sold work
 * starting soon with nothing placed. Read-only — no actions are taken.
 */
import { weeks,displayWeek } from "./calendar";
import { weeklyAvailability } from './definitions';
import { getOpenDemand } from "./resource-manager";
import { getDecision } from "./role-fill";
import { allocations, practitioners } from "./seed";
import { getAllocatedPercent, isOnLeave } from "./selectors";
import type { Practitioner } from "./types";

export type Severity = "High" | "Medium" | "Low";

export interface Alert {
  id: string;
  severity: Severity;
  kind: string;
  text: string;
  week: number;
  action: string;
}

const free = (p: Practitioner, w: number) => weeklyAvailability(p,w,allocations).freeDays;
const wk = displayWeek;

export function getAlerts(filter: (p: Practitioner) => boolean = () => true): Alert[] {
  if(getActiveRegion()==='SEA')return getSeaAlerts(filter);
  const out: Alert[] = [];
  for (const p of practitioners.filter(p=>countryInRegion(p.homeCountry||p.country)&&filter(p))) {
    for (let w = 1; w < getRegionProfile().forecastWeeks; w += 1) {
      const jump = free(p, w) - free(p, w - 1);
      const bookedLater = allocations.some((a) => a.practitionerId === p.id && a.startWeek >= w);
      if (jump >= 3 && !bookedLater) {
        out.push({
          id: `roll-${p.id}-${w}`,
          severity: w <= 3 ? "High" : "Medium",
          kind: "Roll-off",
          text: `${p.name} (${p.grade}) gains ${jump} free days in ${wk(w)} with nothing booked afterwards.`,
          week: w,
          action: "Find next role",
        });
        break;
      }
    }
    for (let w = 0; w < getRegionProfile().forecastWeeks; w += 1) {
      const pct = allocations.filter(a=>a.practitionerId===p.id&&a.startWeek<=w&&a.endWeek>=w).reduce((s,a)=>s+a.percent,0);
      if (pct/100*p.contractedFte*getRegionProfile().standardWeekHours > getRegionProfile().overallocationHours) {
        out.push({ id: `over-${p.id}-${w}`, severity: "High", kind: "Over-allocated", text: `${p.name} is booked at ${pct}% in ${wk(w)}.`, week: w, action: "Rebalance" });
        break;
      }
    }
    const clash = allocations.find(
      (a) => a.practitionerId === p.id && a.status !== "confirmed" && p.onLeave.some((l) => l.startWeek <= a.endWeek && l.endWeek >= a.startWeek),
    );
    if (clash) {
      out.push({ id: `leave-${clash.id}`, severity: "Medium", kind: "Leave clash", text: `${p.name} has a soft-booking that overlaps planned leave.`, week: Math.max(0, clash.startWeek), action: "Check dates" });
    }
  }
  for (const d of getOpenDemand()) {
    if (d.opportunity.pipelineStage === "Sold" && d.startWeek <= getRegionProfile().highWinStartWeeks && !getDecision(d.id)) {
      out.push({
        id: `unstaffed-${d.id}`,
        severity: d.startWeek <= 1 ? "High" : "Medium",
        kind: "Unstaffed start",
        text: `${d.opportunity.name}: ${d.count}× ${d.grade} ${d.skillSet} starts ${wk(d.startWeek)} with no placement.`,
        week: d.startWeek,
        action: "Open Role Fill",
      });
    }
  }
  const rank = { High: 0, Medium: 1, Low: 2 };
  return out.sort((a, b) => rank[a.severity] - rank[b.severity] || a.week - b.week);
}
