import { getRegionProfile } from '@/config/regions';
/**
 * Role fill queue: every open role with candidates who match at 60%+.
 * 90%+ can fill the role; 60–89% need an upskill plan reviewed first.
 * Decisions never create allocations — they are recorded and audited only.
 */
import { weeklyAvailability } from "./definitions";
import { allocations } from "./seed";
import { WORKING_DAYS_PER_WEEK } from "./calendar";
import { createLocalList } from "./local-store";
import { getOpenDemand, type OpenDemandRow } from "./resource-manager";
import { auditEvents, practitioners } from "./seed";
import { getAllocatedPercent, isOnLeave } from "./selectors";
import { DAY_RATE } from "./shortlist";
import { GRADES, type Practitioner } from "./types";
import { getPersonaId } from './session';
import { assertRmAction, getRmView } from './rm-viewing';

export const READY_THRESHOLD = 90;
export const MIN_MATCH = 60;

export interface RoleCandidate {
  practitioner: Practitioner;
  match: number;
  missingSkills: string[];
  weeksFree: number;
  totalWeeks: number;
  costSgd: number;
  marginPct: number;
}

export interface UpskillCourse {
  skill: string;
  title: string;
  days: number;
}

export interface UpskillPlan {
  courses: UpskillCourse[];
  totalDays: number;
  freeDaysBeforeStart: number;
  freeDays13Weeks: number;
  feasible: "before-start" | "within-13-weeks" | "not-feasible";
}

function hash(s: string): number {
  let h = 0;
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 9973;
  return h;
}

/** Skill adjacency + grade, 0–100. */
export function matchScore(p: Practitioner, d: OpenDemandRow): number {
  const skillSetPts = p.skillSet === d.skillSet ? 55 : p.capability === d.opportunity.capability ? 30 : 0;
  const covered = d.skills.length ? d.skills.filter((s) => p.skills.includes(s)).length / d.skills.length : 1;
  const gap = Math.abs(GRADES.indexOf(p.grade) - GRADES.indexOf(d.grade));
  const gradePts = gap === 0 ? 15 : gap === 1 ? 7 : 0;
  return Math.round(skillSetPts + covered * 30 + gradePts);
}

function freeDays(p: Practitioner, from: number, to: number): number {
  let days = 0;
  for (let w = from; w <= to; w += 1) {
    if (isOnLeave(p, w)) continue;
    days += weeklyAvailability(p,w,allocations).freeDays;
  }
  return Math.round(days);
}

export function getCandidates(d: OpenDemandRow): RoleCandidate[] {
  const wks = Array.from({ length: d.endWeek - d.startWeek + 1 }, (_, i) => d.startWeek + i);
  const days = wks.length * WORKING_DAYS_PER_WEEK * (d.percent / 100) * d.count;
  const value = d.opportunity.estimatedValueSgd / Math.max(1, d.opportunity.requiredRoles.length);
  return (getPersonaId() === 'resource-manager' ? getRmView().people : practitioners)
    .filter((p) => p.country === d.opportunity.country)
    .map((p) => ({ p, match: matchScore(p, d) }))
    .filter((x) => x.match >= MIN_MATCH)
    .map(({ p, match }) => {
      const weeksFree = wks.filter((w) => !isOnLeave(p, w) && 100 - getAllocatedPercent(p.id, w) >= d.percent).length;
      const costSgd = Math.round(DAY_RATE[p.grade] * days);
      return {
        practitioner: p,
        match,
        missingSkills: d.skills.filter((s) => !p.skills.includes(s)),
        weeksFree,
        totalWeeks: wks.length,
        costSgd,
        marginPct: Math.round(((value - costSgd) / Math.max(1, value)) * 100),
      };
    })
    .sort((a, b) => b.match - a.match || b.weeksFree - a.weeksFree)
    .slice(0, 8);
}

export function getUpskillPlan(p: Practitioner, d: OpenDemandRow): UpskillPlan {
  const missing = d.skills.filter((s) => !p.skills.includes(s));
  const courses: UpskillCourse[] = (missing.length ? missing : [d.skillSet]).map((skill) => ({
    skill,
    title: `${skill} — practitioner course`,
    days: 2 + (hash(skill) % 3),
  }));
  if (p.skillSet !== d.skillSet && missing.length) {
    courses.push({ skill: d.skillSet, title: `${d.skillSet} foundations`, days: 3 });
  }
  const totalDays = courses.reduce((s, c) => s + c.days, 0);
  const freeDaysBeforeStart = d.startWeek > 0 ? freeDays(p, 0, d.startWeek - 1) : 0;
  const freeDays13Weeks = freeDays(p, 0, getRegionProfile().forecastWeeks - 1);
  return {
    courses,
    totalDays,
    freeDaysBeforeStart,
    freeDays13Weeks,
    feasible:
      totalDays <= freeDaysBeforeStart ? "before-start" : totalDays <= freeDays13Weeks ? "within-13-weeks" : "not-feasible",
  };
}

/* ------------------------------------------------------- decisions */

export type RoleFillAction = "proposed" | "external" | "escalated";

export interface RoleFillDecision {
  roleId: string;
  action: RoleFillAction;
  practitionerId?: string;
  upskill?: boolean;
  timestamp: string;
}

const store = createLocalList<RoleFillDecision>("atlas-role-fill");
export const useRoleFillVersion = store.useVersion;

export function getDecision(roleId: string): RoleFillDecision | undefined {
  return store.all().find((d) => d.roleId === roleId);
}

export function recordDecision(
  d: OpenDemandRow,
  action: RoleFillAction,
  by: string,
  candidate?: RoleCandidate,
) {
  assertRmAction(candidate?.practitioner.id);
  const entry: RoleFillDecision = {
    roleId: d.id,
    action,
    timestamp: new Date().toISOString(),
    ...(candidate ? { practitionerId: candidate.practitioner.id, upskill: candidate.match < READY_THRESHOLD } : {}),
  };
  store.set([entry, ...store.all().filter((x) => x.roleId !== d.id)]);
  const what =
    action === "proposed"
      ? `Proposed ${candidate?.practitioner.id} for ${d.id} at ${candidate?.match}% match${entry.upskill ? " with upskill plan" : ""}`
      : action === "external"
        ? `External source requested for ${d.id}`
        : `Role ${d.id} escalated to Offering Lead`;
  auditEvents.push({
    id: `aud-rolefill-${d.id}-${Date.now()}`,
    timestamp: entry.timestamp,
    agent: by,
    action: what,
    dataAccessed: ["opportunity.requiredRoles", "practitioner.skills", "allocation.percent"],
    outcome: "Recorded for confirmation — no allocation or booking created",
    humanOverride: true,
  });
}

export function undoDecision(roleId: string) {
  assertRmAction(getDecision(roleId)?.practitionerId);
  store.set(store.all().filter((x) => x.roleId !== roleId));
}

export function getRoleQueue(): OpenDemandRow[] {
  return getOpenDemand().sort((a, b) => a.startWeek - b.startWeek || b.opportunity.probabilityPct - a.opportunity.probabilityPct);
}
