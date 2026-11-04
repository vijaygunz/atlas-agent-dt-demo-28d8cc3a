import { getAuditEntries } from "./audit";
import { weeks } from "./calendar";
import { getBenchRows, getBenchTrend } from "./bench";
import { getEngagementEconomics } from "./economics";
import { getEngagementFinancials, type EngagementFinancials } from "./engagement-financials";
import { getHoldViews } from "./holds";
import { allocations, engagements, opportunities, practitioners } from "./seed";
import {
  getAllocationSplit,
  getBench,
  getDemandSupplyByProject,
  getOpenDemandFte,
  getOverallUtilisation,
  getPendingApprovals,
  getPyramidVsPlan,
  getSoftHolds,
  getUtilisationByWeek,
} from "./selectors";
import { GRADES, type Grade } from "./types";

export const TARGET_UTILISATION = 75;

export type Severity = "high" | "medium" | "low";
export type StatusTone = "green" | "amber" | "red";

export interface HeroTile {
  id: string;
  label: string;
  value: number;
  display: string;
  suffix?: string;
  /** 0-100 for the ring */
  ringPct: number;
  delta: number;
  deltaSuffix: string;
  tone: StatusTone;
  footnote: string;
  spark: { x: number; y: number }[];
}

export interface Priority {
  id: string;
  icon: "approval" | "bench" | "hold" | "margin" | "demand" | "pyramid";
  title: string;
  detail: string;
  severity: Severity;
  actionLabel: string;
  to: string;
}

export interface ActivityLine {
  id: string;
  agent: string;
  text: string;
  at: string;
  relative: string;
  override: boolean;
}

export interface GlanceRow {
  label: string;
  value: string;
  detail: string;
  tone: StatusTone;
}

export interface PyramidStrip {
  grade: Grade;
  actualPct: number;
  planPct: number;
  deviationPct: number;
  tone: StatusTone;
}

export interface DashboardBase {
  greetingName: string;
  dateLabel: string;
  headline: string;
  tiles: HeroTile[];
  priorities: Priority[];
  activity: ActivityLine[];
  glance: GlanceRow[];
}

export interface PracticeDashboard extends DashboardBase {
  utilisation: { week: number; label: string; actualPct: number; targetPct: number }[];
  split: { name: string; value: number }[];
  benchCount: number;
  pyramidStrip: PyramidStrip[];
}

export interface ProjectDashboard extends DashboardBase {
  financials: EngagementFinancials;
  teamMix: { name: string; value: number }[];
  margin: { projectedPct: number; soldPct: number; floorPct: number; breaches: boolean };
}

function relativeTime(iso: string, now: number): string {
  const diff = Math.max(0, now - new Date(iso).getTime());
  const mins = Math.round(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours} h ago`;
  return `${Math.round(hours / 24)} d ago`;
}

function tone(value: number, good: number, warn: number): StatusTone {
  if (value >= good) return "green";
  if (value >= warn) return "amber";
  return "red";
}

function spark(values: number[]) {
  return values.map((y, x) => ({ x, y }));
}

import { t as localeText, getLocale } from '@/locales/i18n';

export function greeting(date = new Date()): string {
  const hour = Number(
    new Intl.DateTimeFormat("en-SG", {
      hour: "numeric",
      hour12: false,
      timeZone: "Asia/Singapore",
    }).format(date),
  );
  if (hour < 12) return localeText('greeting_morning');
  if (hour < 18) return localeText('greeting_afternoon');
  return localeText('greeting_evening');
}

export function todayLabel(date = new Date()): string {
  return new Intl.DateTimeFormat(getLocale(), {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Singapore",
  }).format(date);
}

function activityFrom(limit: number, now: number): ActivityLine[] {
  return getAuditEntries("Singapore")
    .slice(0, limit)
    .map((e) => ({
      id: e.id,
      agent: e.agent,
      text: `${e.action} — ${e.subject}`,
      at: e.timestamp,
      relative: relativeTime(e.timestamp, now),
      override: e.humanOverride,
    }));
}

export function getPracticeDashboard(name = "Kevin", now = Date.now()): PracticeDashboard {
  const singapore = { country: "Singapore" as const };
  const overall = getOverallUtilisation(singapore);
  const util = getUtilisationByWeek(singapore);
  const benchPeople = practitioners.filter(p=>p.country==='Singapore');
  const bench = getBenchRows(benchPeople,new Date(now));
  const benchTrend = getBenchTrend(benchPeople,new Date(now));
  const pending = getPendingApprovals();
  const holds = getSoftHolds();
  const projectGaps = getDemandSupplyByProject();
  const pyramid = getPyramidVsPlan(singapore);
  const split = getAllocationSplit(singapore);

  const atRisk = projectGaps.filter((row) => row.gap > 0).length;
  const worstDrift = [...pyramid].sort(
    (a, b) => Math.abs(b.deviationPct) - Math.abs(a.deviationPct),
  )[0]!;
  const dip = util.filter((p) => p.week > 0 && p.utilisationPct < TARGET_UTILISATION - 5);

  const utilisation = util.map((p) => ({
    week: p.week,
    label: p.label,
    actualPct: p.utilisationPct,
    targetPct: TARGET_UTILISATION,
  }));

  const openDemandFte = getOpenDemandFte(singapore);

  const tiles: HeroTile[] = [
    {
      id: "utilisation",
      label: "Practice utilisation",
      value: overall,
      display: `${overall.toFixed(1)}%`,
      ringPct: overall,
      delta: Number((overall - TARGET_UTILISATION).toFixed(1)),
      deltaSuffix: "pp vs target",
      tone: tone(overall, 73, 68),
      footnote: "Rolling 13 weeks, billable capacity",
      spark: spark(util.map((p) => p.utilisationPct)),
    },
    {
      id: "bench",
      label: "On the bench",
      value: bench.length,
      display: String(bench.length),
      ringPct: Math.min(
        100,
        (bench.length /
          Math.max(1, practitioners.filter((person) => person.country === "Singapore").length)) *
          100 *
          6,
      ),
      delta: bench.length - (benchTrend[12]?.heads ?? bench.length),
      deltaSuffix: "vs last week",
      tone: bench.length > 15 ? "red" : bench.length > 10 ? "amber" : "green",
      footnote: "Available this week · consecutive-week ageing",
      spark: spark(benchTrend.slice(8,14).map(w=>w.heads)),
    },
    {
      id: "approvals",
      label: "Waiting on you",
      value: pending.length,
      display: String(pending.length),
      ringPct: Math.min(100, pending.length * 12),
      delta: pending.length - 4,
      deltaSuffix: "vs yesterday",
      tone: pending.length > 6 ? "amber" : "green",
      footnote: "Approvals and escalations in the inbox",
      spark: spark([3, 5, 4, 6, 5, pending.length]),
    },
    {
      id: "demand",
      label: "Open demand",
      value: openDemandFte,
      display: openDemandFte.toFixed(1),
      suffix: "FTE",
      ringPct: Math.min(100, openDemandFte * 8),
      delta: Number((openDemandFte - 7.4).toFixed(1)),
      deltaSuffix: "FTE vs last week",
      tone: atRisk > 5 ? "amber" : "green",
      footnote: "Probability-weighted pipeline",
      spark: spark([6.2, 6.9, 7.1, 7.4, 8.0, openDemandFte]),
    },
  ];

  const priorities: Priority[] = [
    {
      id: "p-approvals",
      icon: "approval",
      title: `${pending.length} approvals need a decision`,
      detail: "Allocations, secondments and margin exceptions proposed by the agents.",
      severity: pending.length > 6 ? "high" : "medium",
      actionLabel: "Review",
      to: "/approvals",
    },
    {
      id: "p-bench",
      icon: "bench",
      title: `${bench.length} practitioners with open capacity`,
      detail: "Atlas has drafted redeployment, proposal and learning options for each.",
      severity: bench.length > 14 ? "high" : "medium",
      actionLabel: "View bench",
      to: "/bench",
    },
    {
      id: "p-dip",
      icon: "demand",
      title: dip.length
        ? `Utilisation dips below target in ${dip.length} of the next 13 weeks`
        : "Utilisation holds above target across the window",
      detail: dip.length
        ? `Deepest point ${Math.min(...dip.map((d) => d.utilisationPct)).toFixed(0)}% in ${dip[0]!.label}.`
        : "No corrective action needed this week.",
      severity: dip.length > 3 ? "high" : "low",
      actionLabel: "Open capacity",
      to: "/capacity",
    },
    {
      id: "p-holds",
      icon: "hold",
      title: `${holds.length} soft-bookings are running down`,
      detail: "Each releases automatically after five business days without confirmation.",
      severity: "medium",
      actionLabel: "Manage holds",
      to: "/holds",
    },
    {
      id: "p-pyramid",
      icon: "pyramid",
      title: `${worstDrift.grade} grade sits ${worstDrift.deviationPct > 0 ? "above" : "below"} plan`,
      detail: `${Math.abs(worstDrift.deviationPct).toFixed(1)}pp away from the approved pyramid.`,
      severity: Math.abs(worstDrift.deviationPct) > 10 ? "high" : "low",
      actionLabel: "See mix",
      to: "/reports",
    },
  ];

  const rollingOff = allocations.filter((a) => a.endWeek >= 0 && a.endWeek <= 2).length;
  const closingSoon = opportunities.filter((o) => o.expectedStartWeek <= 4).length;

  const glance: GlanceRow[] = [
    {
      label: "Opportunities closing soon",
      value: String(closingSoon),
      detail: "Expected to start inside 4 weeks",
      tone: "green",
    },
    {
      label: "Practitioners rolling off",
      value: String(rollingOff),
      detail: "Assignments ending in the next 3 weeks",
      tone: rollingOff > 20 ? "amber" : "green",
    },
    {
      label: "Pending approvals",
      value: String(pending.length),
      detail: "Across both personas' inbox",
      tone: pending.length > 6 ? "amber" : "green",
    },
  ];

  const pyramidStrip: PyramidStrip[] = GRADES.map((grade) => {
    const row = pyramid.find((r) => r.grade === grade)!;
    return {
      grade,
      actualPct: row.sharePct,
      planPct: row.planSharePct,
      deviationPct: row.deviationPct,
      tone:
        Math.abs(row.deviationPct) > 10 ? "red" : Math.abs(row.deviationPct) > 5 ? "amber" : "green",
    };
  });

  const headline = `${pending.length} item${pending.length === 1 ? "" : "s"} need your approval and utilisation is trending ${Math.abs(overall - TARGET_UTILISATION).toFixed(1)}pp ${overall < TARGET_UTILISATION ? "below" : "above"} target across the window.`;

  return {
    greetingName: name,
    dateLabel: todayLabel(),
    headline,
    tiles,
    priorities,
    activity: activityFrom(8, now),
    glance,
    utilisation,
    split: split.map((s) => ({ name: s.name, value: Number(s.fte.toFixed(1)) })),
    benchCount: bench.length,
    pyramidStrip,
  };
}

export function getProjectDashboard(
  name = "Susan",
  engagementId = engagements.find((engagement) => engagement.country === "Singapore")?.id ?? engagements[0]!.id,
  now = Date.now(),
): ProjectDashboard {
  const fin = getEngagementFinancials(engagementId)!;
  const eco = getEngagementEconomics(engagementId)!;
  const holds = getHoldViews().filter((h) => !h.expired);
  const expiring = holds.filter((h) => h.expiresAt - now < 48 * 3600 * 1000);
  const breaches = fin.projectedMarginPct < fin.floorPct;

  const tiles: HeroTile[] = [
    {
      id: "margin",
      label: "Projected margin",
      value: fin.projectedMarginPct,
      display: `${fin.projectedMarginPct.toFixed(0)}%`,
      ringPct: Math.min(100, (fin.projectedMarginPct / Math.max(fin.soldMarginPct, 1)) * 100),
      delta: Number((fin.projectedMarginPct - fin.soldMarginPct).toFixed(1)),
      deltaSuffix: "pp vs sold",
      tone: breaches ? "red" : fin.projectedMarginPct < fin.soldMarginPct ? "amber" : "green",
      footnote: `Sold ${fin.soldMarginPct}%, Client Partner floor ${fin.floorPct}%`,
      spark: spark([
        fin.soldMarginPct,
        fin.soldMarginPct - 0.5,
        fin.soldMarginPct - 1,
        fin.projectedMarginPct,
      ]),
    },
    {
      id: "burn",
      label: "Budget burn",
      value: fin.budgetBurnPct,
      display: `${fin.budgetBurnPct.toFixed(0)}%`,
      ringPct: fin.budgetBurnPct,
      delta: 12,
      deltaSuffix: "pp over 13 weeks",
      tone: fin.budgetBurnPct > 80 ? "red" : fin.budgetBurnPct > 65 ? "amber" : "green",
      footnote: `SGD ${Math.round(fin.spentSgd).toLocaleString("en-SG")} of ${Math.round(fin.budgetSgd).toLocaleString("en-SG")}`,
      spark: spark(fin.burn.filter((b) => !Number.isNaN(b.actual)).map((b) => b.actual)),
    },
    {
      id: "chargeability",
      label: "Team chargeability",
      value: fin.teamChargeabilityPct,
      display: `${fin.teamChargeabilityPct.toFixed(0)}%`,
      ringPct: fin.teamChargeabilityPct,
      delta: 3,
      deltaSuffix: "pp vs last month",
      tone: tone(fin.teamChargeabilityPct, 80, 70),
      footnote: `${fin.team.length} people on the engagement`,
      spark: spark([72, 78, 81, 84, fin.teamChargeabilityPct]),
    },
    {
      id: "roles",
      label: "Open roles",
      value: fin.openRoles,
      display: String(fin.openRoles),
      ringPct: Math.min(100, fin.openRoles * 14),
      delta: -2,
      deltaSuffix: "vs last week",
      tone: fin.openRoles > 4 ? "amber" : "green",
      footnote: "Still to fill on this client and capability",
      spark: spark([9, 8, 8, 7, fin.openRoles]),
    },
  ];

  const failedConstraints = eco.constraints.filter((c) => !c.passed);

  const priorities: Priority[] = [
    {
      id: "pm-holds",
      icon: "hold",
      title: `${expiring.length} soft-booking${expiring.length === 1 ? "" : "s"} expire within 48 hours`,
      detail: "Request confirmation or they release themselves back to the practice.",
      severity: expiring.length ? "high" : "low",
      actionLabel: "Review holds",
      to: "/holds",
    },
    {
      id: "pm-margin",
      icon: "margin",
      title: breaches
        ? "Projected margin is below the Client Partner floor"
        : `Margin is ${(fin.projectedMarginPct - fin.floorPct).toFixed(1)}pp above the floor`,
      detail: `Projected ${fin.projectedMarginPct.toFixed(0)}% against a ${fin.floorPct}% floor.`,
      severity: breaches ? "high" : "low",
      actionLabel: "Open economics",
      to: "/economics",
    },
    {
      id: "pm-roles",
      icon: "demand",
      title: `${fin.openRoles} roles still unstaffed`,
      detail: "Raise a request and Atlas will shortlist named candidates with a fit explanation.",
      severity: fin.openRoles > 4 ? "high" : "medium",
      actionLabel: "Request resources",
      to: "/request",
    },
    {
      id: "pm-constraints",
      icon: "approval",
      title: failedConstraints.length
        ? `${failedConstraints.length} client constraint${failedConstraints.length === 1 ? "" : "s"} not met`
        : "All client constraints are met",
      detail: failedConstraints.length
        ? failedConstraints.map((c) => c.label).join(", ")
        : "Clearance, on-site split, named team and offshore data all pass.",
      severity: failedConstraints.length ? "medium" : "low",
      actionLabel: "Check guardrails",
      to: "/economics",
    },
  ];

  const handovers = fin.team.filter((t) => t.weeksOnEngagement < 6).length;

  const glance: GlanceRow[] = [
    {
      label: "Soft-bookings expiring soon",
      value: String(expiring.length),
      detail: "Inside the next 48 hours",
      tone: expiring.length ? "amber" : "green",
    },
    {
      label: "Open role requests",
      value: String(fin.openRoles),
      detail: "Awaiting shortlist or confirmation",
      tone: fin.openRoles > 4 ? "amber" : "green",
    },
    {
      label: "Upcoming handovers",
      value: String(handovers),
      detail: "Team members with short remaining runway",
      tone: handovers ? "amber" : "green",
    },
  ];

  const headline = `${expiring.length} soft-booking${expiring.length === 1 ? "" : "s"} expire within 48 hours and projected margin sits ${Math.abs(fin.projectedMarginPct - fin.soldMarginPct).toFixed(1)}pp ${fin.projectedMarginPct < fin.soldMarginPct ? "below" : "above"} the sold ${fin.soldMarginPct}%.`;

  return {
    greetingName: name,
    dateLabel: todayLabel(),
    headline,
    tiles,
    priorities,
    activity: activityFrom(8, now),
    glance,
    financials: fin,
    teamMix: fin.effortSplit.map((s) => ({ name: s.name, value: Number(s.value.toFixed(1)) })),
    margin: {
      projectedPct: fin.projectedMarginPct,
      soldPct: fin.soldMarginPct,
      floorPct: fin.floorPct,
      breaches,
    },
  };
}

export const WEEK_LABELS = weeks.map((w) => w.label);
