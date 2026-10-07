import { engagements, practitioners } from "./seed";
import { independenceFlags } from "./seed";
import { isRmpCountry, type ApprovalStatus, type Clearance, type Grade } from "./types";

export type InboxItemType =
  | "Bench proposal"
  | "Allocation confirmation"
  | "Cross-border secondment"
  | "Partner-level assignment"
  | "Over-servicing beyond budget";

export const INBOX_TYPES: InboxItemType[] = [
  "Bench proposal",
  "Allocation confirmation",
  "Cross-border secondment",
  "Partner-level assignment",
  "Over-servicing beyond budget",
];

export type GuardrailName = "Independence" | "Margin" | "Clearance" | "Client constraints";

export interface GuardrailCheck {
  name: GuardrailName;
  passed: boolean;
  detail: string;
}

export type ChainStepStatus = "approved" | "pending" | "blocked" | "not required";

export interface ChainStep {
  role: string;
  name: string;
  status: ChainStepStatus;
  note: string;
}

export interface InboxItem {
  id: string;
  type: InboxItemType;
  title: string;
  proposal: string;
  practitionerId: string;
  practitionerName: string;
  grade: Grade;
  client: string;
  engagementName: string;
  proposedBy: string;
  rationale: string;
  guardrails: GuardrailCheck[];
  chain: ChainStep[];
  dataAccessed: string[];
  status: ApprovalStatus;
  createdAt: string;
}

const AGENT_FOR_TYPE: Record<InboxItemType, string> = {
  "Bench proposal": "Bench Agent",
  "Allocation confirmation": "Scheduler Agent",
  "Cross-border secondment": "Mobility Agent",
  "Partner-level assignment": "Scheduler Agent",
  "Over-servicing beyond budget": "Margin Agent",
};

export const GRADE_RANK: Record<Grade, number> = {
  Analyst: 0,
  Consultant: 1,
  "Senior Consultant": 2,
  Manager: 3,
  "Senior Manager": 4,
  Director: 5,
};

const CLEARANCE_RANK: Record<Clearance, number> = { None: 0, Baseline: 1, Secret: 2 };

function hoursAgo(h: number): string {
  return new Date(Date.now() - h * 3_600_000).toISOString();
}

/**
 * The inbox is derived deterministically from the seed so both personas see the
 * same queue. Each item carries its own guardrail evidence and approval chain.
 */
function buildItems(
  people = practitioners.filter((p) => p.country === "Singapore"),
  work = engagements.filter((e) => e.country === "Singapore"),
  idPrefix = "INB",
): InboxItem[] {
  return Array.from({ length: 15 }, (_, i) => {
    const type = INBOX_TYPES[i % INBOX_TYPES.length]!;
    const p = people[(i * 11) % people.length]!;
    const e = work[(i * 5) % work.length]!;
    const requiresPartner = GRADE_RANK[p.grade] >= GRADE_RANK.Manager;

    const independenceRed = independenceFlags.some(
      (f) => f.practitionerId === p.id && f.client === e.client && f.status === "red",
    );
    const clearanceOk =
      CLEARANCE_RANK[p.clearance] >= CLEARANCE_RANK[e.clientConstraints.clearance];
    const projectedMargin =
      e.soldMarginPct - (type === "Over-servicing beyond budget" ? 9 : i % 3 === 0 ? 4 : 1);
    const marginOk = projectedMargin >= e.marginFloorPct;
    const constraintsOk = !(e.clientConstraints.namedTeam && type === "Cross-border secondment");

    const guardrails: GuardrailCheck[] = [
      {
        name: "Independence",
        passed: !independenceRed,
        detail: independenceRed
          ? `Red flag on record for ${p.name} against ${e.client}.`
          : `No conflicts on record for ${p.name} against ${e.client}.`,
      },
      {
        name: "Margin",
        passed: marginOk,
        detail: `Projected ${projectedMargin}% against a ${e.marginFloorPct}% floor (sold at ${e.soldMarginPct}%).`,
      },
      {
        name: "Clearance",
        passed: clearanceOk,
        detail: clearanceOk
          ? e.clientConstraints.clearance === "None"
            ? `${e.client} sets no clearance requirement for this work.`
            : "Meets clearance requirement."
          : "Does not meet clearance requirement.",
      },
      {
        name: "Client constraints",
        passed: constraintsOk,
        detail: constraintsOk
          ? `${e.clientConstraints.onsiteDays} onsite days per week${e.clientConstraints.noOffshoreData ? ", no offshore data" : ""}${e.clientConstraints.namedTeam ? ", named team list" : ""}.`
          : `${e.client} contracts a named team — a secondment outside that list needs a contract variation.`,
      },
    ];

    const blocked = guardrails.some((g) => !g.passed);

    const proposal: Record<InboxItemType, string> = {
      "Bench proposal": `Redeploy ${p.name} (${p.grade}) onto ${e.name} at 60% for 4 weeks to close bench exposure.`,
      "Allocation confirmation": `Convert the soft-booked for ${p.name} (${p.grade}) on ${e.name} into a confirmed allocation at 80%.`,
      "Cross-border secondment": `Second ${p.name} (${p.grade}) from Singapore to the ${e.client} programme team in Kuala Lumpur for 6 weeks.`,
      "Partner-level assignment": `Appoint ${p.name} as engagement lead on ${e.name}, replacing ${e.projectManager} for the remaining phase.`,
      "Over-servicing beyond budget": `Extend ${p.name} on ${e.name} by 3 weeks beyond the sold budget to protect the delivery date.`,
    };

    const rationale: Record<InboxItemType, string> = {
      "Bench proposal": `${p.name} has ${5 + (i % 4)} unallocated days in the next 3 weeks and holds ${p.skills.slice(0, 2).join(" and ")}, which the ${e.capability} workstream needs from week 2.`,
      "Allocation confirmation": `The soft-booked expires in 48 hours. ${p.name} is the only ${p.grade} with ${p.skills[0]} free across the full window, and confirming keeps the pyramid inside plan.`,
      "Cross-border secondment": `Local supply for ${e.capability} is exhausted for the next 5 weeks. ${p.name} has prior ${e.industry} delivery experience and no leave booked.`,
      "Partner-level assignment": `${e.name} has slipped two milestones. ${p.name} carries the deepest ${e.industry} relationship and has headroom after week 3.`,
      "Over-servicing beyond budget": `Scope absorbed two extra regulatory workshops. Stopping at budget risks the go-live; the overrun costs ${projectedMargin < e.marginFloorPct ? "more than" : "less than"} the penalty clause.`,
    };

    const chain: ChainStep[] = [
      {
        role: "Practice Manager",
        name: p.practiceManager,
        status: blocked ? "blocked" : "pending",
        note: blocked
          ? "Cannot clear while a guardrail check is failing."
          : `Owns ${p.name}'s development plan and utilisation.`,
      },
      {
        role: "Engagement Partner",
        name: e.partner,
        status: requiresPartner ? "pending" : "not required",
        note: requiresPartner
          ? `Required because ${p.name} is ${p.grade} grade or above.`
          : `Not required below Manager grade (${p.name} is ${p.grade}).`,
      },
    ];

    const status: ApprovalStatus =
      i < 8 ? "pending" : i % 3 === 0 ? "escalated" : i % 3 === 1 ? "approved" : "rejected";

    return {
      id: `${idPrefix}-${String(i + 1).padStart(3, "0")}`,
      type,
      title: `${type} · ${e.client}`,
      proposal: proposal[type],
      practitionerId: p.id,
      practitionerName: p.name,
      grade: p.grade,
      client: e.client,
      engagementName: e.name,
      proposedBy: AGENT_FOR_TYPE[type],
      rationale: rationale[type],
      guardrails,
      chain,
      dataAccessed: [
        `practitioner:${p.id} (grade, skills, clearance, leave)`,
        `engagement:${e.id} (margin, client constraints)`,
        "utilisation:13-week window",
        "independence register",
      ],
      status,
      createdAt: hoursAgo(3 + i * 7),
    } satisfies InboxItem;
  });
}

export const inboxItems: InboxItem[] = buildItems();
export const regionalInboxItems: InboxItem[] = buildItems(
  practitioners.filter((person) => isRmpCountry(person.country)),
  engagements.filter((engagement) => isRmpCountry(engagement.country)),
  "REG-INB",
);

/*
 * Ensure the Regional Managing Partner always has a short Leadership Decisions
 * list to demo: the Director-level structural assignment starts pending, and
 * the escalated over-servicing item is a material margin override.
 */
for (const item of regionalInboxItems) {
  if (item.type === "Partner-level assignment" && item.grade === "Director") item.status = "pending";
  if (item.type === "Over-servicing beyond budget" && item.status === "escalated") {
    item.guardrails = item.guardrails.map((g) =>
      g.name === "Margin" ? { ...g, passed: false, detail: "Projected 21% against a 28% floor (sold at 36%)." } : g,
    );
  }
}

/** Region-wide items that genuinely require executive sign-off. */
export function getEscalatedApprovals(items: InboxItem[] = inboxItems): InboxItem[] {
  return items.filter((item) => {
    const failedMargin = item.guardrails.find(
      (guardrail) => guardrail.name === "Margin" && !guardrail.passed,
    );
    const marginValues = failedMargin?.detail.match(/\d+(?:\.\d+)?/g)?.map(Number) ?? [];
    const marginShortfall = marginValues.length >= 2
      ? (marginValues[1] ?? 0) - (marginValues[0] ?? 0)
      : 0;
    const materialMarginOverride =
      item.type === "Over-servicing beyond budget" && marginShortfall >= 5;
    const independenceRemediation = item.guardrails.some(
      (guardrail) => guardrail.name === "Independence" && !guardrail.passed,
    );
    const structuralPyramidChange =
      item.type === "Partner-level assignment" && item.grade === "Director";

    return materialMarginOverride || independenceRemediation || structuralPyramidChange;
  });
}
