import { useSyncExternalStore } from "react";

import { allocations, approvals, auditEvents, engagements, practitioners } from "./seed";
import { DAY_RATE } from "./shortlist";
import type { Engagement, Grade } from "./types";

export interface ConstraintChip {
  label: string;
  passed: boolean;
  detail: string;
}

export interface EngagementEconomics {
  engagement: Engagement;
  soldMarginPct: number;
  floorPct: number;
  projectedMarginPct: number;
  headcount: number;
  weeklyCostSgd: number;
  constraints: ConstraintChip[];
}

/** Deterministic drift so each engagement shows a believable projected margin. */
function drift(id: string): number {
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) % 97;
  return (h % 13) - 6; // -6 .. +6 percentage points
}

export function getEngagementEconomics(engagementId: string): EngagementEconomics | undefined {
  const engagement = engagements.find((e) => e.id === engagementId);
  if (!engagement) return undefined;

  const team = allocations.filter((a) => a.engagementId === engagement.id);
  const ids = new Set(team.map((a) => a.practitionerId));
  const weeklyCostSgd = team.reduce((sum, a) => {
    const p = practitioners.find((x) => x.id === a.practitionerId);
    if (!p) return sum;
    return sum + (DAY_RATE[p.grade] * 5 * a.percent) / 100;
  }, 0);

  const c = engagement.clientConstraints;
  const onsiteMet = c.onsiteDays <= 3;
  const clearedTeam = [...ids].every((id) => {
    const p = practitioners.find((x) => x.id === id);
    if (!p) return true;
    const rank = { None: 0, Baseline: 1, Secret: 2 } as const;
    return rank[p.clearance] >= rank[c.clearance];
  });

  return {
    engagement,
    soldMarginPct: engagement.soldMarginPct,
    floorPct: engagement.marginFloorPct,
    projectedMarginPct: Math.round(engagement.soldMarginPct + drift(engagement.id)),
    headcount: ids.size,
    weeklyCostSgd: Math.round(weeklyCostSgd),
    constraints: [
      {
        label: `Clearance · ${c.clearance}`,
        passed: clearedTeam,
        detail: clearedTeam
          ? `Every team member meets the ${c.clearance} requirement.`
          : `At least one team member falls short of ${c.clearance} clearance.`,
      },
      {
        label: `On-site ${c.onsiteDays} of 5 days`,
        passed: onsiteMet,
        detail: onsiteMet
          ? `${c.onsiteDays} on-site days per week, the rest remote — inside the agreed split.`
          : `${c.onsiteDays} on-site days per week exceeds the remote-friendly split and needs client sign-off.`,
      },
      {
        label: c.namedTeam ? "Named-team clause" : "No named-team clause",
        passed: !c.namedTeam,
        detail: c.namedTeam
          ? "Contract names the delivery team — any substitution needs a contract variation."
          : "Team composition can change without a contract variation.",
      },
      {
        label: c.noOffshoreData ? "No offshore data" : "Offshore data permitted",
        passed: !c.noOffshoreData,
        detail: c.noOffshoreData
          ? "Client data must stay in Singapore — offshore delivery centres are blocked."
          : "Delivery centres outside Singapore may process client data.",
      },
    ],
  };
}

/** Margin impact of adding one person at `grade` for `weeks` at `percent` effort. */
export function marginImpact(
  eco: EngagementEconomics,
  grade: Grade,
  weeks: number,
  percent: number,
): { projectedMarginPct: number; costSgd: number; breachesFloor: boolean } {
  const costSgd = Math.round((DAY_RATE[grade] * 5 * percent * weeks) / 100);
  const revenueBase = Math.max(eco.weeklyCostSgd, 1) * 13 * 2.2;
  const deltaPct = (costSgd / revenueBase) * 100;
  const projectedMarginPct = Math.round((eco.projectedMarginPct - deltaPct) * 10) / 10;
  return { projectedMarginPct, costSgd, breachesFloor: projectedMarginPct < eco.floorPct };
}

export function recordMarginDecision(input: {
  eco: EngagementEconomics;
  grade: Grade;
  projectedMarginPct: number;
  override: boolean;
  rationale: string;
  decidedBy: string;
}) {
  const now = new Date().toISOString();
  approvals.push({
    id: `apr-margin-${Date.now()}`,
    type: input.override ? "Margin exception" : "Allocation",
    subject: `${input.grade} added to ${input.eco.engagement.name}`,
    proposedBy: "Margin Agent",
    rationale: `Projected margin ${input.projectedMarginPct}% against a ${input.eco.floorPct}% floor.`,
    status: input.override ? "approved-with-change" : "approved",
    decisionRationale: input.rationale,
    decidedBy: input.decidedBy,
    createdAt: now,
    decidedAt: now,
  });
  auditEvents.push({
    id: `aud-margin-${Date.now()}`,
    timestamp: now,
    agent: "Margin Agent",
    action: `${input.override ? "Client Partner override of the margin floor" : "Allocation within the margin floor"} on ${input.eco.engagement.name}`,
    dataAccessed: ["engagement.margin", "allocation.costs", "rate.card"],
    outcome: `Projected margin ${input.projectedMarginPct}% (floor ${input.eco.floorPct}%)`,
    humanOverride: input.override,
  });
  emit();
}

// ---------------------------------------------------------------- change mgmt

export type ChangeKind = "Scope" | "Timeline" | "Budget";

export interface RampAction {
  id: string;
  kind: "Ramp-up" | "Ramp-down";
  detail: string;
  grade: Grade;
  fte: number;
  fromWeek: number;
  status: "proposed" | "sent";
}

export interface ChangeProposal {
  engagementId: string;
  kind: ChangeKind;
  magnitudePct: number;
  currentFte: number;
  revisedFte: number;
  marginAfterPct: number;
  narrative: string;
  actions: RampAction[];
}

export function buildChangeProposal(
  eco: EngagementEconomics,
  kind: ChangeKind,
  magnitudePct: number,
): ChangeProposal {
  const team = allocations.filter((a) => a.engagementId === eco.engagement.id);
  const currentFte = Math.round((team.reduce((s, a) => s + a.percent, 0) / 100) * 10) / 10;

  const factor =
    kind === "Scope"
      ? 1 + magnitudePct / 100
      : kind === "Timeline"
        ? 1 / (1 + magnitudePct / 100)
        : 1 - magnitudePct / 200;
  const revisedFte = Math.round(currentFte * factor * 10) / 10;
  const deltaFte = Math.round((revisedFte - currentFte) * 10) / 10;

  const narrative =
    kind === "Scope"
      ? `Scope moves ${magnitudePct >= 0 ? "up" : "down"} ${Math.abs(magnitudePct)}%, so the envelope changes by ${deltaFte} FTE at the same run rate.`
      : kind === "Timeline"
        ? `Compressing the timeline by ${magnitudePct}% means the same effort in fewer weeks — the envelope moves by ${deltaFte} FTE.`
        : `A ${magnitudePct}% budget change holds margin only if the envelope moves by ${deltaFte} FTE.`;

  const rampUp = deltaFte > 0;
  const grades: Grade[] = rampUp ? ["Consultant", "Senior Consultant"] : ["Analyst", "Consultant"];
  const per = Math.max(0.5, Math.round((Math.abs(deltaFte) / grades.length) * 10) / 10);

  const actions: RampAction[] = grades.map((grade, i) => ({
    id: `ramp-${eco.engagement.id}-${kind}-${grade}`,
    kind: rampUp ? "Ramp-up" : "Ramp-down",
    grade,
    fte: per,
    fromWeek: 2 + i,
    detail: rampUp
      ? `Add ${per} FTE at ${grade} from week ${2 + i}, drawn from the bench before going to market.`
      : `Release ${per} FTE at ${grade} from week ${2 + i} and return them to the pool for redeployment.`,
    status: "proposed",
  }));

  return {
    engagementId: eco.engagement.id,
    kind,
    magnitudePct,
    currentFte,
    revisedFte,
    marginAfterPct:
      Math.round((eco.projectedMarginPct - (rampUp ? Math.abs(deltaFte) * 1.4 : -Math.abs(deltaFte) * 1.1)) * 10) / 10,
    narrative,
    actions,
  };
}

let version = 0;
const listeners = new Set<() => void>();
const sentActions = new Set<string>();

function emit() {
  version += 1;
  listeners.forEach((l) => l());
}

export function useEconomicsVersion(): number {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => version,
    () => 0,
  );
}

export function isActionSent(id: string): boolean {
  return sentActions.has(id);
}

export function sendRampForApproval(eco: EngagementEconomics, action: RampAction) {
  if (sentActions.has(action.id)) return;
  sentActions.add(action.id);
  const now = new Date().toISOString();
  approvals.push({
    id: `apr-${action.id}`,
    type: "Allocation",
    subject: `${action.kind}: ${action.fte} FTE ${action.grade} on ${eco.engagement.name}`,
    proposedBy: "Change Agent",
    rationale: action.detail,
    status: "pending",
    createdAt: now,
  });
  auditEvents.push({
    id: `aud-${action.id}`,
    timestamp: now,
    agent: "Change Agent",
    action: `${action.kind} proposed for ${eco.engagement.name}`,
    dataAccessed: ["engagement.scope", "allocation.record", "bench.availability"],
    outcome: "Sent to the approvals inbox",
    humanOverride: false,
  });
  emit();
}
