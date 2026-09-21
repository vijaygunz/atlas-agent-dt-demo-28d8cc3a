import { weeks } from "./calendar";
import { getEngagementEconomics } from "./economics";
import { allocations, engagements, opportunities, practitioners } from "./seed";
import { DAY_RATE } from "./shortlist";
import type { Engagement, Grade, Practitioner } from "./types";

export interface TeamMemberLine {
  practitioner: Practitioner;
  allocationPct: number;
  chargeabilityPct: number;
  weeksOnEngagement: number;
  costToProject: number;
  dayRate: number;
  role: string;
}

export interface BurnPoint {
  week: number;
  label: string;
  planned: number;
  actual: number;
}

export interface GradeMonthCost {
  month: string;
  [grade: string]: number | string;
}

export interface EffortSlice {
  name: string;
  value: number;
  grade: Grade;
}

export interface WaterfallStep {
  label: string;
  /** invisible base so the visible bar floats */
  base: number;
  value: number;
  delta: number;
  kind: "total" | "up" | "down";
  from: number;
  to: number;
}

export interface EngagementFinancials {
  engagement: Engagement;
  teamChargeabilityPct: number;
  projectedMarginPct: number;
  soldMarginPct: number;
  floorPct: number;
  budgetSgd: number;
  spentSgd: number;
  budgetBurnPct: number;
  openRoles: number;
  team: TeamMemberLine[];
  burn: BurnPoint[];
  costByGradeMonth: GradeMonthCost[];
  gradesPresent: Grade[];
  effortSplit: EffortSlice[];
  waterfall: WaterfallStep[];
}

function hash(id: string, salt = 0): number {
  let h = salt + 7;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) % 997;
  return h;
}

const MONTH_FMT = new Intl.DateTimeFormat("en-SG", { month: "short", timeZone: "UTC" });

export function getEngagementFinancials(engagementId: string): EngagementFinancials | undefined {
  const engagement = engagements.find((e) => e.id === engagementId);
  const eco = getEngagementEconomics(engagementId);
  if (!engagement || !eco) return undefined;

  const team = allocations
    .filter((a) => a.engagementId === engagement.id)
    .map((a) => {
      const p = practitioners.find((x) => x.id === a.practitionerId);
      if (!p) return undefined;
      const weeksOn = Math.max(1, a.endWeek - a.startWeek + 1);
      const dayRate = DAY_RATE[p.grade];
      const days = weeksOn * 5 * (a.percent / 100);
      // Chargeability = share of the person's own capacity that is billable here.
      const totalPct = allocations
        .filter((x) => x.practitionerId === p.id)
        .reduce((s, x) => s + x.percent, 0);
      return {
        practitioner: p,
        allocationPct: a.percent,
        chargeabilityPct: Math.min(100, Math.round(totalPct)),
        weeksOnEngagement: weeksOn,
        costToProject: Math.round(dayRate * days),
        dayRate,
        role: `${p.grade} · ${p.capability}`,
      } satisfies TeamMemberLine;
    })
    .filter((x): x is TeamMemberLine => Boolean(x))
    .sort((a, b) => b.costToProject - a.costToProject);

  const teamChargeabilityPct = team.length
    ? Math.round(team.reduce((s, m) => s + m.chargeabilityPct, 0) / team.length)
    : 0;

  const spentToDateShare = 0.38 + (hash(engagement.id, 3) % 25) / 100; // 38-62%
  const totalCost = team.reduce((s, m) => s + m.costToProject, 0);
  const budgetSgd = Math.round(totalCost / Math.max(0.35, 1 - eco.soldMarginPct / 100));
  const spentSgd = Math.round(budgetSgd * spentToDateShare);

  // ---------------------------------------------------------------- burn
  const overrun = 1 + (hash(engagement.id, 11) % 17) / 100 - 0.06; // 0.94 - 1.10
  let plannedCum = 0;
  let actualCum = 0;
  const perWeekPlanned = budgetSgd / weeks.length;
  const burn: BurnPoint[] = weeks.map((w, i) => {
    plannedCum += perWeekPlanned;
    const wobble = 1 + Math.sin((i + hash(engagement.id, 5) % 7) / 2.2) * 0.12;
    actualCum += i <= Math.round(weeks.length * spentToDateShare) ? perWeekPlanned * overrun * wobble : 0;
    return {
      week: w.index,
      label: w.label,
      planned: Math.round(plannedCum),
      actual: Math.round(actualCum),
    };
  });
  // Stop the actual line once we reach "today" (the burned portion).
  const lastActualIndex = Math.round(weeks.length * spentToDateShare);
  for (let i = lastActualIndex + 1; i < burn.length; i += 1) burn[i]!.actual = Number.NaN;

  // --------------------------------------------------- cost by grade by month
  const gradesPresent = [...new Set(team.map((m) => m.practitioner.grade))] as Grade[];
  const monthKeys: string[] = [];
  const byMonth = new Map<string, Record<string, number>>();
  for (const w of weeks) {
    const key = MONTH_FMT.format(new Date(`${w.startDate}T00:00:00Z`));
    if (!byMonth.has(key)) {
      byMonth.set(key, {});
      monthKeys.push(key);
    }
  }
  for (const m of team) {
    const perWeek = (m.dayRate * 5 * m.allocationPct) / 100;
    for (const w of weeks) {
      if (w.index < 0) continue;
      const key = MONTH_FMT.format(new Date(`${w.startDate}T00:00:00Z`));
      const bucket = byMonth.get(key)!;
      bucket[m.practitioner.grade] = Math.round((bucket[m.practitioner.grade] ?? 0) + perWeek);
    }
  }
  const costByGradeMonth: GradeMonthCost[] = monthKeys.map((month) => ({
    month,
    ...byMonth.get(month)!,
  }));

  // ------------------------------------------------------------ effort split
  const effortSplit: EffortSlice[] = team
    .map((m) => ({
      name: m.practitioner.name,
      value: Math.round(m.allocationPct * m.weeksOnEngagement) / 100,
      grade: m.practitioner.grade,
    }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 8);

  // --------------------------------------------------------------- waterfall
  const sold = eco.soldMarginPct;
  const projected = eco.projectedMarginPct;
  const total = projected - sold;
  const scope = Math.round((total * 0.45 - (hash(engagement.id, 17) % 5) / 2) * 10) / 10;
  const rate = Math.round((total * 0.25 + (hash(engagement.id, 23) % 4) / 2) * 10) / 10;
  const over = Math.round((total - scope - rate) * 10) / 10;

  const steps: Array<{ label: string; delta: number }> = [
    { label: "Scope change", delta: scope },
    { label: "Rate mix", delta: rate },
    { label: "Over-servicing", delta: over },
  ];

  const waterfall: WaterfallStep[] = [];
  waterfall.push({
    label: "Sold margin",
    base: 0,
    value: sold,
    delta: sold,
    kind: "total",
    from: 0,
    to: sold,
  });
  let running = sold;
  for (const s of steps) {
    const from = running;
    const to = Math.round((running + s.delta) * 10) / 10;
    waterfall.push({
      label: s.label,
      base: Math.min(from, to),
      value: Math.abs(Math.round((to - from) * 10) / 10),
      delta: s.delta,
      kind: s.delta >= 0 ? "up" : "down",
      from,
      to,
    });
    running = to;
  }
  waterfall.push({
    label: "Projected margin",
    base: 0,
    value: Math.round(running * 10) / 10,
    delta: Math.round(running * 10) / 10,
    kind: "total",
    from: 0,
    to: Math.round(running * 10) / 10,
  });

  // --------------------------------------------------------------- open roles
  const openRoles = opportunities
    .filter((o) => o.client === engagement.client && o.capability === engagement.capability)
    .reduce((s, o) => s + o.requiredRoles.reduce((n, r) => n + r.count, 0), 0)
    + (hash(engagement.id, 29) % 3);

  return {
    engagement,
    teamChargeabilityPct,
    projectedMarginPct: projected,
    soldMarginPct: sold,
    floorPct: eco.floorPct,
    budgetSgd,
    spentSgd,
    budgetBurnPct: Math.round((spentSgd / Math.max(1, budgetSgd)) * 100),
    openRoles,
    team,
    burn,
    costByGradeMonth,
    gradesPresent,
    effortSplit,
    waterfall,
  };
}
