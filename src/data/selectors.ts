import { getRegionProfile, countryInRegion } from '@/config/regions';
import { weeklyAvailability, weightedRoleFte } from "./definitions";
import { WINDOW_WEEKS, WORKING_DAYS_PER_WEEK, weeks } from "./calendar";
import {
  allocations,
  approvals,
  auditEvents,
  countryProfiles,
  crossBorderSecondments,
  engagements,
  independenceFlags,
  opportunities,
  practitioners,
} from "./seed";
import { getEngagementEconomics } from "./economics";
import {
  CAPABILITIES,
  GRADES,
  PRODUCTS,
  SKILL_SETS,
  type Capability,
  type Country,
  type CrossBorderSecondment,
  type Grade,
  type Industry,
  type Location,
  type Practitioner,
  type Product,
  type SkillSet,
  isRmpCountry,
} from "./types";
import { getApWorkforce } from './ap-workforce';
import { countablePeople } from './workforce-settings';

export interface PractitionerFilter {
  roster?: readonly Practitioner[];
  practitionerIds?: readonly string[];
  grade?: Grade | undefined;
  capability?: Capability | undefined;
  industry?: Industry | undefined;
  location?: Location | undefined;
  skills?: string[] | undefined;
  country?: Country | undefined;
  countries?: readonly Country[] | undefined;
  resourceManager?: string | undefined;
}

const SINGAPORE_FILTER: PractitionerFilter = { country: "Singapore" };

/** Legacy practice views are Singapore-only unless a caller explicitly supplies a scope. */
function legacyFilter(filter?: PractitionerFilter): PractitionerFilter {
  return filter ?? SINGAPORE_FILTER;
}

function matches(p: Practitioner, filter?: PractitionerFilter): boolean {
  if (!filter) return true;
  if (filter.practitionerIds && !filter.practitionerIds.includes(p.id)) return false;
  if (filter.grade && p.grade !== filter.grade) return false;
  if (filter.capability && p.capability !== filter.capability) return false;
  if (filter.industry && p.industry !== filter.industry) return false;
  if (filter.location && p.location !== filter.location) return false;
  if (filter.country && p.country !== filter.country) return false;
  if (filter.countries && !filter.countries.includes(p.country)) return false;
  if (filter.resourceManager && p.resourceManager !== filter.resourceManager) return false;
  if (filter.skills?.length && !filter.skills.every((s) => p.skills.includes(s))) return false;
  return true;
}


/** Contracted FTE; allocation percent is read as a share of this. */
export const fteOf = (p: Practitioner): number => p.id.startsWith('P-AP-') ? p.contractedFte : p.baseFTE ?? 1;

export function getFilteredPractitioners(filter?: PractitionerFilter): Practitioner[] {
  return (filter?.roster ?? practitioners).filter(p => countryInRegion(p.homeCountry || p.country) && matches(p, legacyFilter(filter)));
}
function matchesOpportunity(o: { country: string; capability: string; industry: string }, filter: PractitionerFilter): boolean {
  if (!countryInRegion(o.country)) return false;
  if (filter.country && o.country !== filter.country) return false;
  if (filter.countries && !filter.countries.includes(o.country)) return false;
  if (filter.capability && o.capability !== filter.capability) return false;
  if (filter.industry && o.industry !== filter.industry) return false;
  return !filter.practitionerIds || getFilteredPractitioners(filter).some(p => p.country === o.country && p.capability === o.capability);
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
  weekCommencing: string;
  isoWeek: number;
  fyWeek: number;
  week: number;
  label: string;
  startDate: string;
  utilisationPct: number;
  availableFte: number;
  capacityFte: number;
}

export function getUtilisationByWeek(filter?: PractitionerFilter): UtilisationPoint[] {
  const pool = getFilteredPractitioners(filter);
  return weeks.map((w) => {
    let allocated = 0;
    let capacity = 0;
    pool.forEach((p) => {
      if (isOnLeave(p, w.index)) return;
      const a=weeklyAvailability(p,w.index,allocations);
      capacity += a.workingDays/5;
      allocated += a.bookedDays/5;
    });
    return {
      week: w.index,
      label: w.label,
      startDate: w.startDate,
      weekCommencing: w.weekCommencing, isoWeek: w.isoWeek, fyWeek: w.fyWeek,
      utilisationPct: capacity === 0 ? 0 : Math.round((allocated / capacity) * 1000) / 10,
      availableFte: Math.round(countablePeople(pool,'availability').reduce((sum,p)=>sum+weeklyAvailability(p,w.index,allocations).availabilityFte,0)*10)/10,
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
  const horizon = Math.min(horizonWeeks, getRegionProfile().forecastWeeks);
  return getFilteredPractitioners(filter)
    .map((p) => {
      let unallocatedDays = 0;
      let allocatedSum = 0;
      for (let w = 0; w < horizon; w += 1) {
        if (isOnLeave(p, w)) continue;
        const pct = getAllocatedPercent(p.id, w);
        allocatedSum += pct;
        unallocatedDays += weeklyAvailability(p,w,allocations).freeDays;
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
  const scopedFilter = legacyFilter(filter);
  const pool = getFilteredPractitioners(scopedFilter);
  return GRADES.map((grade) => {
    const inGrade = pool.filter((p) => p.grade === grade);
    const util = getUtilisationByWeek({ ...scopedFilter, grade });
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
  weekCommencing: string;
  isoWeek: number;
  fyWeek: number;
  week: number;
  label: string;
  supplyFte: number;
  committedFte: number;
  pipelineFte: number;
  gapFte: number;
}

/** Confirmed demand plus probability-weighted pipeline against available supply. */
export function getDemandVsSupply(filter?: PractitionerFilter): DemandSupplyPoint[] {
  const scopedFilter = legacyFilter(filter);
  const pool = getFilteredPractitioners(scopedFilter);
  const opps = opportunities.filter(o => matchesOpportunity(o, scopedFilter));

  return weeks.map((w) => {
    let supply = 0;
    let committed = 0;
    pool.forEach((p) => {
      if (isOnLeave(p, w.index)) return;
      const a=weeklyAvailability(p,w.index,allocations);
      supply += a.workingDays/5;
      committed += a.bookedDays/5;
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
      weekCommencing: w.weekCommencing, isoWeek: w.isoWeek, fyWeek: w.fyWeek,
      committedFte: round(committed),
      pipelineFte: round(pipeline),
      gapFte: round(supply - committed - pipeline),
    };
  });
}

export type SkillSetGapStatus = "critical" | "watch" | "healthy";

export interface DemandSupplyBySkillSetRow {
  skillSet: SkillSet;
  demandFTE: number;
  supplyFTE: number;
  gap: number;
  gapStatus: SkillSetGapStatus;
}

/** Average weekly open demand and remaining capacity across the next 13 weeks. */
export function getDemandSupplyBySkillSet(filter?: PractitionerFilter): DemandSupplyBySkillSetRow[] {
  const round = (value: number) => Math.round(value * 10) / 10;

  return SKILL_SETS.map((skillSet) => {
    let demandWeeks = 0;
    let supplyWeeks = 0;

    weeks.forEach((week) => {
      getFilteredPractitioners(filter)
        .filter(
          (practitioner) => practitioner.skillSet === skillSet,
        )
        .forEach((practitioner) => {
          if (isOnLeave(practitioner, week.index)) return;
          supplyWeeks += weeklyAvailability(practitioner,week.index,allocations).availabilityFte;
        });

      opportunities.filter(o => matchesOpportunity(o, legacyFilter(filter))).forEach((opportunity) => {
        const endWeek = opportunity.expectedStartWeek + opportunity.durationWeeks - 1;
        if (week.index < opportunity.expectedStartWeek || week.index > endWeek) return;
        opportunity.requiredRoles
          .filter((role) => role.skillSet === skillSet)
          .forEach((role) => {
            demandWeeks +=
              weightedRoleFte(role.count,role.percent,opportunity.pipelineStage==='Sold'?100:opportunity.probabilityPct);
          });
      });
    });

    const demandFTE = round(demandWeeks / weeks.length);
    const supplyFTE = round(supplyWeeks / weeks.length);
    const gap = round(demandFTE - supplyFTE);

    return {
      skillSet,
      demandFTE,
      supplyFTE,
      gap,
      gapStatus: gap > 2 ? "critical" : gap > 0 ? "watch" : "healthy",
    } satisfies DemandSupplyBySkillSetRow;
  }).sort((a, b) => b.gap - a.gap || a.skillSet.localeCompare(b.skillSet));
}

export interface DemandSupplyByProductRow {
  product: Product;
  demandFTE: number;
  supplyFTE: number;
  gap: number;
  gapStatus: SkillSetGapStatus;
}

/** Average weekly open demand and remaining capacity by platform across the next 13 weeks. */
export function getDemandSupplyByProduct(filter?: PractitionerFilter): DemandSupplyByProductRow[] {
  const round = (value: number) => Math.round(value * 10) / 10;

  return PRODUCTS.map((product) => {
    let demandWeeks = 0;
    let supplyWeeks = 0;

    weeks.forEach((week) => {
      getFilteredPractitioners(filter)
        .filter(
          (practitioner) => practitioner.product === product,
        )
        .forEach((practitioner) => {
          if (isOnLeave(practitioner, week.index)) return;
          supplyWeeks += weeklyAvailability(practitioner,week.index,allocations).availabilityFte;
        });

      opportunities.filter(o => matchesOpportunity(o, legacyFilter(filter))).forEach((opportunity) => {
        const endWeek = opportunity.expectedStartWeek + opportunity.durationWeeks - 1;
        if (week.index < opportunity.expectedStartWeek || week.index > endWeek) return;
        opportunity.requiredRoles
          .filter((role) => role.product === product)
          .forEach((role) => {
            demandWeeks +=
              weightedRoleFte(role.count,role.percent,opportunity.pipelineStage==='Sold'?100:opportunity.probabilityPct);
          });
      });
    });

    const demandFTE = round(demandWeeks / weeks.length);
    const supplyFTE = round(supplyWeeks / weeks.length);
    const gap = round(demandFTE - supplyFTE);

    return {
      product,
      demandFTE,
      supplyFTE,
      gap,
      gapStatus: gap > 2 ? "critical" : gap > 0 ? "watch" : "healthy",
    } satisfies DemandSupplyByProductRow;
  }).sort((a, b) => b.gap - a.gap || a.product.localeCompare(b.product));
}

export interface DemandSupplyByCountryRow {
  country: Country;
  demandFTE: number;
  supplyFTE: number;
  gap: number;
  gapStatus: SkillSetGapStatus;
}

export interface DemandSupplyByProjectRow {
  projectId: string;
  project: string;
  client: string;
  demandFTE: number;
  supplyFTE: number;
  gap: number;
  gapStatus: SkillSetGapStatus;
}

/** Probability-weighted required FTE against FTE already staffed to each Singapore project. */
export function getDemandSupplyByProject(filter?: PractitionerFilter): DemandSupplyByProjectRow[] {
  const round = (value: number) => Math.round(value * 10) / 10;

  return opportunities
    .filter(o => matchesOpportunity(o, legacyFilter(filter)))
    .map((opportunity) => {
      const demandFTE = round(
        opportunity.requiredRoles.reduce(
          (sum, role) => sum + weightedRoleFte(role.count,role.percent,opportunity.pipelineStage==='Sold'?100:opportunity.probabilityPct),
          0,
        ),
      );
      const projectIds = new Set(
        engagements
          .filter(
            (engagement) =>
              engagement.country === opportunity.country &&
              engagement.client === opportunity.client &&
              engagement.capability === opportunity.capability,
          )
          .map((engagement) => engagement.id),
      );
      const selectedWeeks = weeks.filter(
        (week) =>
          week.index >= opportunity.expectedStartWeek &&
          week.index < opportunity.expectedStartWeek + opportunity.durationWeeks,
      );
      const staffedFteWeeks = selectedWeeks.reduce((sum, week) => {
        const staffed = allocations
          .filter(
            (allocation) =>
              projectIds.has(allocation.engagementId) &&
              (!filter?.practitionerIds || filter.practitionerIds.includes(allocation.practitionerId)) &&
              week.index >= allocation.startWeek &&
              week.index <= allocation.endWeek,
          )
          .reduce((total, allocation) => {
            const person = practitioners.find((x) => x.id === allocation.practitionerId);
            return total + (allocation.percent / 100) * (person ? fteOf(person) : 1);
          }, 0);
        return sum + staffed;
      }, 0);
      const supplyFTE = round(staffedFteWeeks / Math.max(1, selectedWeeks.length));
      const gap = round(demandFTE - supplyFTE);
      return {
        projectId: opportunity.id,
        project: opportunity.name,
        client: opportunity.client,
        demandFTE,
        supplyFTE,
        gap,
        gapStatus: gap > 2 ? "critical" : gap > 0 ? "watch" : "healthy",
      } satisfies DemandSupplyByProjectRow;
    })
    .sort((a, b) => b.gap - a.gap || a.project.localeCompare(b.project));
}

/** Average weekly open demand and remaining capacity by country. */
export function getDemandSupplyByCountry(
  range: { fromWeek?: number; toWeek?: number } = {},
): DemandSupplyByCountryRow[] {
  const fromWeek = Math.max(0, range.fromWeek ?? 0);
  const toWeek = Math.min(weeks.length - 1, range.toWeek ?? weeks.length - 1);
  const selectedWeeks = weeks.filter((week) => week.index >= fromWeek && week.index <= toWeek);
  const divisor = Math.max(1, selectedWeeks.length);
  const round = (value: number) => Math.round(value * 10) / 10;

  return countryProfiles.filter(({ country }) => isRmpCountry(country) && countryInRegion(country)).map(({ country }) => {
    let demandWeeks = 0;
    let supplyWeeks = 0;
    selectedWeeks.forEach((week) => {
      practitioners
        .filter((practitioner) => practitioner.country === country)
        .forEach((practitioner) => {
          if (!isOnLeave(practitioner, week.index)) {
            supplyWeeks += weeklyAvailability(practitioner,week.index,allocations).availabilityFte;
          }
        });
      opportunities
        .filter((opportunity) => opportunity.country === country)
        .forEach((opportunity) => {
          const endWeek = opportunity.expectedStartWeek + opportunity.durationWeeks - 1;
          if (week.index < opportunity.expectedStartWeek || week.index > endWeek) return;
          opportunity.requiredRoles.forEach((role) => {
            demandWeeks += weightedRoleFte(role.count,role.percent,opportunity.pipelineStage==='Sold'?100:opportunity.probabilityPct);
          });
        });
    });
    const demandFTE = round(demandWeeks / divisor);
    const supplyFTE = round(supplyWeeks / divisor);
    const gap = round(demandFTE - supplyFTE);
    return {
      country,
      demandFTE,
      supplyFTE,
      gap,
      gapStatus: gap > 2 ? "critical" : gap > 0 ? "watch" : "healthy",
    } satisfies DemandSupplyByCountryRow;
  }).sort((a, b) => b.gap - a.gap || a.country.localeCompare(b.country));
}

export function getPractitioner(id: string) {
  return practitioners.find((p) => p.id === id) ?? getApWorkforce().find(p => p.id === id);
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
  const singaporeIds = new Set(
    practitioners.filter((p) => p.country === "Singapore").map((p) => p.id),
  );
  return allocations.filter((a) => a.status === "soft-hold" && singaporeIds.has(a.practitionerId));
}

export function getPendingApprovals() {
  return approvals.filter((a) => a.status === "pending");
}

export function getIndependenceConflicts() {
  const singaporeIds = new Set(
    practitioners.filter((p) => p.country === "Singapore").map((p) => p.id),
  );
  return independenceFlags.filter((f) => f.status === "red" && singaporeIds.has(f.practitionerId));
}

export function getAuditTrail(limit = 20) {
  return [...auditEvents]
    .sort((a, b) => b.timestamp.localeCompare(a.timestamp))
    .slice(0, limit);
}

export function getCapabilityHeadcount() {
  return CAPABILITIES.map((capability) => ({
    capability,
    headcount: practitioners.filter(
      (p) => p.country === "Singapore" && p.capability === capability,
    ).length,
    utilisationPct: getOverallUtilisation({ capability }),
  }));
}

/* --------------------------------------------------- capacity & insights */

export interface CapacityPoint {
  weekCommencing: string;
  isoWeek: number;
  fyWeek: number;
  week: number;
  label: string;
  startDate: string;
  committedFte: number;
  softHoldFte: number;
  gapFte: number;
  capacityFte: number;
  utilisationPct: number;
}

/** Billable capacity in FTE split into confirmed, provisional bookings and gap. */
export function getCapacityByWeek(filter?: PractitionerFilter): CapacityPoint[] {
  const pool = getFilteredPractitioners(filter);
  const ids = new Set(pool.map((p) => p.id));
  const round = (n: number) => Math.round(n * 10) / 10;

  return weeks.map((w) => {
    let capacity = 0;
    pool.forEach((p) => {
      capacity += (weeklyAvailability(p,w.index,allocations).workingDays-weeklyAvailability(p,w.index,allocations).leaveDays)/5;
    });

    let committed = 0;
    let softHold = 0;
    const perPerson = new Map<string, number>();

    allocations.forEach((a) => {
      if (!ids.has(a.practitionerId)) return;
      if (w.index < a.startWeek || w.index > a.endWeek) return;
      const p = pool.find((x) => x.id === a.practitionerId);
      if (!p) return;
      if (isOnLeave(p, w.index)) return;
      const used = perPerson.get(a.practitionerId) ?? 0;
      const usable = Math.max(0, Math.min(a.percent, 100 - used));
      perPerson.set(a.practitionerId, used + usable);
      if (a.status === "confirmed") committed += (usable / 100) * weeklyAvailability(p,w.index,allocations).workingDays/5;
      else softHold += (usable / 100) * weeklyAvailability(p,w.index,allocations).workingDays/5;
    });

    const gap = Math.max(0, capacity - committed - softHold);
    return {
      week: w.index,
      label: w.label,
      startDate: w.startDate,
      committedFte: round(committed),
      weekCommencing: w.weekCommencing, isoWeek: w.isoWeek, fyWeek: w.fyWeek,
      softHoldFte: round(softHold),
      gapFte: round(gap),
      capacityFte: round(capacity),
      utilisationPct:
        capacity === 0 ? 0 : Math.round(((committed + softHold) / capacity) * 1000) / 10,
    };
  });
}

export interface AllocationSplit {
  name: "Confirmed" | "Soft-booked" | "Unallocated";
  fte: number;
  sharePct: number;
}

export function getAllocationSplit(filter?: PractitionerFilter): AllocationSplit[] {
  const points = getCapacityByWeek(filter);
  const sum = (k: "committedFte" | "softHoldFte" | "gapFte") =>
    points.reduce((s, p) => s + p[k], 0);
  const total = sum("committedFte") + sum("softHoldFte") + sum("gapFte");
  const row = (name: AllocationSplit["name"], value: number): AllocationSplit => ({
    name,
    fte: Math.round((value / points.length) * 10) / 10,
    sharePct: total === 0 ? 0 : Math.round((value / total) * 1000) / 10,
  });
  return [
    row("Confirmed", sum("committedFte")),
    row("Soft-booked", sum("softHoldFte")),
    row("Unallocated", sum("gapFte")),
  ];
}

/** Approved plan grade mix for the practice (share of headcount, %). */
export const PLAN_PYRAMID: Record<Grade, number> = {
  Analyst: 22,
  Consultant: 30,
  "Senior Consultant": 24,
  Manager: 14,
  "Senior Manager": 7,
  Director: 3,
};

export interface PyramidVsPlanRow extends PyramidRow {
  planSharePct: number;
  deviationPct: number;
  offPlan: boolean;
}

export function getPyramidVsPlan(
  filter?: Omit<PractitionerFilter, "grade">,
): PyramidVsPlanRow[] {
  return getPyramid(filter).map((row) => {
    const planSharePct = PLAN_PYRAMID[row.grade];
    const deviationPct = Math.round((row.sharePct - planSharePct) * 10) / 10;
    return {
      ...row,
      planSharePct,
      deviationPct,
      offPlan: Math.abs(deviationPct) > 10,
    };
  });
}

/** Largest absolute grade-mix deviation from the approved plan, in points. */
export function getPyramidDeviation(filter?: Omit<PractitionerFilter, "grade">): number {
  const rows = getPyramidVsPlan(filter);
  return rows.reduce((max, r) => Math.max(max, Math.abs(r.deviationPct)), 0);
}

/** Probability-weighted open demand in FTE, averaged over the window. */
export function getOpenDemandFte(filter?: PractitionerFilter): number {
  const points = getDemandVsSupply(filter);
  const sum = points.reduce((s, p) => s + p.pipelineFte, 0);
  return Math.round((sum / points.length) * 10) / 10;
}

export type RegionalStatus = "critical" | "watch" | "healthy";

export interface RegionalSummary {
  utilisationPct: number;
  projectedMarginPct: number;
  benchPeople: number;
  benchDays: number;
  pipelineFte: number;
  independenceBreaches: number;
}

export interface CountryComparisonRow {
  country: Country;
  offeringLead: string;
  utilisationPct: number;
  marginPct: number;
  benchDays: number;
  pyramidDeviationPct: number;
  openPipelineFte: number;
  attentionScore: number;
  status: RegionalStatus;
}

export function getRegionalSummary(): RegionalSummary {
  const regional = { countries: countryProfiles.filter(({ country }) => isRmpCountry(country) && countryInRegion(country)).map(({ country }) => country) };
  const bench = getBench(3, 5, regional);
  const projectedMargins = engagements
    .filter((engagement) => isRmpCountry(engagement.country))
    .map((engagement) => getEngagementEconomics(engagement.id)?.projectedMarginPct)
    .filter((value): value is number => value !== undefined);
  const projectedMarginPct = projectedMargins.length === 0
    ? 0
    : Math.round(
        (projectedMargins.reduce((sum, margin) => sum + margin, 0) /
          projectedMargins.length) * 10,
      ) / 10;
  return {
    utilisationPct: getOverallUtilisation(regional),
    projectedMarginPct,
    benchPeople: bench.length,
    benchDays: Math.round(bench.reduce((sum, row) => sum + row.unallocatedDays, 0)),
    pipelineFte: getOpenDemandFte(regional),
    independenceBreaches: independenceFlags.filter((flag) => {
      const person = practitioners.find((candidate) => candidate.id === flag.practitionerId);
      return flag.status === "red" && Boolean(person && isRmpCountry(person.country));
    }).length,
  };
}

export function getCountryComparison(): CountryComparisonRow[] {
  return countryProfiles
    .filter(({ country }) => isRmpCountry(country) && countryInRegion(country))
    .map(({ country, offeringLead }) => {
      const utilisationPct = getOverallUtilisation({ country });
      const benchDays = Math.round(
        getBench(3, 0, { country }).reduce((sum, row) => sum + row.unallocatedDays, 0),
      );
      const localEngagements = engagements.filter((engagement) => engagement.country === country);
      const marginPct = localEngagements.length
        ? Math.round(
            (localEngagements.reduce((sum, engagement) => sum + engagement.soldMarginPct, 0) /
              localEngagements.length) *
              10,
          ) / 10
        : 0;
      const pyramidDeviationPct = Math.round(getPyramidDeviation({ country }) * 10) / 10;
      const openPipelineFte = getOpenDemandFte({ country });
      const headcount = practitioners.filter((person) => person.country === country).length;
      const benchRate = headcount === 0 ? 0 : benchDays / Math.max(1, headcount * 15) * 100;
      const attentionScore = Math.round(
        (Math.max(0, 75 - utilisationPct) * 1.4 +
          Math.max(0, 35 - marginPct) * 1.1 +
          benchRate * 0.7 +
          pyramidDeviationPct * 0.5) *
          10,
      ) / 10;
      return {
        country,
        offeringLead,
        utilisationPct,
        marginPct,
        benchDays,
        pyramidDeviationPct,
        openPipelineFte,
        attentionScore,
        status: attentionScore >= 28 ? "critical" : attentionScore >= 14 ? "watch" : "healthy",
      } satisfies CountryComparisonRow;
    })
    .sort((a, b) => b.attentionScore - a.attentionScore || a.country.localeCompare(b.country));
}

export function getCrossBorderSecondments(): CrossBorderSecondment[] {
  return crossBorderSecondments.filter(
    (item) => isRmpCountry(item.fromCountry) && isRmpCountry(item.toCountry),
  ).sort(
    (a, b) => (a.status === "proposed" ? -1 : 1) - (b.status === "proposed" ? -1 : 1) || a.startWeek - b.startWeek,
  );
}

export function getRegionalPyramid(): PyramidVsPlanRow[] {
  return getPyramidVsPlan({ countries: countryProfiles.filter(({ country }) => isRmpCountry(country) && countryInRegion(country)).map(({ country }) => country) });
}

export type InsightSeverity = "high" | "medium" | "low";

export interface AgentInsight {
  id: string;
  title: string;
  detail: string;
  severity: InsightSeverity;
  agent: string;
  metric: string;
}

/** Proactive alerts the agents raise without being asked. */
export function getAgentInsights(filter?: PractitionerFilter): AgentInsight[] {
  const insights: AgentInsight[] = [];

  // Grade-level utilisation dips.
  GRADES.forEach((grade) => {
    if (filter?.grade && filter.grade !== grade) return;
    const points = getUtilisationByWeek({ ...filter, grade });

    // Group consecutive sub-70% weeks into runs so each dip reads as one alert.
    const runs: UtilisationPoint[][] = [];
    points.forEach((p) => {
      if (p.week === 0 || p.utilisationPct >= 70) {
        if (runs.length && runs[runs.length - 1]!.length) runs.push([]);
        return;
      }
      if (!runs.length) runs.push([]);
      runs[runs.length - 1]!.push(p);
    });

    runs
      .filter((run) => run.length >= 2)
      .forEach((run, i) => {
        const first = run[0]!;
        const last = run[run.length - 1]!;
        insights.push({
          id: `dip-${grade}-${i}`,
          title: `${grade}-grade utilisation drops below 70% in weeks ${first.week + 1}-${last.week + 1}`,
          detail: `Lowest point is ${Math.min(...run.map((d) => d.utilisationPct))}% in ${first.label}. ${Math.round(run.reduce((s, d) => s + d.availableFte, 0) / run.length)} FTE sit idle on average across that stretch.`,
          severity: run.length >= 3 ? "high" : "medium",
          agent: "Capacity Agent",
          metric: `${grade} · ${run.length} weeks`,
        });
      });
  });

  // Bench pressure.
  const bench = getBench(3, 5, filter);
  if (bench.length > 0) {
    insights.push({
      id: "bench-pressure",
      title: `${bench.length} practitioners carry more than 5 unallocated days in the next 3 weeks`,
      detail: `Top exposure: ${bench
        .slice(0, 3)
        .map((b) => `${b.practitioner.name} (${b.unallocatedDays}d)`)
        .join(", ")}. Suggest matching against pipeline roles before soft-bookings expire.`,
      severity: bench.length > 15 ? "high" : "medium",
      agent: "Bench Agent",
      metric: `${bench.length} people`,
    });
  }

  // Expiring provisional bookings.
  const holds = getSoftHolds();
  if (holds.length > 0) {
    insights.push({
      id: "soft-holds",
      title: `${holds.length} soft-bookings expire inside the 13-week window`,
      detail:
        "Unconfirmed holds block capacity that the pipeline could use. Ask engagement leads to confirm or release.",
      severity: "low",
      agent: "Scheduler Agent",
      metric: `${holds.length} holds`,
    });
  }

  // Pyramid drift.
  const drift = getPyramidVsPlan(filter).filter((r) => r.offPlan);
  if (drift.length > 0) {
    insights.push({
      id: "pyramid-drift",
      title: `Grade mix is off the approved plan for ${drift.map((d) => d.grade).join(", ")}`,
      detail: drift
        .map((d) => `${d.grade}: ${d.sharePct}% actual vs ${d.planSharePct}% plan`)
        .join(" · "),
      severity: "medium",
      agent: "Pyramid Agent",
      metric: `${drift.length} grades`,
    });
  }

  // Independence conflicts.
  const conflicts = getIndependenceConflicts();
  if (conflicts.length > 0) {
    insights.push({
      id: "independence",
      title: `${conflicts.length} independence conflicts block otherwise valid matches`,
      detail:
        "The compliance agent has excluded these practitioner-client pairs from every proposal. Review if the constraint is out of date.",
      severity: "high",
      agent: "Compliance Agent",
      metric: `${conflicts.length} flags`,
    });
  }

  const order: Record<InsightSeverity, number> = { high: 0, medium: 1, low: 2 };
  return insights.sort((a, b) => order[a.severity] - order[b.severity]);
}
