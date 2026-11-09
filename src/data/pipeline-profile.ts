/**
 * Pipeline profiling for the Offering Lead: per-opportunity resource profile,
 * cost estimate, grade mix and weekly staffing plan from the required roles.
 * Pure arithmetic over existing seed data; engagement notes are browser-local.
 */
import { WINDOW_WEEKS, WORKING_DAYS_PER_WEEK } from "./calendar";
import { getRegionProfile, countryInRegion } from '@/config/regions';
import { createLocalList } from "./local-store";
import { opportunities } from "./seed";
import { DAY_RATE } from "./shortlist";
import { GRADES, type Grade, type Opportunity } from "./types";

export const DEFAULT_TARGET_MARGIN = 30;

export interface PipelineRow {
  opportunity: Opportunity;
  fte: number;
  costSgd: number;
  marginPct: number;
  endWeek: number;
}

export function roleDays(o: Opportunity, idx: number): number {
  const r = o.requiredRoles[idx]!;
  return o.durationWeeks * WORKING_DAYS_PER_WEEK * (r.percent / 100) * r.count;
}

export function profileOf(o: Opportunity): PipelineRow {
  const costSgd = Math.round(o.requiredRoles.reduce((s, r, i) => s + DAY_RATE[r.grade] * roleDays(o, i), 0));
  return {
    opportunity: o,
    fte: Math.round(o.requiredRoles.reduce((s, r) => s + (r.count * r.percent) / 100, 0) * 10) / 10,
    costSgd,
    marginPct: Math.round(((o.estimatedValueSgd - costSgd) / Math.max(1, o.estimatedValueSgd)) * 100),
    endWeek: o.expectedStartWeek + o.durationWeeks - 1,
  };
}

export function getPipeline(country = "Singapore"): PipelineRow[] {
  return opportunities
    .filter((o) => o.country === country && countryInRegion(o.country))
    .map(profileOf)
    .sort((a, b) => a.opportunity.expectedStartWeek - b.opportunity.expectedStartWeek);
}

export function gradeMix(o: Opportunity): { grade: Grade; count: number; days: number }[] {
  return GRADES.map((g) => ({
    grade: g,
    count: o.requiredRoles.filter((r) => r.grade === g).reduce((s, r) => s + r.count, 0),
    days: Math.round(o.requiredRoles.reduce((s, r, i) => s + (r.grade === g ? roleDays(o, i) : 0), 0)),
  })).filter((x) => x.count > 0);
}

/** Days per week per role line, across the 13-week window. */
export function staffingPlan(o: Opportunity): { label: string; perWeek: number[] }[] {
  return o.requiredRoles.map((r) => ({
    label: `${r.count}× ${r.grade} · ${r.skillSet}`,
    perWeek: Array.from({ length: getRegionProfile().forecastWeeks }, (_, w) =>
      w >= o.expectedStartWeek && w < o.expectedStartWeek + o.durationWeeks
        ? Math.round((r.percent / 100) * WORKING_DAYS_PER_WEEK * r.count * 10) / 10
        : 0,
    ),
  }));
}

/* --------------------------------------------------------- notes */

export interface EngagementNote {
  id: string;
  opportunityId: string;
  author: string;
  text: string;
  timestamp: string;
}

const notes = createLocalList<EngagementNote>("atlas-pipeline-notes");
export const usePipelineNotesVersion = notes.useVersion;

export function getNotes(opportunityId: string): EngagementNote[] {
  return notes.all().filter((n) => n.opportunityId === opportunityId);
}

export function addNote(opportunityId: string, author: string, text: string) {
  const t = text.trim();
  if (!t) return;
  notes.set([
    { id: `pn-${Date.now()}`, opportunityId, author, text: t.slice(0, 500), timestamp: new Date().toISOString() },
    ...notes.all(),
  ]);
}
