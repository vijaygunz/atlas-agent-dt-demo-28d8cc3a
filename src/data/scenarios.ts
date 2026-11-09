import { getRegionProfile } from '@/config/regions';
import { weeks } from "./calendar";
import { independenceFlags, opportunities, practitioners } from "./seed";
import { getAllocatedPercent, isOnLeave } from "./selectors";
import { GRADES, type Clearance, type Grade, type Opportunity, type RequiredRole } from "./types";

const CLEARANCE_RANK: Record<Clearance, number> = { None: 0, Baseline: 1, Secret: 2 };

export type RampProfile = "Immediate" | "4-week ramp" | "8-week ramp";

export interface ScenarioAssumptions {
  opportunityId: string;
  /** Week index in the rolling window when the work starts. */
  winWeek: number;
  durationWeeks: number;
  ramp: RampProfile;
  /** Grades assumed for the team, derived from the required roles but editable. */
  grades: Grade[];
  /** Effort per person, percent. */
  effortPct: number;
}

export interface ScenarioPoint {
  week: number;
  label: string;
  before: number;
  after: number;
  extraFte: number;
}

export interface UnfillableRole {
  grade: Grade;
  skills: string[];
  clearance: Clearance;
  required: number;
  available: number;
  shortfall: number;
  firstGapWeek: number;
  firstGapLabel: string;
  reason: string;
}

export interface ScenarioResult {
  opportunity: Opportunity;
  assumptions: ScenarioAssumptions;
  points: ScenarioPoint[];
  beforeAvgPct: number;
  afterAvgPct: number;
  peakAfterPct: number;
  peakWeekLabel: string;
  extraFteAtPeak: number;
  unfillable: UnfillableRole[];
  narrative: string;
}

export const SUGGESTED_PROMPTS = [
  "What happens to Q3 utilisation if we win the Bank A transformation programme?",
  "What happens if the Statutory Board B data platform lands four weeks early?",
  "Can we staff the Telco C AI operations programme without going to market?",
];

/** Very light keyword match of a question against the pipeline. */
export function resolveOpportunity(question: string): Opportunity | undefined {
  const q = question.toLowerCase();
  const localOpportunities = opportunities.filter((o) => o.country === "Singapore");
  const byName = localOpportunities.find((o) => q.includes(o.name.toLowerCase()));
  if (byName) return byName;
  const byClient = localOpportunities.filter((o) => q.includes(o.client.toLowerCase()));
  if (byClient.length) {
    const byCap = byClient.find((o) => q.includes(o.capability.toLowerCase().split(" ")[0]!));
    return byCap ?? byClient[0]!;
  }
  const byCapability = localOpportunities.find((o) => q.includes(o.capability.toLowerCase()));
  return byCapability ?? localOpportunities[0];
}

export function defaultAssumptions(opp: Opportunity): ScenarioAssumptions {
  const grades = [...new Set(opp.requiredRoles.map((r) => r.grade))].sort(
    (a, b) => GRADES.indexOf(a) - GRADES.indexOf(b),
  );
  return {
    opportunityId: opp.id,
    winWeek: Math.max(0, Math.min(getRegionProfile().forecastWeeks - 1, opp.expectedStartWeek)),
    durationWeeks: Math.max(1, Math.min(getRegionProfile().forecastWeeks, opp.durationWeeks)),
    ramp: "4-week ramp",
    grades,
    effortPct: 80,
  };
}

function rampFactor(ramp: RampProfile, weeksIn: number): number {
  if (ramp === "Immediate") return 1;
  const span = ramp === "4-week ramp" ? 4 : 8;
  return Math.min(1, (weeksIn + 1) / span);
}

function spareCapacityPct(practitionerId: string, week: number): number {
  return 100 - getAllocatedPercent(practitionerId, week);
}

/** Candidates who could take a role at the start of the ramp. */
function roleAvailability(opp: Opportunity, role: RequiredRole, assumptions: ScenarioAssumptions) {
  const needed = role.skills.length >= 4 ? role.skills.length : Math.ceil(role.skills.length / 2);
  const pool = practitioners.filter((p) => {
    if (p.country !== "Singapore") return false;
    if (
      independenceFlags.some(
        (f) => f.practitionerId === p.id && f.client === opp.client && f.status === "red",
      )
    )
      return false;
    const skillHits = role.skills.filter((s) => p.skills.includes(s)).length;
    const capabilityFit = p.capability === opp.capability || skillHits > 0;
    return capabilityFit;
  });

  const bySkills = pool.filter(
    (p) => role.skills.filter((s) => p.skills.includes(s)).length >= needed,
  );
  const byGrade = bySkills.filter((p) => {
    const gi = GRADES.indexOf(p.grade);
    const ri = GRADES.indexOf(role.grade);
    return gi === ri || gi === ri + 1;
  });
  const byClearance = byGrade.filter(
    (p) => CLEARANCE_RANK[p.clearance] >= CLEARANCE_RANK[role.clearance],
  );

  // First week inside the ramp where we cannot find enough free people.
  let firstGapWeek = -1;
  let availableAtGap = byClearance.length;
  for (let i = 0; i < assumptions.durationWeeks; i += 1) {
    const w = assumptions.winWeek + i;
    if (w >= getRegionProfile().forecastWeeks) break;
    const free = byClearance.filter(
      (p) => !isOnLeave(p, w) && spareCapacityPct(p.id, w) >= role.percent * 0.6,
    ).length;
    if (free < role.count) {
      firstGapWeek = w;
      availableAtGap = free;
      break;
    }
  }

  const reason =
    bySkills.length < role.count
      ? "No one in the practice carries the named skill set at the required depth."
      : byGrade.length < role.count
        ? `Not enough people at ${role.grade} grade (or one grade above) to cover the role.`
        : byClearance.length < role.count
          ? "Too few people meet the clearance requirement to cover the role."
          : "People exist but their diaries are already committed in those weeks.";

  return { pool: byClearance.length, firstGapWeek, availableAtGap, reason };
}

export function runScenario(assumptions: ScenarioAssumptions): ScenarioResult {
  const opp = opportunities.find((o) => o.id === assumptions.opportunityId)!;

  const headcountPerWeek = opp.requiredRoles
    .filter((r) => assumptions.grades.includes(r.grade))
    .reduce((s, r) => s + r.count, 0);
  const fullExtraFte = (headcountPerWeek * assumptions.effortPct) / 100;

  const points: ScenarioPoint[] = weeks.map((w) => {
    let capacity = 0;
    let allocated = 0;
    practitioners.filter((p) => p.country === "Singapore").forEach((p) => {
      if (isOnLeave(p, w.index)) return;
      capacity += 1;
      allocated += getAllocatedPercent(p.id, w.index) / 100;
    });
    const inWindow =
      w.index >= assumptions.winWeek && w.index < assumptions.winWeek + assumptions.durationWeeks;
    const extraFte = inWindow
      ? Math.round(fullExtraFte * rampFactor(assumptions.ramp, w.index - assumptions.winWeek) * 10) /
        10
      : 0;
    const before = capacity === 0 ? 0 : Math.round((allocated / capacity) * 1000) / 10;
    const after =
      capacity === 0 ? 0 : Math.round(((allocated + extraFte) / capacity) * 1000) / 10;
    return { week: w.index, label: w.label, before, after, extraFte };
  });

  const peak = points.reduce((best, p) => (p.after > best.after ? p : best), points[0]!);
  const avg = (arr: number[]) => Math.round((arr.reduce((s, v) => s + v, 0) / arr.length) * 10) / 10;

  const unfillable: UnfillableRole[] = [];
  opp.requiredRoles.forEach((role) => {
    if (!assumptions.grades.includes(role.grade)) return;
    const a = roleAvailability(opp, role, assumptions);
    if (a.firstGapWeek === -1) return;
    const label = weeks[a.firstGapWeek]?.label ?? "";
    unfillable.push({
      grade: role.grade,
      skills: role.skills,
      clearance: role.clearance,
      required: role.count,
      available: a.availableAtGap,
      shortfall: Math.max(0, role.count - a.availableAtGap),
      firstGapWeek: a.firstGapWeek,
      firstGapLabel: label,
      reason: a.reason,
    });
  });

  const beforeAvgPct = avg(points.map((p) => p.before));
  const afterAvgPct = avg(points.map((p) => p.after));

  return {
    opportunity: opp,
    assumptions,
    points,
    beforeAvgPct,
    afterAvgPct,
    peakAfterPct: peak.after,
    peakWeekLabel: peak.label,
    extraFteAtPeak: peak.extraFte,
    unfillable,
    narrative: `Winning ${opp.name} at ${opp.client} adds up to ${Math.round(fullExtraFte * 10) / 10} FTE of demand from week ${assumptions.winWeek + 1} on a ${assumptions.ramp.toLowerCase()}. Average utilisation moves from ${beforeAvgPct}% to ${afterAvgPct}%, peaking at ${peak.after}% in ${peak.label}.`,
  };
}
