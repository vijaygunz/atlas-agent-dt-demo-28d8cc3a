import { getRegionProfile, countryInRegion } from '@/config/regions';
import { WINDOW_WEEKS, weeks, weekRange } from "./calendar";
import { AP, snapshotHeadcount } from "./history";
import {
  bucketSeries,
  comparisonLabel as comparisonLabelFor,
  comparisonSnapshots,
  currentDataYear,
  periodLabel as periodLabelFor,
  periodSnapshots,
  summarise,
  type PeriodSelection,
  type QuarterSelection,
} from "./period";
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
import { CAPABILITIES, GRADES, INDUSTRIES, isRmpCountry, type Capability, type Grade, type Industry } from "./types";

/* --------------------------------------------------------------- helpers */

export type Persona = "Practice Manager" | "Project Manager" | "Regional Managing Partner";
export const PERSONAS: Persona[] = ["Regional Managing Partner", "Practice Manager", "Project Manager"];

export interface ReportFilter extends PractitionerFilter {
  fromWeek?: number | undefined;
  toWeek?: number | undefined;
  /** Reporting year, defaults to the latest year in the historical data. */
  year?: number | undefined;
  /** Calendar quarter, or "full" for the whole year. */
  quarter?: QuarterSelection | undefined;
  /** Overlay the same period one year earlier. */
  compare?: boolean | undefined;
  /** "period" reads the historical snapshots; "custom" uses the rolling 13-week window. */
  mode?: "period" | "custom" | undefined;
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
  if (f.country) out.country = f.country;
  if (f.countries) out.countries = f.countries;
  return out;
}

function matches(
  p: { grade: Grade; capability: Capability; industry: Industry; location: string; country: string },
  f: ReportFilter,
): boolean {
  if (!countryInRegion(p.country)) return false;
  if (f.grade && p.grade !== f.grade) return false;
  if (f.capability && p.capability !== f.capability) return false;
  if (f.industry && p.industry !== f.industry) return false;
  if (f.location && p.location !== f.location) return false;
  if (f.country && p.country !== f.country) return false;
  if (f.countries && !f.countries.includes(p.country)) return false;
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
  compare: number | null;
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
  compare: number | null;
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
  /** What the delta is measured against, e.g. "vs Q3 2025". */
  deltaBasis?: string;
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
  periodLabel: string;
  comparisonLabel: string;
  compare: boolean;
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
  const scopedFilter: ReportFilter =
    persona === "Regional Managing Partner"
      ? filter.country
        ? filter
        : { ...filter, countries: practitioners.map((person) => person.country).filter(isRmpCountry) }
      : { ...filter, country: "Singapore" };
  const from = Math.max(0, scopedFilter.fromWeek ?? 0);
  const to = Math.min(getRegionProfile().forecastWeeks - 1, scopedFilter.toWeek ?? getRegionProfile().forecastWeeks - 1);
  const pf = toPractitionerFilter(scopedFilter);
  const people = practitioners.filter((p) => matches(p, scopedFilter));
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
      compare: null,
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
  if (pf.country) pyramidFilter.country = pf.country;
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
    (o) => (!scopedFilter.capability || o.capability === scopedFilter.capability) &&
      (!scopedFilter.industry || o.industry === scopedFilter.industry) &&
      (!scopedFilter.country || o.country === scopedFilter.country),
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
    ["Soft-booked", held],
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
  const capsForRows = scopedFilter.capability ? [scopedFilter.capability] : CAPABILITIES;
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
    compare: null,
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
    "Soft-booked release",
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
      detail: "Allocations that would push an engagement below its floor need a Client Partner override.",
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
      detail: "No confirmation proceeds without the named Offering Lead and Client Partner steps.",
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

  const selection: PeriodSelection = {
    year: filter.year ?? currentDataYear(),
    quarter: filter.quarter ?? "full",
  };

  const base: ReportData = {
    persona,
    rangeLabel: weekRange(from,to),
    periodLabel: periodLabelFor(selection),
    comparisonLabel: comparisonLabelFor(selection),
    compare: filter.compare ?? false,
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

  const snapshotCountry =
    persona === "Regional Managing Partner" ? (filter.country ?? AP) : "Singapore";

  return filter.mode === "custom"
    ? base
    : applyPeriod(base, selection, filter.compare ?? false, snapshotCountry);
}

/* ------------------------------------------- historical period overlay */

function applyPeriod(
  base: ReportData,
  selection: PeriodSelection,
  compare: boolean,
  country: string = "Singapore",
): ReportData {
  const snaps = periodSnapshots(selection, country);
  if (snaps.length === 0) return base;
  const prev = comparisonSnapshots(selection, country);
  const now = summarise(snaps);
  const before = summarise(prev);
  const byMonth = selection.quarter === "full";
  const cmpLabel = comparisonLabelFor(selection);

  const utilBuckets = bucketSeries(snaps, prev, "utilisationPct", byMonth);
  const chargeBuckets = bucketSeries(snaps, prev, "chargeabilityPct", byMonth);

  const utilisationTrend: UtilisationTrendPoint[] = utilBuckets.map((b, i) => ({
    label: b.label,
    actual: b.forecast ? null : b.value,
    forecast: Math.round((b.value + (i % 3 === 0 ? 1.4 : -1.1)) * 10) / 10,
    compare: compare ? b.compare : null,
    target: TARGET_UTILISATION,
    bandLow: TARGET_UTILISATION - ACCURACY_BAND_PP,
    bandHigh: TARGET_UTILISATION + ACCURACY_BAND_PP,
  }));

  const delta = (a: number, b: number) => Math.round((a - b) * 10) / 10;
  /** Unallocated days per practitioner per quarter (120 practitioners, 13 weeks). */
  const perPractitionerQuarter = (sum: { benchDaysTotal: number; weeks: number }) =>
    sum.weeks === 0
      ? 0
      : Math.round((sum.benchDaysTotal / sum.weeks / snapshotHeadcount(country)) * 13 * 10) / 10;
  const basis = compare ? `vs ${cmpLabel}` : "vs the period before";

  const kpiOverrides: Record<string, Partial<ExecutiveKpi>> = {
    utilisation: {
      value: `${now.utilisationPct}%`,
      delta: delta(now.utilisationPct, before.utilisationPct),
      trend: utilBuckets.map((b) => b.value),
      deltaBasis: basis,
      footnote: `Target ${TARGET_UTILISATION}% · ${periodLabelFor(selection)}`,
    },
    chargeability: {
      value: `${now.chargeabilityPct}%`,
      delta: delta(now.chargeabilityPct, before.chargeabilityPct),
      trend: chargeBuckets.map((b) => b.value),
      deltaBasis: basis,
    },
    "bench-days": {
      value: `${perPractitionerQuarter(now)}`,
      delta: delta(perPractitionerQuarter(now), perPractitionerQuarter(before)),
      deltaSuffix: "d",
      trend: bucketSeries(snaps, prev, "benchDaysTotal", byMonth).map((b) => b.value),
      deltaBasis: basis,
    },
    "time-to-staff": {
      value: `${now.avgTimeToStaffDays} days`,
      delta: delta(now.avgTimeToStaffDays, before.avgTimeToStaffDays),
      trend: bucketSeries(snaps, prev, "avgTimeToStaffDays", byMonth).map((b) => b.value),
      deltaBasis: basis,
    },
    independence: { value: `${now.independenceBreaches}`, delta: 0, deltaBasis: basis },
    forecast: { deltaBasis: basis },
  };

  const kpis = base.kpis.map((k) => ({ ...k, ...(kpiOverrides[k.id] ?? {}) }));

  /* success metrics recomputed from the period */
  const ttsBaseline = 18.5;
  const ttsReduction = Math.max(
    0,
    Math.round(((ttsBaseline - now.avgTimeToStaffDays) / ttsBaseline) * 1000) / 10,
  );
  const benchBaselineWeekly = 430;
  const benchWeekly = now.benchDaysTotal / Math.max(now.weeks, 1);
  const benchReduction = Math.max(
    0,
    Math.round(((benchBaselineWeekly - benchWeekly) / benchBaselineWeekly) * 1000) / 10,
  );

  const successMetrics = base.successMetrics.map((m) => {
    if (m.id === "utilisation") {
      const progress = Math.min(100, (now.utilisationPct / TARGET_UTILISATION) * 100);
      return {
        ...m,
        current: `${now.utilisationPct}%`,
        progressPct: Math.round(progress),
        status: rag(progress),
        detail: `${periodLabelFor(selection)} average against the practice target.`,
      };
    }
    if (m.id === "time-to-staff") {
      const progress = Math.min(100, (ttsReduction / 40) * 100);
      return {
        ...m,
        current: `−${ttsReduction}%`,
        progressPct: Math.round(progress),
        status: rag(progress),
        detail: `${ttsBaseline} days at the pilot baseline, ${now.avgTimeToStaffDays} days in ${periodLabelFor(selection)}.`,
      };
    }
    if (m.id === "bench-days") {
      const progress = Math.min(100, (benchReduction / 25) * 100);
      return {
        ...m,
        current: `−${benchReduction}%`,
        progressPct: Math.round(progress),
        status: rag(progress),
        detail: `${perPractitionerQuarter(now)} unallocated days per practitioner per quarter.`,
      };
    }
    if (m.id === "independence") {
      const breaches = now.independenceBreaches;
      return {
        ...m,
        current: `${breaches}`,
        progressPct: breaches === 0 ? 100 : 0,
        status: breaches === 0 ? ("green" as const) : ("red" as const),
        detail:
          breaches === 0
            ? "No scheduling-attributable breaches in this period."
            : `${breaches} flagged week${breaches === 1 ? "" : "s"} in ${periodLabelFor(selection)}, pending remediation sign-off.`,
      };
    }
    return m;
  });

  /* bench days by quarter for the selected year */
  const benchQuarters: BenchQuarterRow[] = ([1, 2, 3, 4] as const).map((q) => {
    const qs = periodSnapshots({ year: selection.year, quarter: q }, country);
    const ps = periodSnapshots({ year: selection.year - 1, quarter: q }, country);
    const perPractitioner = (list: typeof qs) =>
      list.length === 0
        ? 0
        : Math.round((list.reduce((s, x) => s + x.benchDaysTotal, 0) / snapshotHeadcount(country)) * 10) / 10;
    return {
      quarter: `Q${q} ${selection.year}`,
      daysPerPractitioner: perPractitioner(qs),
      compare: compare && ps.length > 0 ? perPractitioner(ps) : null,
      target: 12,
    };
  }).filter((r) => r.daysPerPractitioner > 0);

  const approvalDecisions: ApprovalDecisionSlice[] = [
    { name: "Approved", value: now.approvals.approved },
    { name: "Approved with change", value: now.approvals.approvedWithChange },
    { name: "Rejected", value: now.approvals.rejected },
    { name: "Escalated", value: now.approvals.escalated },
  ].filter((d) => d.value > 0);

  /* time to staff rows rescaled so the period average matches the history */
  const n = Math.max(base.timeToStaff.length, 1);
  const meanAfter = base.timeToStaff.reduce((s, r) => s + r.afterDays, 0) / n;
  const meanBefore = base.timeToStaff.reduce((s, r) => s + r.beforeDays, 0) / n;
  const afterScale = meanAfter > 0 ? now.avgTimeToStaffDays / meanAfter : 1;
  const beforeScale = meanBefore > 0 ? ttsBaseline / meanBefore : 1;
  const timeToStaff = base.timeToStaff.map((r) => {
    const afterDays = Math.round(r.afterDays * afterScale * 10) / 10;
    const beforeDays = Math.round(r.beforeDays * beforeScale * 10) / 10;
    return {
      ...r,
      beforeDays,
      afterDays,
      reductionPct: Math.round(((beforeDays - afterDays) / beforeDays) * 1000) / 10,
    };
  });

  return {
    ...base,
    rangeLabel: periodLabelFor(selection),
    successMetrics,
    kpis,
    utilisationTrend,
    benchQuarters,
    approvalDecisions,
    timeToStaff,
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
  const pm = persona !== "Project Manager";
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
