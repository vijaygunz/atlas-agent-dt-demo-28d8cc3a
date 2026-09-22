import { WORKING_DAYS_PER_WEEK } from "./calendar";
import {
  allocations,
  engagements,
  independenceFlags,
  opportunities,
  practitioners,
} from "./seed";
import { getAllocatedPercent, isOnLeave, type BenchEntry } from "./selectors";
import { GRADES, type Clearance, type Grade, type Opportunity, type Practitioner, type RequiredRole } from "./types";
import type { ReasoningTraceStep } from "./reasoning";

const CLEARANCE_RANK: Record<Clearance, number> = { None: 0, Baseline: 1, Secret: 2 };

export type MismatchReason = "Capability" | "Clearance" | "Seniority";
export type MatchStatus = "Matched" | "At risk" | "Mismatch";

export interface RoleMatch {
  role: RequiredRole;
  candidates: number;
  required: number;
  reason: MismatchReason | null;
}

export interface OpportunityMatch {
  opportunity: Opportunity;
  status: MatchStatus;
  roles: RoleMatch[];
  reasons: MismatchReason[];
  coveragePct: number;
  /** Weeks between today and expected start — chip shown when 6 or more. */
  leadTimeWeeks: number;
  earlyWarning: boolean;
}

function isBlocked(p: Practitioner, client: string): boolean {
  return independenceFlags.some(
    (f) => f.practitionerId === p.id && f.client === client && f.status === "red",
  );
}

/** Average allocation over the opportunity window; under 80% counts as placeable. */
function isAvailable(p: Practitioner, opp: Opportunity): boolean {
  let total = 0;
  let count = 0;
  for (let w = opp.expectedStartWeek; w < opp.expectedStartWeek + opp.durationWeeks; w += 1) {
    if (isOnLeave(p, w)) continue;
    total += getAllocatedPercent(p.id, w);
    count += 1;
  }
  if (count === 0) return false;
  return total / count < 90;
}

function matchRole(opp: Opportunity, role: RequiredRole): RoleMatch {
  // Niche roles (4+ named skills) demand the full set; broader roles take half.
  const needed = role.skills.length >= 4 ? role.skills.length : Math.ceil(role.skills.length / 2);
  const skillFit = (p: Practitioner) =>
    role.skills.filter((sk) => p.skills.includes(sk)).length >= needed;

  // Layered funnel: capability, then skills, then grade, then clearance, then diary.
  const byCapability = practitioners.filter(
    (p) =>
      p.country === "Singapore" &&
      !isBlocked(p, opp.client) &&
      (p.capability === opp.capability || skillFit(p)),
  );
  const bySkills = byCapability.filter(skillFit);
  // Exact grade or one grade above — a senior can cover a junior slot.
  const byGrade = bySkills.filter((p) => {
    const d = GRADES.indexOf(p.grade) - GRADES.indexOf(role.grade);
    return d === 0 || d === 1;
  });
  const byClearance = byGrade.filter(
    (p) => CLEARANCE_RANK[p.clearance] >= CLEARANCE_RANK[role.clearance],
  );
  const available = byClearance.filter((p) => isAvailable(p, opp));

  // Attribute the shortfall to the first constraint that bites.
  let reason: MismatchReason | null = null;
  if (available.length < role.count) {
    if (bySkills.length < role.count) reason = "Capability";
    else if (byGrade.length < role.count) reason = "Seniority";
    else if (byClearance.length < role.count) reason = "Clearance";
    else reason = "Seniority";
  }

  return { role, candidates: available.length, required: role.count, reason };
}

export function getOpportunityMatches(): OpportunityMatch[] {
  return opportunities.filter((opportunity) => opportunity.country === "Singapore").map((opportunity) => {
    const roles = opportunity.requiredRoles.map((role) => matchRole(opportunity, role));
    const required = roles.reduce((s, r) => s + r.required, 0);
    const covered = roles.reduce((s, r) => s + Math.min(r.candidates, r.required), 0);
    const coveragePct = required === 0 ? 100 : Math.round((covered / required) * 100);

    const status: MatchStatus =
      coveragePct === 100 ? "Matched" : coveragePct >= 60 ? "At risk" : "Mismatch";

    const reasons = Array.from(
      new Set(roles.map((r) => r.reason).filter((r): r is MismatchReason => r !== null)),
    );

    return {
      opportunity,
      status,
      roles,
      reasons,
      coveragePct,
      leadTimeWeeks: opportunity.expectedStartWeek,
      earlyWarning: status !== "Matched" && opportunity.expectedStartWeek >= 6,
    };
  });
}

export function getMismatchReasonCounts(): { reason: MismatchReason; count: number }[] {
  const tally: Record<MismatchReason, number> = { Capability: 0, Clearance: 0, Seniority: 0 };
  getOpportunityMatches().forEach((m) =>
    m.roles.forEach((r) => {
      if (r.reason) tally[r.reason] += 1;
    }),
  );
  return (Object.keys(tally) as MismatchReason[])
    .map((reason) => ({ reason, count: tally[reason] }))
    .filter((r) => r.count > 0);
}

/* --------------------------------------------------------- bench proposals */

export type ProposalKind = "Opportunity" | "Internal" | "Learning";

export interface BenchProposalOption {
  id: string;
  kind: ProposalKind;
  title: string;
  detail: string;
  fit: string;
  /** Weeks 0-2 load the option would consume, in percent. */
  percent: number;
  engagementId: string | null;
  billable: boolean;
  reasoning: ReasoningTraceStep[];
}

export interface BenchProposal {
  practitionerId: string;
  agent: string;
  headline: string;
  options: BenchProposalOption[];
}

const INTERNAL_WORK = [
  {
    title: "Proposal support — pursuit desk",
    detail: "Support two live pursuits with solution shaping, pricing models and orals rehearsal.",
  },
  {
    title: "Asset development — accelerator build",
    detail: "Build a reusable delivery accelerator for the capability's most repeated workstream.",
  },
  {
    title: "Methodology refresh — playbook rewrite",
    detail: "Refresh the capability playbook and reference architectures used on new engagements.",
  },
];

function gradeDistance(a: Grade, b: Grade): number {
  return Math.abs(GRADES.indexOf(a) - GRADES.indexOf(b));
}

/** Best pipeline role for this practitioner, scored on skills, clearance and timing. */
function bestOpportunityOption(p: Practitioner): BenchProposalOption | null {
  let best: { opp: Opportunity; role: RequiredRole; score: number; overlap: string[] } | null = null;

  opportunities.filter((opp) => opp.country === "Singapore").forEach((opp) => {
    if (isBlocked(p, opp.client)) return;
    opp.requiredRoles.forEach((role) => {
      const overlap = role.skills.filter((s) => p.skills.includes(s));
      let score = 0;
      if (opp.capability === p.capability) score += 40;
      score += overlap.length * 15;
      score -= gradeDistance(p.grade, role.grade) * 12;
      if (CLEARANCE_RANK[p.clearance] >= CLEARANCE_RANK[role.clearance]) score += 10;
      else score -= 40;
      score += Math.max(0, 10 - opp.expectedStartWeek);
      score += Math.round(opp.probabilityPct / 10);
      if (!best || score > best.score) best = { opp, role, score, overlap };
    });
  });

  if (!best) return null;
  const { opp, role, overlap } = best as {
    opp: Opportunity;
    role: RequiredRole;
    score: number;
    overlap: string[];
  };

  const fitBits = [
    opp.capability === p.capability
      ? `same capability (${p.capability})`
      : `adjacent capability (${opp.capability})`,
    overlap.length
      ? `skills overlap on ${overlap.join(", ")}`
      : `no direct skill overlap — ramp-up needed`,
    CLEARANCE_RANK[p.clearance] >= CLEARANCE_RANK[role.clearance]
      ? `${p.clearance} clearance meets the ${role.clearance} requirement`
      : `clearance gap: needs ${role.clearance}`,
    gradeDistance(p.grade, role.grade) === 0
      ? `grade matches the ${role.grade} slot`
      : `stretch into a ${role.grade} slot`,
  ];

  return {
    id: `opp-${opp.id}`,
    kind: "Opportunity",
    title: `${opp.name} — ${role.grade} role`,
    detail: `${opp.client} · ${opp.probabilityPct}% probability · starts week ${opp.expectedStartWeek + 1} for ${opp.durationWeeks} weeks at ${role.percent}%.`,
    fit: fitBits.join("; ") + ".",
    percent: role.percent,
    engagementId: null,
    billable: true,
    reasoning: [
      {
        label: "Checked capability fit",
        detail:
          opp.capability === p.capability
            ? `${p.capability} matches the opportunity capability.`
            : `${p.capability} is adjacent to the ${opp.capability} opportunity capability.`,
        status: "passed",
      },
      {
        label: "Checked skill overlap",
        detail: overlap.length
          ? `${overlap.length} required skill${overlap.length === 1 ? "" : "s"} matched: ${overlap.join(", ")}.`
          : "No required skills matched directly; ramp-up would be needed.",
        status: overlap.length ? "passed" : "neutral",
      },
      {
        label: "Checked grade and clearance",
        detail: `${p.grade} was compared with the ${role.grade} slot; ${p.clearance} clearance was compared with the ${role.clearance} requirement.`,
        status:
          CLEARANCE_RANK[p.clearance] >= CLEARANCE_RANK[role.clearance] ? "passed" : "failed",
      },
      {
        label: "Compared pipeline timing and confidence",
        detail: `${opp.probabilityPct}% probability, starting week ${opp.expectedStartWeek + 1} for ${opp.durationWeeks} weeks at ${role.percent}%.`,
      },
      {
        label: "Result",
        detail: `${opp.name} was the strongest eligible pipeline role for this practitioner.`,
      },
    ],
  };
}

function internalOption(p: Practitioner, index: number): BenchProposalOption {
  const work = INTERNAL_WORK[index % INTERNAL_WORK.length]!;
  const engagement =
    engagements.find((e) => e.capability === p.capability) ?? engagements[index % engagements.length]!;
  return {
    id: `int-${p.id}`,
    kind: "Internal",
    title: work.title,
    detail: `${work.detail} Anchored to ${engagement.client} delivery patterns, 3 weeks at 60%.`,
    fit: `Keeps ${p.name.split(" ")[0]} on ${p.capability} work while the pipeline firms up, and the output is reusable across the practice.`,
    percent: 60,
    engagementId: engagement.id,
    billable: false,
    reasoning: [
      {
        label: "Measured near-term spare capacity",
        detail: `This option uses 60% for 3 weeks against the practitioner’s current bench exposure.`,
      },
      {
        label: "Checked capability continuity",
        detail: `The work stays inside ${p.capability}, preserving relevant delivery experience.`,
        status: "passed",
      },
      {
        label: "Checked reuse value",
        detail: `${work.detail} The output can be reused across the practice.`,
        status: "passed",
      },
      {
        label: "Result",
        detail: `${work.title} was proposed as the internal-work option while pipeline demand firms up.`,
      },
    ],
  };
}

/** Skills the pipeline wants in this capability that the practitioner does not have. */
function learningOption(p: Practitioner, index: number): BenchProposalOption {
  const wanted = new Set<string>();
  opportunities
    .filter((o) => o.capability === p.capability)
    .forEach((o) => o.requiredRoles.forEach((r) => r.skills.forEach((s) => wanted.add(s))));
  const gaps = Array.from(wanted).filter((s) => !p.skills.includes(s)).slice(0, 3);
  const focus = gaps.length ? gaps : ["Client-facing storytelling", "Commercial acumen"];

  return {
    id: `learn-${p.id}`,
    kind: "Learning",
    title: `Targeted learning — ${focus[0]}`,
    detail: `Two-week guided path covering ${focus.join(", ")}, with a capability badge assessment at the end.`,
    fit: `${focus.length} skill gap${focus.length === 1 ? "" : "s"} appear in ${p.capability} pipeline roles ${p.name.split(" ")[0]} cannot currently be proposed for.`,
    percent: index % 2 === 0 ? 40 : 50,
    engagementId: null,
    billable: false,
    reasoning: [
      {
        label: "Read capability pipeline demand",
        detail: `Checked required skills across ${p.capability} pipeline roles.`,
      },
      {
        label: "Compared current skills with demand",
        detail: gaps.length
          ? `${gaps.length} current gap${gaps.length === 1 ? "" : "s"} found: ${gaps.join(", ")}.`
          : "No direct pipeline skill gap was found; the fallback focus is client-facing and commercial development.",
        status: gaps.length ? "failed" : "neutral",
      },
      {
        label: "Set a targeted learning path",
        detail: `A two-week path covers ${focus.join(", ")} with a capability badge assessment.`,
      },
      {
        label: "Result",
        detail: `Targeted learning was proposed to improve eligibility for future ${p.capability} roles.`,
      },
    ],
  };
}

export function getBenchProposal(entry: BenchEntry, index = 0): BenchProposal {
  const p = entry.practitioner;
  const options: BenchProposalOption[] = [];
  const opp = bestOpportunityOption(p);
  if (opp) options.push(opp);
  options.push(internalOption(p, index));
  options.push(learningOption(p, index));

  return {
    practitionerId: p.id,
    agent: "Bench Agent",
    headline: `${entry.unallocatedDays} unallocated days in the next 3 weeks (${Math.round(
      (entry.unallocatedDays / (3 * WORKING_DAYS_PER_WEEK)) * 100,
    )}% of capacity). Atlas proposes three ways to use them.`,
    options,
  };
}

/** True when a session-added allocation already covers this practitioner. */
export function hasSessionAllocation(practitionerId: string): boolean {
  return allocations.some((a) => a.practitionerId === practitionerId && a.id.startsWith("ses-"));
}
