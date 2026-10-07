/**
 * Ask Atlas — builds the compact data context for the chat drawer and calls
 * the model through the server function.
 *
 * Only aggregates and short lists leave the browser. Nothing sensitive
 * (compensation band, notice period) is ever paired with a name, following
 * the same rule as the other natural-language features.
 */
import { askAtlasAI } from "@/lib/ask-atlas.functions";

import { getEscalatedApprovals } from "./approvals";
import { getPracticeDashboard, getProjectDashboard } from "./dashboard";
import { getEngagementEconomics } from "./economics";
import { getHoldViews } from "./holds";
import { getInboxItems, getRegionalInboxItems } from "./inbox-store";
import { bumpAll } from "./remote/bus";
import { auditEvents } from "./seed";
import {
  getBench,
  getCountryComparison,
  getCrossBorderSecondments,
  getDemandSupplyByCountry,
  getDemandSupplyByProduct,
  getDemandSupplyBySkillSet,
  getOverallUtilisation,
  getPyramidVsPlan,
  getRegionalSummary,
  getUtilisationByWeek,
} from "./selectors";
import type { PersonaId } from "./session";
import { practitionerAskContext } from "./practitioner-self";

/** How long we wait for the model before showing the fallback line. */
export const ASK_TIMEOUT_MS = 6_000;

export const ASK_FALLBACK =
  "I couldn't reach the assistant just now — try the Reports or Capacity page for that.";

export interface AskOutcome {
  text: string;
  usedAi: boolean;
}

const PERSONA_LABEL: Record<PersonaId, string> = {
  "practice-manager": "the Offering Lead",
  "project-manager": "the Engagement Partner",
  "regional-managing-partner": "the Regional Managing Partner",
  "resource-manager": "the Resource Manager",
  practitioner: "a Practitioner asking about their own staffing",
};

type Ctx = Record<string, unknown>;

function tiles(list: { label: string; display: string; delta: number; footnote: string }[]) {
  return list.map((t) => ({ metric: t.label, value: t.display, change: t.delta, note: t.footnote }));
}

/* ------------------------------------------------------------- Offering Lead */

function offeringLeadContext(): Ctx {
  const dash = getPracticeDashboard();
  const utilisation = getUtilisationByWeek();
  const pending = getInboxItems().filter((i) => i.status === "pending" || i.status === "escalated");
  return {
    scope: "Singapore practice",
    heroMetrics: tiles(dash.tiles),
    topPriorities: dash.priorities.map((p) => ({ title: p.title, detail: p.detail, severity: p.severity })),
    atAGlance: dash.glance.map((g) => ({ label: g.label, value: g.value, detail: g.detail })),
    capacity: {
      source: "Capacity, 13-week window",
      overallUtilisationPct: getOverallUtilisation(),
      targetPct: 75,
      byWeek: utilisation.map((u) => ({ week: u.label, utilisationPct: u.utilisationPct })),
    },
    bench: {
      source: "Bench, next 3 weeks",
      people: getBench(3, 5)
        .slice(0, 12)
        .map((b) => ({
          name: b.practitioner.name,
          grade: b.practitioner.grade,
          skillSet: b.practitioner.skillSet,
          unallocatedDays: b.unallocatedDays,
        })),
    },
    demandVsSupplyBySkillSet: getDemandSupplyBySkillSet(),
    demandVsSupplyByProduct: getDemandSupplyByProduct(),
    pyramid: getPyramidVsPlan().map((r) => ({
      grade: r.grade,
      actualPct: r.sharePct,
      planPct: r.planSharePct,
      deviationPct: r.deviationPct,
    })),
    pendingApprovals: {
      source: "Approvals inbox",
      count: pending.length,
      items: pending.slice(0, 8).map((i) => ({
        type: i.type,
        grade: i.grade,
        proposedBy: i.proposedBy,
        guardrailsFailed: i.guardrails.filter((g) => !g.passed).map((g) => g.name),
      })),
    },
  };
}

/* -------------------------------------------------------- Engagement Partner */

function engagementPartnerContext(): Ctx {
  const dash = getProjectDashboard();
  const fin = dash.financials;
  const eco = getEngagementEconomics(fin.engagement.id);
  const holds = getHoldViews().filter((h) => !h.expired);
  return {
    scope: `Engagement ${fin.engagement.name} (${fin.engagement.client})`,
    heroMetrics: tiles(dash.tiles),
    topPriorities: dash.priorities.map((p) => ({ title: p.title, detail: p.detail, severity: p.severity })),
    atAGlance: dash.glance.map((g) => ({ label: g.label, value: g.value, detail: g.detail })),
    marginHealth: {
      source: "Engagement economics",
      projectedPct: fin.projectedMarginPct,
      soldPct: fin.soldMarginPct,
      floorPct: fin.floorPct,
      belowFloor: fin.projectedMarginPct < fin.floorPct,
      budgetBurnPct: fin.budgetBurnPct,
      constraints: eco?.constraints.map((c) => ({ label: c.label, passed: c.passed, detail: c.detail })) ?? [],
    },
    teamComposition: {
      source: "Engagement team",
      headcount: fin.team.length,
      byGrade: dash.teamMix.map((m) => ({ grade: m.name, people: m.value })),
      chargeabilityPct: fin.teamChargeabilityPct,
    },
    openRoles: { source: "Request resources", count: fin.openRoles },
    holdsAndShortlists: {
      source: "Holds",
      activeHolds: holds.length,
      items: holds.slice(0, 8).map((h) => ({
        grade: h.practitioner.grade,
        skillSet: h.practitioner.skillSet,
        allocationPct: h.percent,
        independenceClear: h.independenceGreen,
        needsClientPartner: h.requiresPartner,
        confirmationStatus: h.confirmation ? "requested" : "not requested",
      })),
    },
  };
}

/* ------------------------------------------------ Regional Managing Partner */

function regionalContext(): Ctx {
  const summary = getRegionalSummary();
  const secondments = getCrossBorderSecondments();
  const inflow = new Map<string, number>();
  secondments.forEach((s) => inflow.set(s.toCountry, (inflow.get(s.toCountry) ?? 0) + 1));
  const topDestination = [...inflow.entries()].sort((a, b) => b[1] - a[1])[0];
  const decisions = getEscalatedApprovals(getRegionalInboxItems()).filter(
    (i) => i.status === "pending" || i.status === "escalated",
  );
  return {
    scope: "Core AP region — regional rollup only, no per-practitioner detail",
    heroMetrics: {
      source: "Regional dashboard",
      utilisationPct: summary.utilisationPct,
      projectedMarginPct: summary.projectedMarginPct,
      pipelineFte: summary.pipelineFte,
      independenceBreaches: summary.independenceBreaches,
      benchPeople: summary.benchPeople,
      benchDays: summary.benchDays,
    },
    countryComparison: {
      source: "Country comparison",
      rows: getCountryComparison().map((c) => ({
        country: c.country,
        offeringLead: c.offeringLead,
        utilisationPct: c.utilisationPct,
        marginPct: c.marginPct,
        benchDays: c.benchDays,
        pyramidDeviationPct: c.pyramidDeviationPct,
        openPipelineFte: c.openPipelineFte,
        status: c.status,
      })),
    },
    demandVsSupplyByCountry: { source: "Demand vs Supply by country", rows: getDemandSupplyByCountry() },
    crossBorderMobility: {
      source: "Cross-border mobility",
      total: secondments.length,
      proposed: secondments.filter((s) => s.status === "proposed").length,
      netFlowToward: topDestination ? topDestination[0] : null,
    },
    leadershipDecisions: {
      source: "Leadership Decisions",
      count: decisions.length,
      items: decisions.slice(0, 5).map((i) => ({
        type: i.type,
        title: i.title,
        grade: i.grade,
        guardrailsFailed: i.guardrails.filter((g) => !g.passed).map((g) => g.name),
      })),
    },
  };
}

export function buildAskContext(persona: PersonaId): Ctx {
  if (persona === "project-manager") return engagementPartnerContext();
  if (persona === "regional-managing-partner") return regionalContext();
  if (persona === "practitioner") return practitionerAskContext();
  return offeringLeadContext();
}

/* ------------------------------------------------------------------- audit */

function logAsk(question: string, outcome: string, fields: string[]): void {
  auditEvents.push({
    id: `aud-ask-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    timestamp: new Date().toISOString(),
    agent: "Ask Atlas",
    action: `Answered a question: "${question.slice(0, 120)}"`,
    dataAccessed: fields,
    outcome: outcome.slice(0, 180),
    humanOverride: false,
  });
  bumpAll();
}

async function withTimeout<T>(work: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error("timeout")), ms);
  });
  try {
    return await Promise.race([work, timeout]);
  } finally {
    clearTimeout(timer!);
  }
}

export async function askAtlas(question: string, persona: PersonaId): Promise<AskOutcome> {
  const context = buildAskContext(persona);
  const fields = Object.keys(context);
  try {
    const text = await withTimeout(
      askAtlasAI({ data: { question, persona: PERSONA_LABEL[persona], context } }),
      ASK_TIMEOUT_MS,
    );
    if (!text.trim()) throw new Error("empty response");
    logAsk(question, text.trim(), fields);
    return { text: text.trim(), usedAi: true };
  } catch (err) {
    logAsk(
      question,
      `Assistant unavailable (${err instanceof Error ? err.message : "error"}) — fallback shown`,
      fields,
    );
    return { text: ASK_FALLBACK, usedAi: false };
  }
}
