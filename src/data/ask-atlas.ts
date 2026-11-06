import { getPortfolioSummary } from "./portfolio";
import { partnerMetrics, partnerPursuits, PARTNER } from './partner';
/**
 * Ask Atlas — builds the compact data context for the chat drawer and calls
 * the model through the server function.
 *
 * Only aggregates and short lists leave the browser. Nothing sensitive
 * (compensation band, notice period) is ever paired with a name, following
 * the same rule as the other natural-language features.
 */
import { askAtlasAI } from "@/lib/ask-atlas.functions";
import { getLanguage, translateCopy } from '@/locales/i18n';
import { languageAuditField } from '@/lib/ai-language';
import { routeQuestion, type RoutedAnswer } from "./ask-router";

import { getEscalatedApprovals } from "./approvals";
import { getPracticeDashboard, getProjectDashboard } from "./dashboard";
import { getEngagementEconomics } from "./economics";
import { getHoldViews } from "./holds";
import { getInboxItems, getRegionalInboxItems } from "./inbox-store";
import { bumpAll } from "./remote/bus";
import { auditEvents } from "./seed";
import { getAlerts } from "./alerts";
import { weeks } from "./calendar";
import { DEMO_RESOURCE_MANAGER } from "./rm-fields";
import { getRoleQueue, getDecision } from "./role-fill";
import { getScheduleRequests } from "./schedule-requests";
import { getSelf, getSelfStatus } from "./practitioner-self";
import { GRADE_KPI, getNextFourWeeks, getScorecard, getSkillSubmissions, getYtdUtilisation } from "./practitioner-extras";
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
import { getOpenDemand, getRmDashboard } from "./resource-manager";

/** How long we wait for the model before showing the fallback line. */
export const ASK_TIMEOUT_MS = 6_000;

export const ASK_FALLBACK =
  "I couldn't reach the assistant just now — try the Reports or Capacity page for that.";

export interface AskOutcome {
  text: string;
  usedAi: boolean;
  routed?: RoutedAnswer | undefined;
}

export const ASK_NO_DATA =
  "I can't answer that from Atlas data. Try asking about availability, utilisation, a talent search, a capability count or a scenario.";

const PERSONA_LABEL: Record<PersonaId, string> = {
  partner: "the Finance Transformation Partner",
  "practice-manager": "the Offering Lead",
  "project-manager": "the Engagement Partner",
  "regional-managing-partner": "the Regional Managing Partner",
  "resource-manager": "the Resource Manager",
  practitioner: "a Practitioner asking about their own staffing",
  "engagement-manager": "the Engagement Manager",
  coach: "the Coach",
  "pursuit-lead": "the Pursuit Lead",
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
        .slice(0, 20)
        .map((b) => ({
          name: b.practitioner.name,
          grade: b.practitioner.grade,
          skillSet: b.practitioner.skillSet,
          skills: b.practitioner.skills,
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

/* ---------------------------------------------------------- Resource Manager */

function resourceManagerContext(): Ctx {
  const d = getRmDashboard();
  const demand = getOpenDemand();
  const byGrade = new Map<string, number>();
  d.rows.forEach((r) => byGrade.set(r.practitioner.grade, (byGrade.get(r.practitioner.grade) ?? 0) + 1));
  return {
    scope: "Resource Manager's own book of practitioners plus Core AP open demand",
    myBook: {
      source: "Resource Manager dashboard",
      practitioners: d.myCount,
      averageUtilisationPct: d.myUtilisation,
      onBench: d.myBench.length,
      pendingActions: d.pendingActions,
      byGrade: Object.fromEntries(byGrade),
      benchIds: d.myBench.slice(0, 20).map((r) => ({ id: r.practitioner.id, name: r.practitioner.name, grade: r.practitioner.grade, skillSet: r.practitioner.skillSet, skills: r.practitioner.skills, country: r.practitioner.country, freeDays: r.benchDays })),
    },
    apBenchPeople: d.apBench,
    openDemand: {
      source: "Assignments — open demand",
      totalRoles: demand.length,
      totalFte: Math.round(demand.reduce((s, r) => s + (r.count * r.percent) / 100, 0) * 10) / 10,
      rows: demand.slice(0, 15).map((r) => ({ opportunityId: r.opportunity.id, stage: r.opportunity.pipelineStage, country: r.opportunity.country, grade: r.grade, skillSet: r.skillSet, count: r.count, percent: r.percent, startWeek: r.startWeek })),
    },
  };
}

const wkLabel = (w: number) => weeks[w]?.label ?? `week ${w + 1}`;

function engagementPartnerExtras(base: Ctx): Ctx {
  const dash = getProjectDashboard();
  const eng = dash.financials.engagement;
  const pending = getInboxItems().filter((i) => (i.status === "pending" || i.status === "escalated") && i.engagementName === eng.name);
  return {
    ...base,
    staffing: {
      source: "My Engagement and Request Resources",
      teamHeadcount: dash.financials.team.length,
      openRolesStillToFill: dash.financials.openRoles,
      fullyStaffed: dash.financials.openRoles === 0,
    },
    pendingApprovals: {
      source: "Approvals inbox (this engagement)",
      count: pending.length,
      items: pending.slice(0, 8).map((i) => ({ type: i.type, grade: i.grade, status: i.status, guardrailsFailed: i.guardrails.filter((g) => !g.passed).map((g) => g.name) })),
    },
  };
}

function resourceManagerExtras(base: Ctx): Ctx {
  const alerts = getAlerts((p) => p.resourceManager === DEMO_RESOURCE_MANAGER);
  const nextRoles = getRoleQueue().filter((d) => !getDecision(d.id)).slice(0, 12);
  return {
    ...base,
    rollOffsInMyBook: {
      source: "Alerts (roll-off = free days jump 3+ in a week with nothing booked after)",
      items: alerts.filter((a) => a.kind === "Roll-off").slice(0, 12).map((a) => ({ detail: a.text, week: wkLabel(a.week), severity: a.severity })),
    },
    otherAlerts: alerts.filter((a) => a.kind !== "Roll-off").slice(0, 8).map((a) => ({ kind: a.kind, detail: a.text, severity: a.severity })),
    openRolesStartingNext: {
      source: "Role Fill queue (unfilled, soonest start first)",
      items: nextRoles.map((d) => ({ opportunity: d.opportunity.name, country: d.opportunity.country, stage: d.opportunity.pipelineStage, role: `${d.count}x ${d.grade} ${d.skillSet}`, starts: wkLabel(d.startWeek), probabilityPct: d.opportunity.probabilityPct })),
    },
    pendingScheduleRequests: getScheduleRequests().filter((r) => r.state === "pending").length,
  };
}

function practitionerExtras(base: Ctx): Ctx {
  const p = getSelf();
  if (!p) return base;
  const s = getSelfStatus(p);
  return {
    ...base,
    kpi: {
      source: "My dashboard — KPI scorecard (YTD estimated from practice history)",
      gradeTargetPct: GRADE_KPI[p.grade],
      ytdUtilisationPct: getYtdUtilisation(p),
      scorecard: getScorecard(p).map((c) => ({ measure: c.label, value: c.value, target: c.target, onTrack: c.ok })),
    },
    availability: {
      source: "My Schedule",
      nextFullyFreeWeek: s.freeFromLabel ?? "not fully free in the next 13 weeks",
      freeDaysNext13Weeks: s.benchDays,
      nextFourWeeks: getNextFourWeeks(p).map((w) => ({ week: wkLabel(w.week), plan: w.items })),
    },
    myOpenRequests: {
      scheduleChanges: getScheduleRequests(p.id).map((r) => ({ id: r.id, type: r.type, state: r.state })),
      skillUpdates: getSkillSubmissions(p.id).map((x) => ({ skill: x.skill, state: x.state })),
    },
  };
}

export function buildAskContext(persona: PersonaId): Ctx {
  if(persona==='partner')return {scope:PARTNER.offering,country:PARTNER.country,metrics:partnerMetrics(),pursuits:partnerPursuits};
  if (persona === "resource-manager") return resourceManagerExtras(resourceManagerContext());
  if (persona === "project-manager") return engagementPartnerExtras(engagementPartnerContext());
  if (persona === "regional-managing-partner") return regionalContext();
  if (persona === "practitioner") return practitionerExtras(practitionerAskContext());
  if (persona === "engagement-manager") return { portfolio: getPortfolioSummary().map((r) => ({ engagement: r.engagement.name, client: r.engagement.client, country: r.engagement.country, deliveryModel: r.engagement.deliveryModel, teamSize: r.teamSize, avgAllocationPct: r.avgAllocationPct, softBooked: r.softBooked, soldMarginPct: r.engagement.soldMarginPct, floorPct: r.engagement.marginFloorPct, serviceScope: r.engagement.serviceScope ?? null })) };
  return offeringLeadContext();
}

/* ------------------------------------------------------------------- audit */

function logAsk(question: string, outcome: string, fields: string[], language: string): void {
  auditEvents.push({
    id: `aud-ask-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    timestamp: new Date().toISOString(),
    agent: "Ask Atlas",
    action: `Answered a question: "${question.slice(0, 120)}"`,
    dataAccessed: [...fields, languageAuditField(language)],
    outcome: outcome.slice(0, 180),
    humanOverride: false,
  });
  bumpAll();
}

async function withTimeout<T>(work: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error("timeout")), ms);
  });
  try {
    return await Promise.race([work, timeout]);
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}

export async function askAtlas(question: string, persona: PersonaId): Promise<AskOutcome> {
  const language = getLanguage();
  const routed = routeQuestion(question, persona);
  if (routed && language === 'en') {
    logAsk(question, `Deterministic ${routed.intent} answer: ${routed.text}`, [...routed.provenance.sourceEntities], language);
    return { text: routed.text, usedAi: false, routed };
  }
  const context = routed ? { authoritativeAnswer: routed.text } : buildAskContext(persona);
  const fields = Object.keys(context);
  try {
    const text = await withTimeout(
      askAtlasAI({ data: { question, persona: PERSONA_LABEL[persona], context, language } }),
      ASK_TIMEOUT_MS,
    );
    if (!text.trim()) throw new Error("empty response");
    logAsk(question, text.trim(), fields, language);
    return { text: text.trim(), usedAi: true, routed: routed ? { ...routed, text: text.trim() } : undefined };
  } catch (err) {
    logAsk(
      question,
      `Assistant unavailable (${err instanceof Error ? err.message : "error"}) — fallback shown`,
      fields,
      language,
    );
    return { text: String(translateCopy(ASK_NO_DATA)), usedAi: false };
  }
}
