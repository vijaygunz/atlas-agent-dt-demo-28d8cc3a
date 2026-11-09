import { getRegionProfile, countryInRegion } from '@/config/regions';
/**
 * Resource Manager views. Thin compositions over the existing selectors —
 * no new scoring, ranking or capacity logic lives here.
 */
import { getDefinedDemand, getDemandScope, demandSplit } from "./open-demand";
import { getRmView } from "./rm-viewing";
import { weeklyAvailability } from "./definitions";
import { weeks } from "./calendar";
import { allocations, engagements, opportunities, practitioners } from "./seed";
import {
  getAllocatedPercent,
  getBench,
  getOpenDemandFte,
  getUtilisationByWeek,
  isOnLeave,
  type PractitionerFilter,
} from "./selectors";
import { getAllHolds } from "./request-store";
import { RMP_COUNTRIES, type Engagement, type Grade, type Opportunity, type Practitioner } from "./types";
import { DEMO_RESOURCE_MANAGER } from "./rm-fields";
import { getPersonaId } from './session';
import { opportunityInView, rmScopeFilter } from './rm-viewing';

export const AP_ROSTER: PractitionerFilter = { countries: RMP_COUNTRIES };
export const myBook = (rm = DEMO_RESOURCE_MANAGER): PractitionerFilter => getPersonaId() === 'resource-manager' ? rmScopeFilter() : ({ countries: RMP_COUNTRIES, resourceManager: rm });

export type BenchState = "On bench" | "Partly free" | "Fully booked";

export interface ScheduleRow {
  practitioner: Practitioner;
  currentPct: number;
  benchDays: number;
  benchState: BenchState;
  weekly: { week: number; weekCommencing: string; isoWeek: number; fyWeek: number; pct: number; leave: boolean; availability: ReturnType<typeof weeklyAvailability> }[];
  engagementIds: string[];
}

export function getScheduleRows(filter: PractitionerFilter): ScheduleRow[] {
  if (getPersonaId() === 'resource-manager') filter = { ...filter, ...rmScopeFilter(), country: filter.country, capability: filter.capability, grade: filter.grade };
  // getBench with a zero threshold returns every matching person with their free days.
  const bench = new Map(getBench(3, -1, filter).map((b) => [b.practitioner.id, b]));
  return [...bench.values()]
    .map(({ practitioner: p, unallocatedDays }) => {
      const currentAvailability=weeklyAvailability(p,0,allocations);
      const currentPct = currentAvailability.workingDays?Math.round(currentAvailability.bookedDays/currentAvailability.workingDays*100):0;
      const benchState: BenchState =
        unallocatedDays > 5 ? "On bench" : currentPct < 100 ? "Partly free" : "Fully booked";
      return {
        practitioner: p,
        currentPct,
        benchDays: unallocatedDays,
        benchState,
        weekly: weeks.map((w) => ({
          weekCommencing: w.weekCommencing, isoWeek: w.isoWeek, fyWeek: w.fyWeek,
          week: w.index,
          pct: weeklyAvailability(p,w.index,allocations).workingDays?getAllocatedPercent(p.id, w.index):0,
          leave: isOnLeave(p, w.index),
          availability: weeklyAvailability(p,w.index,allocations),
        })),
        engagementIds: [
          ...new Set(allocations.filter((a) => a.practitionerId === p.id).map((a) => a.engagementId)),
        ],
      };
    })
    .sort((a, b) => a.practitioner.name.localeCompare(b.practitioner.name));
}

export function engagementById(id: string): Engagement | undefined {
  return engagements.find((e) => e.id === id);
}

export interface RmDashboard {
  myCount: number;
  apBench: number;
  openDemandFte: number;
  pendingActions: number;
  myUtilisation: number;
  myBench: ScheduleRow[];
  rows: ScheduleRow[];
  utilisationTrend: { label: string; pct: number }[];
}

export function getRmDashboard(rm = DEMO_RESOURCE_MANAGER): RmDashboard {
  const rows = getScheduleRows(myBook(rm));
  const ids = new Set(rows.map((r) => r.practitioner.id));
  const trend = getUtilisationByWeek(myBook(rm));
  const holds = getAllHolds().filter((h) => ids.has(h.practitionerId));
  const unstaffedSold = getOpenDemand().filter((d) => d.opportunity.pipelineStage === "Sold").length;
  return {
    myCount: rows.length,
    apBench: getBench(3, 5, getPersonaId() === 'resource-manager' ? myBook(rm) : AP_ROSTER).length,
    openDemandFte: getPersonaId() === 'resource-manager' ? demandSplit(getDefinedDemand(getRmView().people,getDemandScope(getRmView().userId))).total : getOpenDemandFte(AP_ROSTER),
    pendingActions: holds.length + unstaffedSold,
    myUtilisation: Math.round(trend.reduce((s, p) => s + p.utilisationPct, 0) / trend.length),
    myBench: rows.filter((r) => r.benchState === "On bench"),
    rows,
    utilisationTrend: trend.map((p) => ({ label: p.label, pct: p.utilisationPct })),
  };
}

export interface OpenDemandRow {
  id: string;
  opportunity: Opportunity;
  roleIndex: number;
  grade: Grade;
  skillSet: string;
  skills: string[];
  count: number;
  percent: number;
  startWeek: number;
  endWeek: number;
}

export function getOpenDemand(): OpenDemandRow[] {
  if(getPersonaId()==='resource-manager'){const v=getRmView();return getDefinedDemand(v.people,getDemandScope(v.userId));}
  return opportunities
    .filter((o) => (RMP_COUNTRIES as readonly string[]).includes(o.country))
    .filter(o => getPersonaId() !== 'resource-manager' || opportunityInView(o))
    .flatMap((o) =>
      o.requiredRoles.map((r, i) => ({
        id: `${o.id}-${i}`,
        opportunity: o,
        roleIndex: i,
        grade: r.grade,
        skillSet: r.skillSet,
        skills: r.skills,
        count: r.count,
        percent: r.percent,
        startWeek: o.expectedStartWeek,
        endWeek: Math.min(getRegionProfile().forecastWeeks - 1, o.expectedStartWeek + o.durationWeeks - 1),
      })),
    );
}

export function myPractitionerCountries(rm = DEMO_RESOURCE_MANAGER): Map<string, number> {
  const m = new Map<string, number>();
  practitioners
    .filter((p) => p.resourceManager === rm)
    .forEach((p) => m.set(p.country, (m.get(p.country) ?? 0) + 1));
  return m;
}
