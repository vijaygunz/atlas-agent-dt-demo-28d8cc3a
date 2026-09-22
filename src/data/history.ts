import { startOfWeek, WINDOW_WEEKS } from "./calendar";
import { createRng } from "./random";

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

function buildSnapshots(from: Date = new Date()): WeeklySnapshot[] {
  const rng = createRng(20260921);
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
      START.utilisation + (END.utilisation - START.utilisation) * p + seasonal + noise(3.4),
    );
    const benchDaysTotal = Math.max(
      120,
      Math.round(START.benchDays + (END.benchDays - START.benchDays) * p - seasonal * 6 + noise(46)),
    );
    const chargeabilityPct = round(
      START.chargeability + (END.chargeability - START.chargeability) * p + seasonal * 0.8 + noise(2.8),
    );
    const avgTimeToStaffDays = round(
      Math.max(6, START.timeToStaff + (END.timeToStaff - START.timeToStaff) * p + noise(1.9)),
    );
    const pyramidDeviationPct = round(
      Math.max(
        0.4,
        START.pyramidDeviation + (END.pyramidDeviation - START.pyramidDeviation) * p + noise(1.5),
      ),
    );
    const avgProjectedMarginPct = round(
      START.margin + (END.margin - START.margin) * p + noise(2.2),
    );

    const total = 6 + Math.round(p * 9) + rng.int(0, 5);
    const rejected = Math.max(0, Math.round(total * (0.22 - 0.12 * p)) + rng.int(-1, 1));
    const escalated = Math.max(0, Math.round(total * (0.14 - 0.08 * p)));
    const approvedWithChange = Math.max(0, Math.round(total * 0.18) + rng.int(-1, 1));
    const approved = Math.max(0, total - rejected - escalated - approvedWithChange);

    out.push({
      weekStart: d.toISOString().slice(0, 10),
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
      independenceBreaches: 0,
    });
  }
  return out;
}

export const weeklySnapshots: WeeklySnapshot[] = buildSnapshots();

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

export function getSnapshotsForYear(year: number): WeeklySnapshot[] {
  return weeklySnapshots.filter((s) => s.year === year);
}

export function getSnapshotsForQuarter(year: number, quarter: Quarter): WeeklySnapshot[] {
  return weeklySnapshots.filter((s) => s.year === year && s.quarter === quarter);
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
): YearOverYearComparison {
  const priorYear = year - 1;
  const yearSnaps = getSnapshotsForYear(year);
  const priorSnaps = getSnapshotsForYear(priorYear);
  const aggregate = SUM_METRICS.includes(metric) ? ("sum" as const) : ("average" as const);

  const yearValue = rollup(yearSnaps, metric);
  const priorYearValue = rollup(priorSnaps, metric);

  const quarters = ([1, 2, 3, 4] as Quarter[]).map((q) => ({
    quarter: q,
    label: `Q${q}`,
    value: rollup(getSnapshotsForQuarter(year, q), metric),
    priorValue: rollup(getSnapshotsForQuarter(priorYear, q), metric),
  }));

  const byQuarter: QuarterRollup[] = [priorYear, year].flatMap((y) =>
    getAvailableQuarters(y).map((q) => {
      const snaps = getSnapshotsForQuarter(y, q);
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
