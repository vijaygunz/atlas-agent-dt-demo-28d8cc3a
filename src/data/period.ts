import {
  getSnapshotsForQuarter,
  getSnapshotsForYear,
  weeklySnapshots,
  type Quarter,
  type SnapshotMetric,
  type WeeklySnapshot,
} from "./history";

import { weekAt } from './calendar';
/* ------------------------------------------------------------ reporting */

export type QuarterSelection = Quarter | "full";

export interface PeriodSelection {
  year: number;
  quarter: QuarterSelection;
}

export interface PeriodSeriesPoint {
  label: string;
  actual: number | null;
  forecast: number;
  compare: number | null;
  target: number;
  bandLow: number;
  bandHigh: number;
}

export interface PeriodSummary {
  utilisationPct: number;
  chargeabilityPct: number;
  benchDaysTotal: number;
  benchDaysPerWeek: number;
  avgTimeToStaffDays: number;
  pyramidDeviationPct: number;
  avgProjectedMarginPct: number;
  approvals: { approved: number; approvedWithChange: number; rejected: number; escalated: number };
  approvalsCount: number;
  independenceBreaches: number;
  weeks: number;
}

function round(v: number, dp = 1) {
  const f = 10 ** dp;
  return Math.round(v * f) / f;
}

function avg(values: number[]): number {
  if (values.length === 0) return 0;
  return round(values.reduce((a, b) => a + b, 0) / values.length);
}

export function summarise(snaps: WeeklySnapshot[]): PeriodSummary {
  const approvals = snaps.reduce(
    (acc, s) => ({
      approved: acc.approved + s.approvals.approved,
      approvedWithChange: acc.approvedWithChange + s.approvals.approvedWithChange,
      rejected: acc.rejected + s.approvals.rejected,
      escalated: acc.escalated + s.approvals.escalated,
    }),
    { approved: 0, approvedWithChange: 0, rejected: 0, escalated: 0 },
  );
  const benchDaysTotal = snaps.reduce((s, x) => s + x.benchDaysTotal, 0);
  return {
    utilisationPct: avg(snaps.map((s) => s.utilisationPct)),
    chargeabilityPct: avg(snaps.map((s) => s.chargeabilityPct)),
    benchDaysTotal,
    benchDaysPerWeek: snaps.length ? round(benchDaysTotal / snaps.length) : 0,
    avgTimeToStaffDays: avg(snaps.map((s) => s.avgTimeToStaffDays)),
    pyramidDeviationPct: avg(snaps.map((s) => s.pyramidDeviationPct)),
    avgProjectedMarginPct: avg(snaps.map((s) => s.avgProjectedMarginPct)),
    approvals,
    approvalsCount: approvals.approved + approvals.approvedWithChange + approvals.rejected + approvals.escalated,
    independenceBreaches: snaps.reduce((total, s) => total + s.independenceBreaches, 0),
    weeks: snaps.length,
  };
}

export function periodSnapshots(
  sel: PeriodSelection,
  country: string = "Singapore",
): WeeklySnapshot[] {
  return sel.quarter === "full"
    ? getSnapshotsForYear(sel.year, country)
    : getSnapshotsForQuarter(sel.year, sel.quarter, country);
}

/** Same window one year earlier. */
export function comparisonSnapshots(
  sel: PeriodSelection,
  country: string = "Singapore",
): WeeklySnapshot[] {
  return periodSnapshots({ year: sel.year - 1, quarter: sel.quarter }, country);
}

export function periodLabel(sel: PeriodSelection): string {
  return sel.quarter === "full" ? `${sel.year} full year` : `Q${sel.quarter} ${sel.year}`;
}

export function comparisonLabel(sel: PeriodSelection): string {
  return sel.quarter === "full" ? `${sel.year - 1}` : `Q${sel.quarter} ${sel.year - 1}`;
}

/** Group a period's weekly snapshots into chart buckets (months for a year, weeks for a quarter). */
export function bucketSeries(
  snaps: WeeklySnapshot[],
  compare: WeeklySnapshot[],
  metric: SnapshotMetric,
  byMonth: boolean,
): { label: string; value: number; compare: number | null; forecast: boolean }[] {
  const bucket = (list: WeeklySnapshot[]) => {
    const map = new Map<string, { values: number[]; forecast: boolean }>();
    list.forEach((s, i) => {
      const key = byMonth ? s.monthLabel : weekAt(0,new Date(s.weekStart)).label;
      const entry = map.get(key) ?? { values: [], forecast: false };
      entry.values.push(s[metric]);
      entry.forecast = entry.forecast || s.forecast;
      map.set(key, entry);
    });
    return [...map.entries()].map(([label, e]) => ({
      label,
      value: avg(e.values),
      forecast: e.forecast,
    }));
  };
  const main = bucket(snaps);
  const prev = bucket(compare);
  return main.map((m, i) => ({
    label: m.label,
    value: m.value,
    compare: prev[i]?.value ?? null,
    forecast: m.forecast,
  }));
}

/* ----------------------------------------------------------- dashboards */

export type DashboardPeriod = "week" | "month" | "quarter" | "year";

export const DASHBOARD_PERIODS: { id: DashboardPeriod; label: string }[] = [
  { id: "week", label: "This week" },
  { id: "month", label: "This month" },
  { id: "quarter", label: "This quarter" },
  { id: "year", label: "This year" },
];

export const DASHBOARD_PERIOD_LABEL: Record<DashboardPeriod, string> = {
  week: "this week",
  month: "this month",
  quarter: "this quarter",
  year: "this year",
};

/** Index of the most recent actual (non-forecast) weekly snapshot. */
export function currentSnapshotIndex(): number {
  const firstForecast = weeklySnapshots.findIndex((s) => s.forecast);
  return firstForecast <= 0 ? weeklySnapshots.length - 1 : firstForecast - 1;
}

export function currentSnapshot(): WeeklySnapshot {
  return weeklySnapshots[currentSnapshotIndex()]!;
}

/** Snapshots for the current week / month / quarter / year to date, plus the preceding equal window. */
export function dashboardWindow(period: DashboardPeriod): {
  current: WeeklySnapshot[];
  previous: WeeklySnapshot[];
  label: string;
  periodLabel: string;
} {
  const idx = currentSnapshotIndex();
  const now = weeklySnapshots[idx]!;
  const history = weeklySnapshots.slice(0, idx + 1);

  let current: WeeklySnapshot[];
  if (period === "week") current = [now];
  else if (period === "month")
    current = history.filter((s) => s.year === now.year && s.month === now.month);
  else if (period === "quarter")
    current = history.filter((s) => s.year === now.year && s.quarter === now.quarter);
  else current = history.filter((s) => s.year === now.year);

  const startIdx = idx - current.length + 1;
  const previous = weeklySnapshots.slice(Math.max(0, startIdx - current.length), Math.max(0, startIdx));

  const label =
    period === "week"
      ? `Week of ${now.monthLabel} ${new Date(now.weekStart).getUTCDate()}`
      : period === "month"
        ? `${now.monthLabel} ${now.year}`
        : period === "quarter"
          ? `Q${now.quarter} ${now.year}`
          : `${now.year} to date`;

  return { current, previous, label, periodLabel: DASHBOARD_PERIOD_LABEL[period] };
}

export interface PeriodMetric {
  value: number;
  previous: number;
  delta: number;
  series: number[];
}

export function periodMetric(
  window: { current: WeeklySnapshot[]; previous: WeeklySnapshot[] },
  metric: SnapshotMetric,
  aggregate: "average" | "sum" = "average",
): PeriodMetric {
  const take = (list: WeeklySnapshot[]) => {
    const values = list.map((s) => s[metric]);
    if (values.length === 0) return 0;
    return aggregate === "sum" ? Math.round(values.reduce((a, b) => a + b, 0)) : avg(values);
  };
  const value = take(window.current);
  const previous = take(window.previous);
  const series = window.current.map((s) => s[metric]);
  return {
    value,
    previous,
    delta: round(value - previous),
    series: series.length > 1 ? series : [previous || value, value],
  };
}

/** Current calendar year present in the data — used as the default report year. */
export function currentDataYear(): number {
  return currentSnapshot().year;
}
