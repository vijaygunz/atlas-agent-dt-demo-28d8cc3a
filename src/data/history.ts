import { startOfWeek, WINDOW_WEEKS, weekMetadata } from "./calendar";
import { createRng } from "./random";
import { isRmpCountry } from "./types";

/**
 * Historical weekly snapshots: 24 months of history plus the rolling 13-week
 * forward window, so the Reports page can roll data up by year and quarter.
 *
 * Quarters here are calendar quarters (Q1 Jan-Mar … Q4 Oct-Dec). If Deloitte
 * Singapore reports on a June-May fiscal year (FY26 = Jun 2025 - May 2026),
 * swap `quarterOf`/`fiscalYearOf` below for the fiscal variants that are
 * already written alongside them — nothing else in this module needs changing.
 */

export type Quarter = 1 | 2 | 3 | 4;

export interface ApprovalCounts {
  approved: number;
  approvedWithChange: number;
  rejected: number;
  escalated: number;
}

export interface WeeklySnapshot {
  /** ISO date (Monday) of the snapshot week. */
  weekStart: string;
  weekCommencing: string;
  isoWeek: number;
  fyWeek: number;
  /** Market this week of history belongs to. */
  country: string;
  year: number;
  quarter: Quarter;
  /** 1-12 */
  month: number;
  monthLabel: string;
  isoWeekLabel: string;
  /** True for weeks in the rolling forward window (forecast, not actual). */
  forecast: boolean;
  utilisationPct: number;
  benchDaysTotal: number;
  chargeabilityPct: number;
  avgTimeToStaffDays: number;
  pyramidDeviationPct: number;
  avgProjectedMarginPct: number;
  approvals: ApprovalCounts;
  approvalsCount: number;
  /** Pilot target is zero — kept at zero throughout. */
  independenceBreaches: number;
}

const MONTH_LABELS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

/** Calendar quarter. */
export function quarterOf(month1to12: number): Quarter {
  return (Math.floor((month1to12 - 1) / 3) + 1) as Quarter;
}

/** Fiscal (June-May) alternatives — unused by default, kept for easy swapping. */
export function fiscalYearOf(date: Date): number {
  return date.getUTCMonth() + 1 >= 6 ? date.getUTCFullYear() + 1 : date.getUTCFullYear();
}
export function fiscalQuarterOf(month1to12: number): Quarter {
  return (Math.floor(((month1to12 - 6 + 12) % 12) / 3) + 1) as Quarter;
}

const HISTORY_WEEKS = 104; // 24 months back
const TOTAL_WEEKS = HISTORY_WEEKS + WINDOW_WEEKS;

/** Baselines at the start of year 1 and the targets the pilot is trending toward. */
const START = {
  utilisation: 64,
  benchDays: 430,
  chargeability: 68,
  timeToStaff: 18.5,
  pyramidDeviation: 9.5,
  margin: 31,
};
const END = {
  utilisation: 75,
  benchDays: 250,
  chargeability: 81,
  timeToStaff: 11.1, // ~40% below the year-1 baseline
  pyramidDeviation: 2.6,
  margin: 38.5,
};

type Curve = typeof START;

interface CountryHistoryProfile {
  country: string;
  /** Practitioner headcount, used to weight aggregate rollups and scale volumes. */
  headcount: number;
  seed: number;
  start: Curve;
  end: Curve;
  /** Weeks (counting back from the latest actual week) that carry an independence breach. */
  breachWeeks?: number;
}

/**
 * Each market trends toward the state its current seeded data shows: India runs
 * hot with a thin bench, Australia carries a senior-skewed pyramid and a margin
 * under the floor, the Philippines sits under target with bench to spare, and
 * Vietnam stays junior-heavy. Singapore keeps the original pilot curve exactly.
 */
const COUNTRY_HISTORY: CountryHistoryProfile[] = [
  { country: "Singapore", headcount: 120, seed: 20260921, start: START, end: END },
  {
    country: "Malaysia",
    headcount: 24,
    seed: 20260922,
    start: { utilisation: 61, benchDays: 92, chargeability: 65, timeToStaff: 19.4, pyramidDeviation: 8.2, margin: 29.5 },
    end: { utilisation: 74, benchDays: 54, chargeability: 79, timeToStaff: 12.2, pyramidDeviation: 3.4, margin: 36.8 },
  },
  {
    country: "Indonesia",
    headcount: 23,
    seed: 20260923,
    start: { utilisation: 59, benchDays: 104, chargeability: 62, timeToStaff: 21.0, pyramidDeviation: 10.5, margin: 27.8 },
    end: { utilisation: 71, benchDays: 66, chargeability: 76, timeToStaff: 13.6, pyramidDeviation: 6.1, margin: 34.2 },
  },
  {
    country: "Thailand",
    headcount: 22,
    seed: 20260924,
    start: { utilisation: 60, benchDays: 88, chargeability: 64, timeToStaff: 19.8, pyramidDeviation: 7.9, margin: 29.0 },
    end: { utilisation: 73, benchDays: 52, chargeability: 78, timeToStaff: 12.8, pyramidDeviation: 3.8, margin: 36.0 },
  },
  {
    country: "Philippines",
    headcount: 25,
    seed: 20260925,
    start: { utilisation: 57, benchDays: 118, chargeability: 60, timeToStaff: 22.4, pyramidDeviation: 9.8, margin: 27.0 },
    end: { utilisation: 64, benchDays: 96, chargeability: 68, timeToStaff: 16.4, pyramidDeviation: 6.8, margin: 32.4 },
  },
  {
    country: "Vietnam",
    headcount: 24,
    seed: 20260926,
    start: { utilisation: 62, benchDays: 96, chargeability: 64, timeToStaff: 20.2, pyramidDeviation: 12.0, margin: 28.6 },
    end: { utilisation: 72, benchDays: 60, chargeability: 77, timeToStaff: 13.2, pyramidDeviation: 9.4, margin: 35.1 },
  },
  {
    country: "Australia",
    headcount: 26,
    seed: 20260927,
    start: { utilisation: 63, benchDays: 86, chargeability: 66, timeToStaff: 17.6, pyramidDeviation: 10.8, margin: 32.0 },
    end: { utilisation: 70, benchDays: 64, chargeability: 74, timeToStaff: 12.6, pyramidDeviation: 11.6, margin: 33.4 },
    breachWeeks: 9,
  },
  {
    country: "India",
    headcount: 30,
    seed: 20260928,
    start: { utilisation: 68, benchDays: 96, chargeability: 70, timeToStaff: 16.2, pyramidDeviation: 7.4, margin: 30.4 },
    end: { utilisation: 88, benchDays: 28, chargeability: 90, timeToStaff: 9.4, pyramidDeviation: 4.2, margin: 37.6 },
  },
];

/** Slow at first, faster through year 2 — an S-shaped improvement curve. */
function progress(t: number): number {
  const eased = 1 / (1 + Math.exp(-9 * (t - 0.45)));
  const floor = 1 / (1 + Math.exp(9 * 0.45));
  const ceil = 1 / (1 + Math.exp(-9 * 0.55));
  return (eased - floor) / (ceil - floor);
}

function round(value: number, dp = 1): number {
  const f = 10 ** dp;
  return Math.round(value * f) / f;
}

function buildSnapshots(
  profile: CountryHistoryProfile = COUNTRY_HISTORY[0]!,
  from: Date = new Date(),
): WeeklySnapshot[] {
  const { country, seed, start: from0, end: to0 } = profile;
  const scale = profile.headcount / 120;
  const benchFloor = Math.max(20, Math.round(120 * scale));
  const rng = createRng(seed);
  const base = startOfWeek(from);
  const first = new Date(base);
  first.setUTCDate(first.getUTCDate() - HISTORY_WEEKS * 7);

  const out: WeeklySnapshot[] = [];
  for (let i = 0; i < TOTAL_WEEKS; i += 1) {
    const d = new Date(first);
    d.setUTCDate(d.getUTCDate() + i * 7);
    const t = i / (TOTAL_WEEKS - 1);
    const p = progress(t);
    const month = d.getUTCMonth() + 1;

    // Seasonal dip around the mid-year and year-end leave periods.
    const seasonal = Math.sin((i / 52) * Math.PI * 2) * 1.6;
    const noise = (n: number) => (rng.next() - 0.5) * n;

    const utilisationPct = round(
      from0.utilisation + (to0.utilisation - from0.utilisation) * p + seasonal + noise(3.4),
    );
    const benchDaysTotal = Math.max(
      benchFloor,
      Math.round(from0.benchDays + (to0.benchDays - from0.benchDays) * p - seasonal * 6 * Math.max(scale, 0.3) + noise(46 * Math.max(scale, 0.3))),
    );
    const chargeabilityPct = round(
      from0.chargeability + (to0.chargeability - from0.chargeability) * p + seasonal * 0.8 + noise(2.8),
    );
    const avgTimeToStaffDays = round(
      Math.max(6, from0.timeToStaff + (to0.timeToStaff - from0.timeToStaff) * p + noise(1.9)),
    );
    const pyramidDeviationPct = round(
      Math.max(
        0.4,
        from0.pyramidDeviation + (to0.pyramidDeviation - from0.pyramidDeviation) * p + noise(1.5),
      ),
    );
    const avgProjectedMarginPct = round(
      from0.margin + (to0.margin - from0.margin) * p + noise(2.2),
    );

    const rawTotal = 6 + Math.round(p * 9) + rng.int(0, 5);
    const total = country === "Singapore" ? rawTotal : Math.max(1, Math.round(rawTotal * scale));
    const rejected = Math.max(0, Math.round(total * (0.22 - 0.12 * p)) + rng.int(-1, 1));
    const escalated = Math.max(0, Math.round(total * (0.14 - 0.08 * p)));
    const approvedWithChange = Math.max(0, Math.round(total * 0.18) + rng.int(-1, 1));
    const approved = Math.max(0, total - rejected - escalated - approvedWithChange);

    const weeksFromLatestActual = HISTORY_WEEKS - 1 - i;
    const independenceBreaches =
      profile.breachWeeks && weeksFromLatestActual >= 0 && weeksFromLatestActual < profile.breachWeeks
        ? 1
        : 0;

    out.push({
      weekStart: d.toISOString().slice(0, 10),
      ...weekMetadata(d),
      country,
      year: d.getUTCFullYear(),
      quarter: quarterOf(month),
      month,
      monthLabel: MONTH_LABELS[month - 1]!,
      isoWeekLabel: `${MONTH_LABELS[month - 1]} ${d.getUTCDate()}`,
      forecast: i >= HISTORY_WEEKS,
      utilisationPct,
      benchDaysTotal,
      chargeabilityPct,
      avgTimeToStaffDays,
      pyramidDeviationPct,
      avgProjectedMarginPct,
      approvals: { approved, approvedWithChange, rejected, escalated },
      approvalsCount: approved + approvedWithChange + rejected + escalated,
      independenceBreaches,
    });
  }
  return out;
}

/**
 * Singapore's history stays the live, remote-synced array every existing caller
 * reads. The other markets are seeded locally alongside it.
 */
export const weeklySnapshots: WeeklySnapshot[] = buildSnapshots();

export const regionalSnapshotSeed: WeeklySnapshot[] = COUNTRY_HISTORY.slice(1).flatMap((profile) =>
  buildSnapshots(profile),
);

export const SNAPSHOT_COUNTRIES: string[] = COUNTRY_HISTORY.filter((c) => isRmpCountry(c.country)).map((c) => c.country);

const HEADCOUNT_BY_COUNTRY: Record<string, number> = Object.fromEntries(
  COUNTRY_HISTORY.map((c) => [c.country, c.headcount]),
);

/** Headcount used to weight rollups; "AP" is the sum of every market. */
export function snapshotHeadcount(country: string = "Singapore"): number {
  if (country === AP) return COUNTRY_HISTORY.filter((c) => isRmpCountry(c.country)).reduce((total, c) => total + c.headcount, 0);
  return HEADCOUNT_BY_COUNTRY[country] ?? 120;
}

/** Every market's history: Singapore's live array plus the regional seed. */
export function allSnapshots(): WeeklySnapshot[] {
  return [...weeklySnapshots.map((s) => ({ ...s, country: s.country ?? "Singapore" })), ...regionalSnapshotSeed]
    .filter((snapshot) => isRmpCountry(snapshot.country));
}

/**
 * Aggregate one week across every market: rates weighted by headcount, counts summed.
 * The result is shaped like a snapshot so every existing chart reads it unchanged.
 */
function aggregateWeek(group: WeeklySnapshot[]): WeeklySnapshot {
  const first = group[0]!;
  const weight = (s: WeeklySnapshot) => HEADCOUNT_BY_COUNTRY[s.country] ?? 20;
  const totalWeight = group.reduce((sum, s) => sum + weight(s), 0) || 1;
  const wavg = (pick: (s: WeeklySnapshot) => number) =>
    round(group.reduce((sum, s) => sum + pick(s) * weight(s), 0) / totalWeight);
  const sum = (pick: (s: WeeklySnapshot) => number) =>
    Math.round(group.reduce((total, s) => total + pick(s), 0));

  const approvals = group.reduce(
    (acc, s) => ({
      approved: acc.approved + s.approvals.approved,
      approvedWithChange: acc.approvedWithChange + s.approvals.approvedWithChange,
      rejected: acc.rejected + s.approvals.rejected,
      escalated: acc.escalated + s.approvals.escalated,
    }),
    { approved: 0, approvedWithChange: 0, rejected: 0, escalated: 0 },
  );

  return {
    ...first,
    country: AP,
    utilisationPct: wavg((s) => s.utilisationPct),
    chargeabilityPct: wavg((s) => s.chargeabilityPct),
    avgTimeToStaffDays: wavg((s) => s.avgTimeToStaffDays),
    pyramidDeviationPct: wavg((s) => s.pyramidDeviationPct),
    avgProjectedMarginPct: wavg((s) => s.avgProjectedMarginPct),
    benchDaysTotal: sum((s) => s.benchDaysTotal),
    approvals,
    approvalsCount: approvals.approved + approvals.approvedWithChange + approvals.rejected + approvals.escalated,
    independenceBreaches: sum((s) => s.independenceBreaches),
  };
}

/** Special country value meaning "every seeded market, rolled up". */
export const AP = "AP";

/** Snapshots for one market, or the region-wide rollup when country is "AP". */
export function snapshotsFor(country: string = "Singapore"): WeeklySnapshot[] {
  if (country !== AP) {
    return country === "Singapore"
      ? weeklySnapshots
      : regionalSnapshotSeed.filter((s) => s.country === country);
  }
  const byWeek = new Map<string, WeeklySnapshot[]>();
  allSnapshots().forEach((s) => {
    const group = byWeek.get(s.weekStart) ?? [];
    group.push(s);
    byWeek.set(s.weekStart, group);
  });
  return [...byWeek.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([, group]) => aggregateWeek(group));
}

export type SnapshotMetric =
  | "utilisationPct"
  | "benchDaysTotal"
  | "chargeabilityPct"
  | "avgTimeToStaffDays"
  | "pyramidDeviationPct"
  | "avgProjectedMarginPct"
  | "approvalsCount"
  | "independenceBreaches";

export const SNAPSHOT_METRIC_LABEL: Record<SnapshotMetric, string> = {
  utilisationPct: "Utilisation %",
  benchDaysTotal: "Bench days",
  chargeabilityPct: "Chargeability %",
  avgTimeToStaffDays: "Average time to staff (days)",
  pyramidDeviationPct: "Pyramid deviation (pp)",
  avgProjectedMarginPct: "Average projected margin %",
  approvalsCount: "Approvals decided",
  independenceBreaches: "Independence breaches",
};

export function getSnapshotsForYear(year: number, country: string = "Singapore"): WeeklySnapshot[] {
  return snapshotsFor(country).filter((s) => s.year === year);
}

export function getSnapshotsForQuarter(
  year: number,
  quarter: Quarter,
  country: string = "Singapore",
): WeeklySnapshot[] {
  return snapshotsFor(country).filter((s) => s.year === year && s.quarter === quarter);
}

export function getAvailableYears(): number[] {
  return [...new Set(weeklySnapshots.map((s) => s.year))].sort((a, b) => a - b);
}

export function getAvailableQuarters(year: number): Quarter[] {
  return [...new Set(getSnapshotsForYear(year).map((s) => s.quarter))].sort((a, b) => a - b);
}

function average(values: number[]): number {
  if (values.length === 0) return 0;
  return round(values.reduce((a, b) => a + b, 0) / values.length);
}

export interface QuarterRollup {
  year: number;
  quarter: Quarter;
  label: string;
  weeks: number;
  value: number;
}

export interface YearOverYearComparison {
  metric: SnapshotMetric;
  label: string;
  year: number;
  priorYear: number;
  /** Sum for count metrics, average for rate metrics. */
  aggregate: "sum" | "average";
  yearValue: number;
  priorYearValue: number;
  deltaAbs: number;
  deltaPct: number;
  quarters: { quarter: Quarter; label: string; value: number; priorValue: number }[];
  byQuarter: QuarterRollup[];
}

const SUM_METRICS: SnapshotMetric[] = ["approvalsCount", "independenceBreaches", "benchDaysTotal"];

function rollup(snaps: WeeklySnapshot[], metric: SnapshotMetric): number {
  const values = snaps.map((s) => s[metric]);
  if (SUM_METRICS.includes(metric)) return Math.round(values.reduce((a, b) => a + b, 0));
  return average(values);
}

export function getYearOverYearComparison(
  metric: SnapshotMetric,
  year: number,
  country: string = "Singapore",
): YearOverYearComparison {
  const priorYear = year - 1;
  const yearSnaps = getSnapshotsForYear(year, country);
  const priorSnaps = getSnapshotsForYear(priorYear, country);
  const aggregate = SUM_METRICS.includes(metric) ? ("sum" as const) : ("average" as const);

  const yearValue = rollup(yearSnaps, metric);
  const priorYearValue = rollup(priorSnaps, metric);

  const quarters = ([1, 2, 3, 4] as Quarter[]).map((q) => ({
    quarter: q,
    label: `Q${q}`,
    value: rollup(getSnapshotsForQuarter(year, q, country), metric),
    priorValue: rollup(getSnapshotsForQuarter(priorYear, q, country), metric),
  }));

  const byQuarter: QuarterRollup[] = [priorYear, year].flatMap((y) =>
    getAvailableQuarters(y).map((q) => {
      const snaps = getSnapshotsForQuarter(y, q, country);
      return {
        year: y,
        quarter: q,
        label: `${y} Q${q}`,
        weeks: snaps.length,
        value: rollup(snaps, metric),
      };
    }),
  );

  return {
    metric,
    label: SNAPSHOT_METRIC_LABEL[metric],
    year,
    priorYear,
    aggregate,
    yearValue,
    priorYearValue,
    deltaAbs: round(yearValue - priorYearValue),
    deltaPct: priorYearValue === 0 ? 0 : round(((yearValue - priorYearValue) / priorYearValue) * 100),
    quarters,
    byQuarter,
  };
}
