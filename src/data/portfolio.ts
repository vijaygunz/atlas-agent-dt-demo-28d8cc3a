/** Engagement Manager portfolio rollup — composes allocations, no new scoring. */
import { MARCUS_TAN_ID } from "./firm-pool";
import { getPortfolio } from "./profile";
import { allocations } from "./seed";
import type { Engagement } from "./types";

export interface PortfolioRow {
  engagement: Engagement;
  teamSize: number;
  avgAllocationPct: number;
  softBooked: number;
  rollingOff: number;
}

export function getPortfolioSummary(emId: string = MARCUS_TAN_ID): PortfolioRow[] {
  return getPortfolio(emId).map((engagement) => {
    const live = allocations.filter((a) => a.engagementId === engagement.id && a.startWeek <= 0 && a.endWeek >= 0);
    const people = new Set(live.map((a) => a.practitionerId));
    return {
      engagement,
      teamSize: people.size,
      avgAllocationPct: live.length ? Math.round(live.reduce((s, a) => s + a.percent, 0) / live.length) : 0,
      softBooked: live.filter((a) => a.status === "soft-hold").length,
      rollingOff: live.filter((a) => a.endWeek <= 4).length,
    };
  });
}
