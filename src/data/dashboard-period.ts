import type { HeroTile, StatusTone } from "./dashboard";
import {
  dashboardWindow,
  periodMetric,
  type DashboardPeriod,
} from "./period";

const TARGET_UTILISATION = 75;

function spark(values: number[]): { x: number; y: number }[] {
  return values.map((y, x) => ({ x, y }));
}

function tone(good: boolean, watch: boolean): StatusTone {
  return good ? "green" : watch ? "amber" : "red";
}

/**
 * Hero tiles recomputed from the historical weekly snapshots for the selected
 * period. Priorities, quick actions and the activity feed stay real-time and
 * are deliberately not driven by this.
 */
export function getPeriodTiles(
  persona: "practice" | "project",
  period: DashboardPeriod,
): { tiles: HeroTile[]; label: string } {
  const win = dashboardWindow(period);
  const util = periodMetric(win, "utilisationPct");
  const charge = periodMetric(win, "chargeabilityPct");
  const bench = periodMetric(win, "benchDaysTotal", "sum");
  const tts = periodMetric(win, "avgTimeToStaffDays");
  const margin = periodMetric(win, "avgProjectedMarginPct");
  const approvals = periodMetric(win, "approvalsCount", "sum");
  const suffixFor = period === "week" ? "vs last week" : `vs previous ${period}`;

  const utilisationTile: HeroTile = {
    id: "p-utilisation",
    label: "Utilisation",
    value: util.value,
    display: `${util.value.toFixed(1)}%`,
    ringPct: Math.min(100, (util.value / TARGET_UTILISATION) * 100),
    delta: util.delta,
    deltaSuffix: `pp ${suffixFor}`,
    tone: tone(util.value >= TARGET_UTILISATION - 1, util.value >= TARGET_UTILISATION - 5),
    footnote: `${win.label} · target ${TARGET_UTILISATION}%`,
    spark: spark(util.series),
  };

  const chargeabilityTile: HeroTile = {
    id: "p-chargeability",
    label: "Chargeability",
    value: charge.value,
    display: `${charge.value.toFixed(1)}%`,
    ringPct: Math.min(100, charge.value),
    delta: charge.delta,
    deltaSuffix: `pp ${suffixFor}`,
    tone: tone(charge.value >= 78, charge.value >= 72),
    footnote: `${win.label} · billable share of capacity`,
    spark: spark(charge.series),
  };

  const timeToStaffTile: HeroTile = {
    id: "p-time-to-staff",
    label: "Time to staff",
    value: tts.value,
    display: `${tts.value.toFixed(1)}`,
    suffix: "days",
    ringPct: Math.max(0, Math.min(100, ((18.5 - tts.value) / (18.5 - 11)) * 100)),
    delta: Math.round((tts.previous - tts.value) * 10) / 10,
    deltaSuffix: `days faster ${suffixFor}`,
    tone: tone(tts.value <= 12, tts.value <= 15),
    footnote: `${win.label} · request raised to team confirmed`,
    spark: spark(tts.series.map((v) => 20 - v)),
  };

  const benchTile: HeroTile = {
    id: "p-bench",
    label: "Bench days",
    value: bench.value,
    display: `${Math.round(bench.value)}`,
    ringPct: Math.max(0, Math.min(100, ((430 - bench.value / Math.max(win.current.length, 1)) / 180) * 100)),
    delta: Math.round(bench.previous - bench.value),
    deltaSuffix: `fewer ${suffixFor}`,
    tone: tone(bench.previous >= bench.value, bench.value <= bench.previous * 1.05),
    footnote: `${win.label} · unallocated practitioner days`,
    spark: spark(bench.series.map((v) => 500 - v)),
  };

  const marginTile: HeroTile = {
    id: "p-margin",
    label: "Projected margin",
    value: margin.value,
    display: `${margin.value.toFixed(1)}%`,
    ringPct: Math.min(100, (margin.value / 40) * 100),
    delta: margin.delta,
    deltaSuffix: `pp ${suffixFor}`,
    tone: tone(margin.value >= 36, margin.value >= 32),
    footnote: `${win.label} · average across live engagements`,
    spark: spark(margin.series),
  };

  const approvalsTile: HeroTile = {
    id: "p-approvals",
    label: "Approvals decided",
    value: approvals.value,
    display: `${Math.round(approvals.value)}`,
    ringPct: Math.min(100, (approvals.value / Math.max(approvals.previous || 1, 1)) * 60),
    delta: Math.round(approvals.value - approvals.previous),
    deltaSuffix: suffixFor,
    tone: "green",
    footnote: `${win.label} · decisions recorded by you and the agents`,
    spark: spark(approvals.series),
  };

  const tiles =
    persona === "practice"
      ? [utilisationTile, benchTile, chargeabilityTile, timeToStaffTile]
      : [marginTile, chargeabilityTile, timeToStaffTile, approvalsTile];

  return { tiles, label: win.label };
}
