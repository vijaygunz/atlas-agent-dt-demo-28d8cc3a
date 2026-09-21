import { WINDOW_WEEKS, WORKING_DAYS_PER_WEEK, weeks } from "./calendar";
import {
  allocations,
  approvals,
  auditEvents,
  engagements,
  independenceFlags,
  opportunities,
  practitioners,
} from "./seed";
import {
  CAPABILITIES,
  GRADES,
  type Capability,
  type Grade,
  type Industry,
  type Location,
  type Practitioner,
} from "./types";

export interface PractitionerFilter {
  grade?: Grade | undefined;
  capability?: Capability | undefined;
  industry?: Industry | undefined;
  location?: Location | undefined;
  skills?: string[] | undefined;
}

function matches(p: Practitioner, filter?: PractitionerFilter): boolean {
  if (!filter) return true;
  if (filter.grade && p.grade !== filter.grade) return false;
  if (filter.capability && p.capability !== filter.capability) return false;
  if (filter.industry && p.industry !== filter.industry) return false;
  if (filter.location && p.location !== filter.location) return false;
  if (filter.skills?.length && !filter.skills.every((s) => p.skills.includes(s))) return false;
  return true;
}


export function isOnLeave(p: Practitioner, week: number): boolean {
  return p.onLeave.some((l) => week >= l.startWeek && week <= l.endWeek);
}

/** Allocated percent (0-100+, capped at 100) for one practitioner in one week. */
export function getAllocatedPercent(practitionerId: string, week: number): number {
  const total = allocations
    .filter((a) => a.practitionerId === practitionerId && week >= a.startWeek && week <= a.endWeek)
    .reduce((sum, a) => sum + a.percent, 0);
  return Math.min(100, total);
}

export interface UtilisationPoint {
  week: number;
  label: string;
  startDate: string;
  utilisationPct: number;
  availableFte: number;
  capacityFte: number;
}

export function getUtilisationByWeek(filter?: PractitionerFilter): UtilisationPoint[] {
  const pool = practitioners.filter((p) => matches(p, filter));
  return weeks.map((w) => {
    let allocated = 0;
    let capacity = 0;
    pool.forEach((p) => {
      if (isOnLeave(p, w.index)) return;
      capacity += 1;
      allocated += getAllocatedPercent(p.id, w.index) / 100;
    });
    return {
      week: w.index,
      label: w.label,
      startDate: w.startDate,
      utilisationPct: capacity === 0 ? 0 : Math.round((allocated / capacity) * 1000) / 10,
      availableFte: Math.round((capacity - allocated) * 10) / 10,
      capacityFte: capacity,
    };
  });
}

export function getOverallUtilisation(filter?: PractitionerFilter): number {
  const points = getUtilisationByWeek(filter);
  const sum = points.reduce((s, p) => s + p.utilisationPct, 0);
  return Math.round((sum / points.length) * 10) / 10;
}

export interface BenchEntry {
  practitioner: Practitioner;
  unallocatedDays: number;
  averageAllocationPct: number;
  nextAllocationWeek: number | null;
}

/** Practitioners with spare capacity over the next `horizonWeeks` weeks. */
export function getBench(
  horizonWeeks = 3,
  minUnallocatedDays = 5,
  filter?: PractitionerFilter,
): BenchEntry[] {
  const horizon = Math.min(horizonWeeks, WINDOW_WEEKS);
  return practitioners
    .filter((p) => matches(p, filter))
    .map((p) => {
      let unallocatedDays = 0;
      let allocatedSum = 0;
      for (let w = 0; w < horizon; w += 1) {
        if (isOnLeave(p, w)) continue;
        const pct = getAllocatedPercent(p.id, w);
        allocatedSum += pct;
        unallocatedDays += ((100 - pct) / 100) * WORKING_DAYS_PER_WEEK;
      }
      const next = allocations
        .filter((a) => a.practitionerId === p.id)
        .map((a) => a.startWeek)
        .sort((a, b) => a - b)
        .find((w) => w >= 0);
      return {
        practitioner: p,
        unallocatedDays: Math.round(unallocatedDays * 10) / 10,
        averageAllocationPct: Math.round(allocatedSum / horizon),
        nextAllocationWeek: next ?? null,
      };
    })
    .filter((e) => e.unallocatedDays > minUnallocatedDays)
    .sort((a, b) => b.unallocatedDays - a.unallocatedDays);
}

export interface PyramidRow {
  grade: Grade;
  headcount: number;
  sharePct: number;
  utilisationPct: number;
}

export function getPyramid(filter?: Omit<PractitionerFilter, "grade">): PyramidRow[] {
  const pool = practitioners.filter((p) => matches(p, filter));
  return GRADES.map((grade) => {
    const inGrade = pool.filter((p) => p.grade === grade);
    const util = getUtilisationByWeek({ ...filter, grade });
    const avg = util.reduce((s, u) => s + u.utilisationPct, 0) / util.length;
    return {
      grade,
      headcount: inGrade.length,
      sharePct: pool.length === 0 ? 0 : Math.round((inGrade.length / pool.length) * 1000) / 10,
      utilisationPct: Math.round(avg * 10) / 10,
    };
  });
}

export interface DemandSupplyPoint {
  week: number;
  label: string;
  supplyFte: number;
  committedFte: number;
  pipelineFte: number;
  gapFte: number;
}

/** Confirmed demand plus probability-weighted pipeline against available supply. */
export function getDemandVsSupply(filter?: PractitionerFilter): DemandSupplyPoint[] {
  const pool = practitioners.filter((p) => matches(p, filter));
  const opps = opportunities.filter(
    (o) =>
      (!filter?.capability || o.capability === filter.capability) &&
      (!filter?.industry || o.industry === filter.industry),
  );

  return weeks.map((w) => {
    let supply = 0;
    let committed = 0;
    pool.forEach((p) => {
      if (isOnLeave(p, w.index)) return;
      supply += 1;
      committed += getAllocatedPercent(p.id, w.index) / 100;
    });

    const pipeline = opps.reduce((sum, o) => {
      const end = o.expectedStartWeek + o.durationWeeks - 1;
      if (w.index < o.expectedStartWeek || w.index > end) return sum;
      const fte = o.requiredRoles.reduce((s, r) => s + (r.count * r.percent) / 100, 0);
      return sum + (fte * o.probabilityPct) / 100;
    }, 0);

    const round = (n: number) => Math.round(n * 10) / 10;
    return {
      week: w.index,
      label: w.label,
      supplyFte: round(supply),
      committedFte: round(committed),
      pipelineFte: round(pipeline),
      gapFte: round(supply - committed - pipeline),
    };
  });
}

export function getPractitioner(id: string) {
  return practitioners.find((p) => p.id === id);
}

export function getEngagement(id: string) {
  return engagements.find((e) => e.id === id);
}

export function getAllocationsForPractitioner(id: string) {
  return allocations.filter((a) => a.practitionerId === id);
}

export function getAllocationsForEngagement(id: string) {
  return allocations.filter((a) => a.engagementId === id);
}

export function getSoftHolds() {
  return allocations.filter((a) => a.status === "soft-hold");
}

export function getPendingApprovals() {
  return approvals.filter((a) => a.status === "pending");
}

export function getIndependenceConflicts() {
  return independenceFlags.filter((f) => f.status === "red");
}

export function getAuditTrail(limit = 20) {
  return [...auditEvents]
    .sort((a, b) => b.timestamp.localeCompare(a.timestamp))
    .slice(0, limit);
}

export function getCapabilityHeadcount() {
  return CAPABILITIES.map((capability) => ({
    capability,
    headcount: practitioners.filter((p) => p.capability === capability).length,
    utilisationPct: getOverallUtilisation({ capability }),
  }));
}
