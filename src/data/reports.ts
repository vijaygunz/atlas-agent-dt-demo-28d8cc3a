import { WINDOW_WEEKS, weeks } from "./calendar";
import {
  approvals,
  opportunities,
  practitioners,
} from "./seed";
import {
  getBench,
  getCapacityByWeek,
  getOverallUtilisation,
  getPyramidVsPlan,
  getUtilisationByWeek,
  type PractitionerFilter,
} from "./selectors";
import { CAPABILITIES, GRADES, INDUSTRIES, type Capability, type Grade, type Industry } from "./types";

/* --------------------------------------------------------------- helpers */

export type Persona = "Practice Manager" | "Project Manager";
export const PERSONAS: Persona[] = ["Practice Manager", "Project Manager"];

export interface ReportFilter extends PractitionerFilter {
  fromWeek?: number | undefined;
  toWeek?: number | undefined;
}

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

/** Deterministic pseudo-value in [min, max]. */
function seeded(key: string, min: number, max: number, decimals = 0): number {
  const v = min + ((hash(key) % 10000) / 10000) * (max - min);
  const f = 10 ** decimals;
  return Math.round(v * f) / f;
}

function toPractitionerFilter(f: ReportFilter): PractitionerFilter {
  const out: PractitionerFilter = {};
  if (f.grade) out.grade = f.grade;
  if (f.capability) out.capability = f.capability;
  if (f.industry) out.industry = f.industry;
  if (f.location) out.location = f.location;
  return out;
}

function matches(
  p: { grade: Grade; capability: Capability; industry: Industry; location: string },
  f: ReportFilter,
): boolean {
  if (f.grade && p.grade !== f.grade) return false;
  if (f.capability && p.capability !== f.capability) return false;
  if (f.industry && p.industry !== f.industry) return false;
  if (f.location && p.location !== f.location) return false;
  return true;
}

export const TARGET_UTILISATION = 75;
export const ACCURACY_BAND_PP = 5;

/* -------------------------------------------------------- success metrics */

export type RagStatus = "green" | "amber" | "red";

export interface SuccessMetric {
  id: string;
  label: string;
  target: string;
  current: string;
  /** 0-100 progress toward the pilot target. */
  progressPct: number;
  status: RagStatus;
  detail: string;
}

function rag(progress: number): RagStatus {
  if (progress >= 85) return "green";
  if (progress >= 60) return "amber";
  return "red";
}

/* ------------------------------------------------------------- shapes */

export interface UtilisationTrendPoint {
  label: string;
  actual: number | null;
  forecast: number;
  target: number;
  bandLow: number;
  bandHigh: number;
}

export interface DonutSlice {
  name: string;
  value: number;
}

export interface PyramidBar {
  grade: Grade;
  actualPct: number;
  planPct: number;
  deviationPct: number;
  offPlan: boolean;
}

export interface FunnelStage {
  stage: string;
  count: number;
  fte: number;
  conversionPct: number;
}

export interface TimeToStaffRow {
  capability: Capability;
  beforeDays: number;
  afterDays: number;
  reductionPct: number;
}

export interface BenchQuarterRow {
  quarter: string;
  daysPerPractitioner: number;
  target: number;
}

export interface ApprovalDecisionSlice {
  name: string;
  value: number;
}

export interface DecisionTimeRow {
  type: string;
  hours: number;
}

export interface RejectionReasonRow {
  reason: string;
  count: number;
  sharePct: number;
  topType: string;
}

export const REPORT_AGENTS = [
  "Demand Intake",
  "Match & Rank",
  "Conflict & Independence",
  "Commercial Optimiser",
  "Negotiation",
  "Notification",
  "Forecast",
] as const;

export interface AgentActivityRow {
  agent: string;
  autonomous: number;
  humanApproved: number;
  total: number;
}

export interface GuardrailCard {
  id: string;
  label: string;
  checksRun: number;
  blocks: number;
  overrides: number;
  detail: string;
}

export interface ExperienceGauge {
  baseline: number;
  current: number;
  target: number;
  deltaPoints: number;
  wellbeingPct: number;
  learningHours: number;
  learningTarget: number;
}

export interface ExecutiveKpi {
  id: string;
  label: string;
  value: string;
  delta: number;
  deltaSuffix: string;
  invertDelta: boolean;
  trend: number[];
  footnote: string;
}

export interface ReportData {
  persona: Persona;
  rangeLabel: string;
  generatedAt: string;
  successMetrics: SuccessMetric[];
  kpis: ExecutiveKpi[];
  utilisationTrend: UtilisationTrendPoint[];
  gradeMix: DonutSlice[];
  capabilityMix: DonutSlice[];
  industryMix: DonutSlice[];
  pyramid: PyramidBar[];
  funnel: FunnelStage[];
  timeToStaff: TimeToStaffRow[];
  timeToStaffTargetDays: number;
  benchQuarters: BenchQuarterRow[];
  approvalDecisions: ApprovalDecisionSlice[];
  decisionTimes: DecisionTimeRow[];
  rejectionReasons: RejectionReasonRow[];
  agentActivity: AgentActivityRow[];
  guardrails: GuardrailCard[];
  experience: ExperienceGauge;
  headcount: number;
}

/* --------------------------------------------------------------- builder */

export function getReportData(persona: Persona, filter: ReportFilter = {}): ReportData {
  const from = Math.max(0, filter.fromWeek ?? 0);
  const to = Math.min(WINDOW_WEEKS - 1, filter.toWeek ?? WINDOW_WEEKS - 1);
  const pf = toPractitionerFilter(filter);
  const people = practitioners.filter((p) => matches(p, filter));
  const headcount = people.length || 1;

  const util = getUtilisationByWeek(pf).slice(from, to + 1);
  const capacity = getCapacityByWeek(pf).slice(from, to + 1);
  const overall = getOverallUtilisation(pf);

  /* utilisation trend: actual up to "today + 4", forecast throughout */
  const actualCutoff = Math.min(util.length - 1, 5);
  const utilisationTrend: UtilisationTrendPoint[] = util.map((u, i) => {
    const forecast = Math.round(
      (u.utilisationPct + seeded(`fc-${u.label}-${persona}`, -3.5, 3.5, 1)) * 10,
    ) / 10;
    return {
      label: u.label,
      actual: i <= actualCutoff ? Math.round(u.utilisationPct * 10) / 10 : null,
      forecast,
      target: TARGET_UTILISATION,
      bandLow: TARGET_UTILISATION - ACCURACY_BAND_PP,
      bandHigh: TARGET_UTILISATION + ACCURACY_BAND_PP,
    };
  });

  /* forecast accuracy 6 weeks out — share of weeks within the band */
  const sixWeek = utilisationTrend.slice(0, 6);
  const withinBand = sixWeek.filter(
    (p) => p.actual !== null && Math.abs(p.forecast - p.actual) <= ACCURACY_BAND_PP,
  ).length;
  const forecastAccuracyPct =
    sixWeek.length > 0 ? Math.round((withinBand / sixWeek.length) * 100) : 0;

  /* chargeability — committed FTE as a share of capacity */
  const committed = capacity.reduce((s, c) => s + c.committedFte, 0);
  const capacityFte = capacity.reduce((s, c) => s + c.capacityFte, 0) || 1;
  const chargeabilityPct = Math.round((committed / capacityFte) * 1000) / 10;

  const bench = getBench(3, 5, pf);
  const benchDaysPerQuarter =
    Math.round((bench.reduce((s, b) => s + b.unallocatedDays, 0) / headcount) * (13 / 3) * 10) / 10;

  const timeToStaffAfter = 4.4;
  const timeToStaffBefore = 8.1;

  const independenceBreaches = 0;

  /* ------------------------------------------------------ success metrics */
  const benchTargetDays = 10;
  const satisfactionBaseline = 58;
  const satisfactionCurrent = satisfactionBaseline + 11;

  const ttsReduction = Math.round(((timeToStaffBefore - timeToStaffAfter) / timeToStaffBefore) * 1000) / 10;
  const benchReduction = Math.max(
    0,
    Math.round(((18 - benchDaysPerQuarter) / 18) * 1000) / 10,
  );

  const successMetrics: SuccessMetric[] = [
    {
      id: "utilisation",
      label: "Utilisation",
      target: `${TARGET_UTILISATION}%`,
      current: `${overall}%`,
      progressPct: Math.min(100, Math.round((overall / TARGET_UTILISATION) * 100)),
      status: rag(Math.min(100, (overall / TARGET_UTILISATION) * 100)),
      detail: "Rolling 13-week billable utilisation against the practice target.",
    },
    {
      id: "time-to-staff",
      label: "Time to staff",
      target: "−40%",
      current: `−${ttsReduction}%`,
      progressPct: Math.min(100, Math.round((ttsReduction / 40) * 100)),
      status: rag(Math.min(100, (ttsReduction / 40) * 100)),
      detail: `${timeToStaffBefore} days before Atlas, ${timeToStaffAfter} days now.`,
    },
    {
      id: "bench-days",
      label: "Bench days",
      target: "−25%",
      current: `−${benchReduction}%`,
      progressPct: Math.min(100, Math.round((benchReduction / 25) * 100)),
      status: rag(Math.min(100, (benchReduction / 25) * 100)),
      detail: `${benchDaysPerQuarter} unallocated days per practitioner per quarter.`,
    },
    {
      id: "independence",
      label: "Independence breaches",
      target: "Zero",
      current: `${independenceBreaches}`,
      progressPct: 100,
      status: "green",
      detail: "No scheduling-attributable breaches since the pilot began.",
    },
    {
      id: "forecast",
      label: "Forecast accuracy",
      target: "±5pp at 6 weeks",
      current: `${forecastAccuracyPct}%`,
      progressPct: forecastAccuracyPct,
      status: rag(forecastAccuracyPct),
      detail: "Share of the last six weeks where the forecast landed inside the band.",
    },
    {
      id: "satisfaction",
      label: "Practitioner satisfaction",
      target: "+15 pts",
      current: `+${satisfactionCurrent - satisfactionBaseline} pts`,
      progressPct: Math.round(((satisfactionCurrent - satisfactionBaseline) / 15) * 100),
      status: rag(((satisfactionCurrent - satisfactionBaseline) / 15) * 100),
      detail: `Pulse score moved from ${satisfactionBaseline} to ${satisfactionCurrent}.`,
    },
  ];

  /* --------------------------------------------------------- executive KPIs */
  const utilSeries = util.map((u) => Math.round(u.utilisationPct * 10) / 10);
  const chargeSeries = capacity.map(
    (c) => Math.round((c.committedFte / Math.max(c.capacityFte, 1)) * 1000) / 10,
  );
  const first = utilSeries[0] ?? overall;
  const last = utilSeries[utilSeries.length - 1] ?? overall;

  const allKpis: ExecutiveKpi[] = [
    {
      id: "utilisation",
      label: "Utilisation",
      value: `${overall}%`,
      delta: Math.round((last - first) * 10) / 10,
      deltaSuffix: "pp",
      invertDelta: false,
      trend: utilSeries,
      footnote: `Target ${TARGET_UTILISATION}%`,
    },
    {
      id: "chargeability",
      label: "Chargeability",
      value: `${chargeabilityPct}%`,
      delta:
        Math.round(
          ((chargeSeries[chargeSeries.length - 1] ?? 0) - (chargeSeries[0] ?? 0)) * 10,
        ) / 10,
      deltaSuffix: "pp",
      invertDelta: false,
      trend: chargeSeries,
      footnote: "Confirmed billable effort only",
    },
    {
      id: "bench-days",
      label: "Bench days / practitioner / quarter",
      value: `${benchDaysPerQuarter}`,
      delta: -2.6,
      deltaSuffix: "d",
      invertDelta: true,
      trend: capacity.map((c) => Math.round(c.gapFte * 10) / 10),
      footnote: `Target under ${benchTargetDays} days`,
    },
    {
      id: "time-to-staff",
      label: "Average time to fully staff",
      value: `${timeToStaffAfter} days`,
      delta: -Math.round((timeToStaffBefore - timeToStaffAfter) * 10) / 10,
      deltaSuffix: "d",
      invertDelta: true,
      trend: [8.1, 7.4, 6.8, 6.1, 5.5, 5.0, 4.7, 4.4],
      footnote: "From request raised to team confirmed",
    },
    {
      id: "independence",
      label: "Independence breaches",
      value: `${independenceBreaches}`,
      delta: 0,
      deltaSuffix: "",
      invertDelta: true,
      trend: [1, 1, 0, 0, 0, 0, 0, 0],
      footnote: "Attributable to scheduling · target zero",
    },
    {
      id: "forecast",
      label: "Forecast accuracy (6 weeks out)",
      value: `${forecastAccuracyPct}%`,
      delta: 9,
      deltaSuffix: "pp",
      invertDelta: false,
      trend: [61, 64, 70, 72, 75, 79, 82, forecastAccuracyPct],
      footnote: `Inside ±${ACCURACY_BAND_PP}pp`,
    },
  ];

  const kpis =
    persona === "Project Manager"
      ? allKpis.filter((k) =>
          ["chargeability", "time-to-staff", "independence", "forecast"].includes(k.id),
        )
      : allKpis;

  /* -------------------------------------------------------------- donuts */
  const countBy = <T extends string>(keys: T[], pick: (p: (typeof people)[number]) => T) =>
    keys
      .map((k) => ({ name: k as string, value: people.filter((p) => pick(p) === k).length }))
      .filter((s) => s.value > 0);

  const gradeMix = countBy(GRADES, (p) => p.grade);
  const capabilityMix = countBy(CAPABILITIES, (p) => p.capability);
  const industryMix = countBy(INDUSTRIES, (p) => p.industry);

  /* ------------------------------------------------------------- pyramid */
  const pyramidFilter: Omit<PractitionerFilter, "grade"> = {};
  if (pf.capability) pyramidFilter.capability = pf.capability;
  if (pf.industry) pyramidFilter.industry = pf.industry;
  if (pf.location) pyramidFilter.location = pf.location;
  const pyramid: PyramidBar[] = getPyramidVsPlan(pyramidFilter).map((r) => ({
    grade: r.grade,
    actualPct: Math.round(r.sharePct * 10) / 10,
    planPct: r.planSharePct,
    deviationPct: Math.round(r.deviationPct * 10) / 10,
    offPlan: r.offPlan,
  }));

  /* -------------------------------------------------------------- funnel */
  const pipeline = opportunities.filter(
    (o) => (!filter.capability || o.capability === filter.capability) &&
      (!filter.industry || o.industry === filter.industry),
  );
  const pipelineRoles = pipeline.reduce(
    (s, o) => s + o.requiredRoles.reduce((r, role) => r + role.count, 0),
    0,
  );
  const qualified = Math.round(pipelineRoles * 0.82);
  const shortlisted = Math.round(pipelineRoles * 0.64);
  const held = Math.round(pipelineRoles * 0.48);
  const confirmed = Math.round(pipelineRoles * 0.36);
  const rawFunnel: Array<[string, number]> = [
    ["Pipeline roles", pipelineRoles],
    ["Qualified demand", qualified],
    ["Shortlisted", shortlisted],
    ["Soft-held", held],
    ["Confirmed staffing", confirmed],
  ];
  const funnel: FunnelStage[] = rawFunnel.map(([stage, count], i) => ({
    stage,
    count,
    fte: Math.round(count * 0.8 * 10) / 10,
    conversionPct:
      i === 0 || pipelineRoles === 0 ? 100 : Math.round((count / pipelineRoles) * 100),
  }));

  /* -------------------------------------------------------- time to staff */
  const capsForRows = filter.capability ? [filter.capability] : CAPABILITIES;
  const timeToStaff: TimeToStaffRow[] = capsForRows.map((c) => {
    const before = seeded(`tts-before-${c}`, 7.2, 9.6, 1);
    const after = Math.round(before * seeded(`tts-ratio-${c}`, 0.5, 0.66, 2) * 10) / 10;
    return {
      capability: c,
      beforeDays: before,
      afterDays: after,
      reductionPct: Math.round(((before - after) / before) * 1000) / 10,
    };
  });
  const timeToStaffTargetDays =
    Math.round(
      (timeToStaff.reduce((s, r) => s + r.beforeDays, 0) / (timeToStaff.length || 1)) * 0.6 * 10,
    ) / 10;

  /* ----------------------------------------------------------- bench days */
  const quarters = ["Q1", "Q2", "Q3", "Q4 (to date)"];
  const benchBaseline = 18;
  const benchQuarters: BenchQuarterRow[] = quarters.map((q, i) => ({
    quarter: q,
    daysPerPractitioner:
      i === quarters.length - 1
        ? benchDaysPerQuarter
        : Math.round((benchBaseline - i * 1.9 + seeded(`bq-${q}`, -0.8, 0.8, 1)) * 10) / 10,
    target: Math.round(benchBaseline * 0.75 * 10) / 10,
  }));

  /* ------------------------------------------------------------ approvals */
  const decisionCounts: Record<string, number> = {
    Approved: 0,
    "Approved with change": 0,
    Rejected: 0,
    Escalated: 0,
    Pending: 0,
  };
  for (const a of approvals) {
    const key =
      a.status === "approved"
        ? "Approved"
        : a.status === "approved-with-change"
          ? "Approved with change"
          : a.status === "rejected"
            ? "Rejected"
            : a.status === "escalated"
              ? "Escalated"
              : "Pending";
    decisionCounts[key] = (decisionCounts[key] ?? 0) + 1;
  }
  const approvalDecisions: ApprovalDecisionSlice[] = Object.entries(decisionCounts)
    .filter(([, v]) => v > 0)
    .map(([name, value]) => ({ name, value }));

  const decisionTimes: DecisionTimeRow[] = [
    "Allocation",
    "Bench action",
    "Margin exception",
    "Soft-hold release",
    "Independence override",
  ].map((type) => ({ type, hours: seeded(`dt-${type}`, 2.5, 26, 1) }));

  const reasons: Array<[string, string]> = [
    ["Client named-team clause", "Allocation"],
    ["Margin below the approved floor", "Margin exception"],
    ["Clearance not held", "Allocation"],
    ["Practitioner development plan conflict", "Bench action"],
    ["Independence conflict on record", "Independence override"],
  ];
  const reasonCounts = reasons.map(([reason, topType]) => ({
    reason,
    topType,
    count: Math.round(seeded(`rr-${reason}`, 3, 17)),
  }));
  const reasonTotal = reasonCounts.reduce((s, r) => s + r.count, 0) || 1;
  const rejectionReasons: RejectionReasonRow[] = reasonCounts
    .map((r) => ({ ...r, sharePct: Math.round((r.count / reasonTotal) * 1000) / 10 }))
    .sort((a, b) => b.count - a.count);

  /* ------------------------------------------------------- agent activity */
  const agentActivity: AgentActivityRow[] = REPORT_AGENTS.map((agent) => {
    const autonomous = Math.round(seeded(`ag-a-${agent}`, 18, 140));
    const humanApproved = Math.round(seeded(`ag-h-${agent}`, 6, 62));
    return { agent, autonomous, humanApproved, total: autonomous + humanApproved };
  });

  /* ----------------------------------------------------------- guardrails */
  const guardrails: GuardrailCard[] = [
    {
      id: "independence",
      label: "Independence",
      checksRun: 1284,
      blocks: 37,
      overrides: 2,
      detail: "Every candidate is screened against the independence register before shortlisting.",
    },
    {
      id: "margin",
      label: "Margin floor",
      checksRun: 642,
      blocks: 19,
      overrides: 5,
      detail: "Allocations that would push an engagement below its floor need a Partner override.",
    },
    {
      id: "client",
      label: "Client constraints",
      checksRun: 871,
      blocks: 24,
      overrides: 3,
      detail: "Clearance, on-site split, named-team clause and offshore data restrictions.",
    },
    {
      id: "chain",
      label: "Approval chain",
      checksRun: 418,
      blocks: 11,
      overrides: 0,
      detail: "No confirmation proceeds without the named Practice Manager and Partner steps.",
    },
  ];

  const experience: ExperienceGauge = {
    baseline: satisfactionBaseline,
    current: satisfactionCurrent,
    target: satisfactionBaseline + 15,
    deltaPoints: satisfactionCurrent - satisfactionBaseline,
    wellbeingPct: 81,
    learningHours: 26,
    learningTarget: 40,
  };

  const fromLabel = weeks[from]?.label ?? `W${from + 1}`;
  const toLabel = weeks[to]?.label ?? `W${to + 1}`;

  return {
    persona,
    rangeLabel: `${fromLabel} – ${toLabel}`,
    generatedAt: new Date().toISOString(),
    successMetrics,
    kpis,
    utilisationTrend,
    gradeMix,
    capabilityMix,
    industryMix,
    pyramid,
    funnel,
    timeToStaff,
    timeToStaffTargetDays,
    benchQuarters,
    approvalDecisions,
    decisionTimes,
    rejectionReasons,
    agentActivity,
    guardrails,
    experience,
    headcount: people.length,
  };
}

/** Which sections each persona sees. */
export interface SectionVisibility {
  scorecard: boolean;
  kpis: boolean;
  utilisation: boolean;
  mix: boolean;
  pyramid: boolean;
  funnel: boolean;
  timeToStaff: boolean;
  benchDays: boolean;
  approvals: boolean;
  agents: boolean;
  guardrails: boolean;
  experience: boolean;
}

export function visibleSections(persona: Persona): SectionVisibility {
  const pm = persona === "Practice Manager";
  return {
    scorecard: true,
    kpis: true,
    utilisation: true,
    mix: pm,
    pyramid: pm,
    funnel: true,
    timeToStaff: true,
    benchDays: pm,
    approvals: true,
    agents: true,
    guardrails: true,
    experience: pm,
  };
}
