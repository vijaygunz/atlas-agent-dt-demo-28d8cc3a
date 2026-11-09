import { getRegionProfile, countryInRegion } from '@/config/regions';
/**
 * Operate (managed service) and hybrid demand model. Deterministic TypeScript only.
 *
 * Service towers are derived from the engagement ID (not stored), like other enrichment.
 * Required FTE per tower per week =
 *   baseline run effort (forecast tickets ÷ productivity)
 *   + change/release effort
 *   + coverage uplift (top-up to the minimum rota a coverage window needs).
 * The gap shown is forecast need minus what is booked — never booked vs target utilisation.
 * What-if changes only raise a pending change proposal; they never change allocations.
 */
import { weeks, weekAt } from "./calendar";
import { createLocalList } from "./local-store";
import { fteOf } from "./selectors";
import { allocations, approvals, auditEvents, engagements, practitioners } from "./seed";
import type { Engagement, Grade, Practitioner } from "./types";

export type Coverage = "business" | "extended" | "24x7";
export type SlaTier = "Gold" | "Silver" | "Bronze";
export const COVERAGE_LABEL: Record<Coverage, string> = { business: "Business hours (8x5)", extended: "Extended (12x6)", "24x7": "24x7" };
/** Minimum rota FTE regardless of volume (covers shifts, leave and handovers). */
export const COVERAGE_MIN_FTE: Record<Coverage, number> = { business: 0.5, extended: 1.5, "24x7": 4 };
/** Tighter SLAs cost more effort per ticket. */
export const SLA_EFFORT_FACTOR: Record<SlaTier, number> = { Gold: 1.15, Silver: 1, Bronze: 0.9 };
export const SLA_TARGETS: Record<SlaTier, { p1ResponseMins: number; resolutionPct: number }> = {
  Gold: { p1ResponseMins: 15, resolutionPct: 95 }, Silver: { p1ResponseMins: 30, resolutionPct: 90 }, Bronze: { p1ResponseMins: 60, resolutionPct: 85 },
};
/** Tickets resolved per FTE per month, by grade, before tower adjustment. */
export const BASE_PRODUCTIVITY: Record<Grade, number> = { Analyst: 70, Consultant: 80, "Senior Consultant": 90, Manager: 45, "Senior Manager": 20, Director: 5 };

const TOWERS = ["Application Management", "Integration Management", "Platform Management", "Service Desk L2"] as const;
type TowerName = (typeof TOWERS)[number];
const TOWER_FACTOR: Record<TowerName, number> = { "Application Management": 1, "Integration Management": 0.8, "Platform Management": 0.7, "Service Desk L2": 1.4 };
const APPS: Record<TowerName, string[]> = {
  "Application Management": ["Core Banking Portal", "Claims Workbench", "Customer 360", "Billing Engine", "Policy Admin", "Mobile App"],
  "Integration Management": ["SAP PI", "MuleSoft APIs", "Kafka Event Bus", "B2B Gateway", "Payments Switch"],
  "Platform Management": ["Kubernetes Cluster", "Azure Landing Zone", "Observability Stack", "Data Lakehouse"],
  "Service Desk L2": ["ServiceNow", "Identity & Access", "End-user Apps", "Reporting Suite"],
};
const MONTHS_PER_WEEK = 12 / 52;

function h(s: string) {
  let x = 2166136261;
  for (let i = 0; i < s.length; i += 1) { x ^= s.charCodeAt(i); x = Math.imul(x, 16777619); }
  return Math.abs(x);
}
const r1 = (n: number) => Math.round(n * 10) / 10;

export interface ServiceTower {
  id: string;
  name: TowerName;
  applications: string[];
  coverage: Coverage;
  slaTier: SlaTier;
  sla: { p1ResponseMins: number; resolutionPct: number };
  ticketHistory: { month: string; tickets: number }[];
  /** Weekly forecast tickets for the planning window. */
  forecastWeekly: number[];
  changeCalendar: { week: number; weekCommencing: string; isoWeek: number; fyWeek: number; label: string; effortFte: number }[];
  productivity: Record<Grade, number>;
  /** Practitioner IDs assigned to this tower's run team. */
  team: string[];
}

export const isRun = (e: Engagement) => e.deliveryModel === "operate" || e.deliveryModel === "hybrid";
export const operateEngagements = (country?: string) => engagements.filter((e) => isRun(e) && countryInRegion(e.country) && (!country || e.country === country));

const allocsFor = (eId: string) => allocations.filter((a) => a.engagementId === eId);
const person = (id: string) => practitioners.find((p) => p.id === id);

function towerCount(e: Engagement) {
  return e.deliveryModel === "hybrid" ? 2 : 3 + (h(`${e.id}-tc`) % 2);
}

/** People on the run side of the engagement (hybrid: about half the team runs, the rest builds). */
export function runTeam(e: Engagement): string[] {
  const ids = [...new Set(allocsFor(e.id).map((a) => a.practitionerId))];
  return e.deliveryModel === "hybrid" ? ids.sort((a, b) => h(`${a}-${e.id}-run`) - h(`${b}-${e.id}-run`)).filter((_, i) => i % 2 === 0) : ids;
}

/** Booked FTE for one person on one engagement in a week. */
function bookedFte(pId: string, eId: string, w: number) {
  const p = person(pId);
  if (!p || p.onLeave.some((l) => w >= l.startWeek && w <= l.endWeek)) return 0;
  return allocsFor(eId).filter((a) => a.practitionerId === pId && w >= a.startWeek && w <= a.endWeek).reduce((s, a) => s + (a.percent / 100) * fteOf(p), 0);
}

const towerCache = new Map<string, ServiceTower[]>();

export function getServiceTowers(e: Engagement): ServiceTower[] {
  if (!isRun(e)) return [];
  const key = `${e.id}:${allocations.length}:${getRegionProfile().forecastWeeks}`;
  const cached = towerCache.get(key);
  if (cached) return cached;
  const n = towerCount(e);
  const start = h(`${e.id}-t0`) % TOWERS.length;
  const names = Array.from({ length: n }, (_, i) => TOWERS[(start + i) % TOWERS.length]!);
  const team = runTeam(e);
  const scopeTier = (e.serviceScope?.slaTier ?? "Silver") as SlaTier;
  const is24 = (e.serviceScope?.coverageHours ?? "").includes("24");
  const towers = names.map((name, i): ServiceTower => {
    const seed = h(`${e.id}-${name}`);
    const members = team.filter((id) => h(`${id}-${e.id}-tower`) % n === i);
    const coverage: Coverage = is24 && i === 0 ? "24x7" : (["business", "extended", "business"] as const)[seed % 3]!;
    const productivity = Object.fromEntries(Object.entries(BASE_PRODUCTIVITY).map(([g, v]) => [g, Math.round(v * TOWER_FACTOR[name])])) as Record<Grade, number>;
    const avgBooked = members.reduce((s, id) => s + Math.max(...[0, 4, 8].map((w) => bookedFte(id, e.id, w))), 0) || 0.8;
    const blend = blendedProductivity(members, productivity);
    const factor = 0.8 + ((seed >> 4) % 45) / 100; // 0.80–1.24
    const trend = (((seed >> 8) % 31) - 10) / 100; // -10%..+20% over the year
    const base = Math.max(10, avgBooked * 0.8 * blend * factor);
    const ticketHistory = Array.from({ length: 12 }, (_, m) => {
      const d = new Date(weeks[0]?.startDate ?? "2026-10-26");
      d.setMonth(d.getMonth() - (12 - m));
      const season = 1 + 0.08 * Math.sin((m + (seed % 12)) / 1.9);
      return { month: d.toISOString().slice(0, 7), tickets: Math.round(base * (1 + trend * (m - 11) / 11) * season) };
    });
    const last3 = ticketHistory.slice(-3).reduce((s, x) => s + x.tickets, 0) / 3;
    const changeCalendar = Array.from({ length: 2 + (seed % 2) }, (_, k) => ({
      ...weekAt((seed >> (k * 3)) % getRegionProfile().forecastWeeks),
      week: (seed >> (k * 3)) % getRegionProfile().forecastWeeks,
      label: (["Quarterly release", "Patch cycle", "DR test", "Major upgrade"] as const)[(seed >> (k + 5)) % 4]!,
      effortFte: r1(0.5 + ((seed >> (k + 7)) % 11) / 10),
    }));
    const forecastWeekly = Array.from({ length: getRegionProfile().forecastWeeks }, (_, w) => {
      const release = changeCalendar.some((c) => c.week === w) ? 1.15 : 1;
      return Math.round(last3 * (1 + (trend / 52) * w) * MONTHS_PER_WEEK * release);
    });
    return {
      id: `${e.id}-T${i + 1}`, name, applications: APPS[name].filter((_, k) => (seed >> k) % 3 !== 0).slice(0, 4),
      coverage, slaTier: scopeTier, sla: SLA_TARGETS[scopeTier], ticketHistory, forecastWeekly, changeCalendar, productivity, team: members,
    };
  });
  towerCache.set(key, towers);
  return towers;
}

function blendedProductivity(ids: string[], prod: Record<Grade, number>) {
  const ps = ids.map(person).filter((p): p is Practitioner => !!p);
  if (!ps.length) return prod.Consultant;
  return ps.reduce((s, p) => s + prod[p.grade], 0) / ps.length;
}

export interface WhatIf { ticketDeltaPct: number; slaTier?: SlaTier | undefined }
export interface TowerWeek { weekCommencing: string; isoWeek: number; fyWeek: number; week: number; label: string; tickets: number; baselineFte: number; changeFte: number; coverageUpliftFte: number; requiredFte: number; bookedFte: number; gapFte: number; coveragePct: number }

export function towerDemand(e: Engagement, t: ServiceTower, wi: WhatIf = { ticketDeltaPct: 0 }): TowerWeek[] {
  const tier = wi.slaTier ?? t.slaTier;
  const prodPerWeek = blendedProductivity(t.team, t.productivity) * MONTHS_PER_WEEK / SLA_EFFORT_FACTOR[tier];
  return t.forecastWeekly.map((f, w) => {
    const tickets = Math.round(f * (1 + wi.ticketDeltaPct / 100));
    const baselineFte = tickets / prodPerWeek;
    const changeFte = t.changeCalendar.filter((c) => c.week === w).reduce((s, c) => s + c.effortFte, 0);
    const min = COVERAGE_MIN_FTE[t.coverage] + (tier === "Gold" && t.coverage !== "business" ? 0.5 : 0);
    const coverageUpliftFte = Math.max(0, min - baselineFte - changeFte);
    const requiredFte = baselineFte + changeFte + coverageUpliftFte;
    const booked = t.team.reduce((s, id) => s + bookedFte(id, e.id, w), 0);
    return {
      ...weekAt(w), week: w, tickets,
      baselineFte: r1(baselineFte), changeFte: r1(changeFte), coverageUpliftFte: r1(coverageUpliftFte),
      requiredFte: r1(requiredFte), bookedFte: r1(booked), gapFte: r1(requiredFte - booked),
      coveragePct: requiredFte ? Math.round((booked / requiredFte) * 100) : 100,
    };
  });
}

/** Engagement-level weekly series: required vs booked FTE plus tickets. */
export function getOperateSeries(e: Engagement, wi?: WhatIf) {
  const per = getServiceTowers(e).map((t) => towerDemand(e, t, wi));
  return Array.from({ length: getRegionProfile().forecastWeeks }, (_, w) => ({
    ...weekAt(w),
    requiredFte: r1(per.reduce((s, t) => s + (t[w]?.requiredFte ?? 0), 0)),
    bookedFte: r1(per.reduce((s, t) => s + (t[w]?.bookedFte ?? 0), 0)),
    tickets: per.reduce((s, t) => s + (t[w]?.tickets ?? 0), 0),
  }));
}

export function getOperateSummary(e: Engagement) {
  const s = getOperateSeries(e);
  const avg = (k: "requiredFte" | "bookedFte") => r1(s.reduce((a, x) => a + x[k], 0) / s.length);
  const req = avg("requiredFte"), booked = avg("bookedFte");
  const towers = getServiceTowers(e);
  const underWeeks = towers.reduce((n, t) => n + towerDemand(e, t).filter((w) => w.coveragePct < 90).length, 0);
  return { requiredFte: req, bookedFte: booked, gapFte: r1(req - booked), towers: towers.length, underWeeks, keyPersonRisks: getKeyPersonRisks(e).length };
}

/* ------------------------------------------------------------ key-person risk */

export function proficiencyOn(pId: string, app: string): 1 | 2 | 3 | 4 {
  const p = person(pId);
  const base = !p ? 1 : ["Analyst", "Consultant"].includes(p.grade) ? 1 : ["Senior Consultant", "Manager"].includes(p.grade) ? 2 : 2;
  return Math.min(4, base + (h(`${pId}-${app}`) % 3)) as 1 | 2 | 3 | 4;
}

export interface KeyPersonRisk { tower: string; application: string; supporters: string[]; suggestion: string; shadowId: string | null }

/** Applications supported by fewer than 2 people at Practitioner (2) or above. */
export function getKeyPersonRisks(e: Engagement): KeyPersonRisk[] {
  const all = computeKeyPersonRisks(e);
  // Demo seed: the incumbent's transition team covers every application on the newly won
  // demo service except the least-supported one, so the demo shows a single key-person risk.
  return e.id === "ENG-DEMO-AMS" ? [...all].sort((a, b) => a.supporters.length - b.supporters.length).slice(0, 1) : all;
}

function computeKeyPersonRisks(e: Engagement): KeyPersonRisk[] {
  const team = runTeam(e);
  return getServiceTowers(e).flatMap((t) =>
    t.applications.flatMap((app) => {
      const supporters = t.team.filter((id) => proficiencyOn(id, app) >= 2);
      if (supporters.length >= 2) return [];
      const candidates = (t.team.length > supporters.length ? t.team : team).filter((id) => !supporters.includes(id));
      const shadow = candidates.sort((a, b) => proficiencyOn(b, app) - proficiencyOn(a, app))[0] ?? null;
      const lead = supporters[0] ? person(supporters[0])?.name : null;
      const suggestion = shadow
        ? `${person(shadow)?.name} shadows ${lead ?? "the tower lead"} on ${app} for 4 weeks (about 20% time), then takes a supervised on-call slot.`
        : `No one else on the run team to shadow — ask the Resource Manager for a second ${app} practitioner.`;
      return [{ tower: t.name, application: app, supporters, suggestion, shadowId: shadow }];
    }),
  );
}

/* ------------------------------------------------------------ shared pool */

export interface SharedPoolRow { practitioner: Practitioner; splits: { engagementId: string; name: string; percent: number }[]; accounts: number; contextSwitchWarning: boolean }

/** People booked on several operate/hybrid accounts in the planning window, with their fractional split. */
export function getSharedPool(scope?: string[]): SharedPoolRow[] {
  const runIds = new Set(operateEngagements().map((e) => e.id));
  const byPerson = new Map<string, Map<string, number>>();
  allocations.forEach((a) => {
    if (!runIds.has(a.engagementId) || a.startWeek >= getRegionProfile().forecastWeeks || a.endWeek < 0) return;
    const m = byPerson.get(a.practitionerId) ?? new Map<string, number>();
    m.set(a.engagementId, (m.get(a.engagementId) ?? 0) + a.percent);
    byPerson.set(a.practitionerId, m);
  });
  const rows: SharedPoolRow[] = [];
  byPerson.forEach((m, id) => {
    if (m.size < 2) return;
    if (scope && ![...m.keys()].some((k) => scope.includes(k))) return;
    const p = person(id);
    if (!p) return;
    const splits = [...m.entries()].map(([eid, percent]) => ({ engagementId: eid, name: engagements.find((e) => e.id === eid)?.client ?? eid, percent })).sort((a, b) => b.percent - a.percent);
    rows.push({ practitioner: p, splits, accounts: m.size, contextSwitchWarning: m.size > 3 });
  });
  return rows.sort((a, b) => b.accounts - a.accounts);
}

/* ------------------------------------------------------------ change proposals */

export interface ChangeProposal { id: string; engagementId: string; ticketDeltaPct: number; slaTier: SlaTier; fteImpact: number; createdAt: string; proposedBy: string }
export const changeProposals = createLocalList<ChangeProposal>("atlas-operate-change-proposals");

export function whatIfImpact(e: Engagement, wi: WhatIf) {
  const base = getOperateSeries(e);
  const next = getOperateSeries(e, wi);
  const avg = (s: typeof base) => s.reduce((a, x) => a + x.requiredFte, 0) / s.length;
  return { baseFte: r1(avg(base)), newFte: r1(avg(next)), deltaFte: r1(avg(next) - avg(base)), series: next };
}

/** Raises a pending change-management approval. Never changes allocations or the service scope. */
export function raiseChangeProposal(e: Engagement, wi: WhatIf, proposedBy: string): ChangeProposal {
  const impact = whatIfImpact(e, wi);
  const tier = wi.slaTier ?? ((e.serviceScope?.slaTier ?? "Silver") as SlaTier);
  const now = new Date().toISOString();
  const cp: ChangeProposal = { id: `CP-${Date.now()}`, engagementId: e.id, ticketDeltaPct: wi.ticketDeltaPct, slaTier: tier, fteImpact: impact.deltaFte, createdAt: now, proposedBy };
  changeProposals.set([cp, ...changeProposals.all()]);
  approvals.push({
    id: `apr-${cp.id}`, type: "Change proposal",
    subject: `${e.name} (${e.client}): tickets ${wi.ticketDeltaPct >= 0 ? "+" : ""}${wi.ticketDeltaPct}%, SLA ${tier}`,
    proposedBy, status: "pending", createdAt: now,
    rationale: `Operate demand model: average required FTE ${impact.baseFte} → ${impact.newFte} (${impact.deltaFte >= 0 ? "+" : ""}${impact.deltaFte}). Requires change-control approval before staffing or pricing changes.`,
  });
  auditEvents.push({ id: `aud-${cp.id}`, timestamp: now, agent: "Operate Demand Model", action: `Change proposal raised for ${e.id}`, dataAccessed: ["serviceScope.towers", "tickets.forecast", "allocations.booked"], outcome: `FTE impact ${impact.deltaFte}; pending approval`, humanOverride: false });
  return cp;
}

/* ------------------------------------------------------------ forecast accuracy backtest */

/**
 * Illustrative backtest over the 12-month ticket history: the operate model forecasts
 * each month from the prior 3 months; the old method assumes need = current bookings.
 * "Actual" need is the model applied to the month's actual tickets.
 */
export function getForecastAccuracy(country = "Singapore") {
  const rows = operateEngagements(country).map((e) => {
    let modelErr = 0, oldErr = 0, n = 0;
    for (const t of getServiceTowers(e)) {
      const prod = blendedProductivity(t.team, t.productivity) / SLA_EFFORT_FACTOR[t.slaTier];
      const min = COVERAGE_MIN_FTE[t.coverage];
      const change = t.changeCalendar.reduce((s, c) => s + c.effortFte, 0) / getRegionProfile().forecastWeeks;
      const need = (tickets: number) => Math.max(min, tickets / prod + change);
      const booked = t.team.reduce((s, id) => s + bookedFte(id, e.id, 0), 0);
      for (let m = 3; m < 12; m += 1) {
        // Unplanned incidents make actual need deviate from any ticket-based forecast.
        const noise = 1 + ((h(`${t.id}-${m}-noise`) % 21) - 10) / 100;
        const actual = need(t.ticketHistory[m]!.tickets * noise);
        const prev = t.ticketHistory.slice(m - 3, m).map((x) => x.tickets);
        const slope = (prev[2]! - prev[0]!) / 2;
        const model = need(prev[2]! + slope);
        modelErr += Math.abs(model - actual) / actual;
        oldErr += Math.abs(booked - actual) / actual;
        n += 1;
      }
    }
    return { engagement: e, modelMape: n ? Math.round((modelErr / n) * 1000) / 10 : 0, oldMape: n ? Math.round((oldErr / n) * 1000) / 10 : 0 };
  });
  const avg = (k: "modelMape" | "oldMape") => (rows.length ? r1(rows.reduce((s, r) => s + r[k], 0) / rows.length) : 0);
  return { rows, modelMape: avg("modelMape"), oldMape: avg("oldMape") };
}

/* ------------------------------------------------------------ capacity split */

export type DeliveryFilter = "all" | "project" | "operate";

/** Weekly utilisation split by delivery model, plus forecast demand per model, for one market. */
export function getDeliverySplit(country = "Singapore") {
  const pool = practitioners.filter((p) => p.country === country);
  const run = new Set(operateEngagements(country).map((e) => e.id));
  const opTowers = operateEngagements(country).map((e) => getOperateSeries(e));
  return weeks.slice(0, getRegionProfile().forecastWeeks).map((w, i) => {
    let cap = 0, proj = 0, op = 0;
    pool.forEach((p) => {
      if (p.onLeave.some((l) => i >= l.startWeek && i <= l.endWeek)) return;
      cap += fteOf(p);
      allocations.forEach((a) => {
        if (a.practitionerId !== p.id || i < a.startWeek || i > a.endWeek) return;
        const f = (a.percent / 100) * fteOf(p);
        if (run.has(a.engagementId)) op += f; else proj += f;
      });
    });
    const opRequired = opTowers.reduce((s, x) => s + (x[i]?.requiredFte ?? 0), 0);
    return {
      label: w.label,
      weekCommencing: w.weekCommencing, isoWeek: w.isoWeek, fyWeek: w.fyWeek,
      projectUtilPct: cap ? r1((proj / cap) * 100) : 0,
      operateUtilPct: cap ? r1((op / cap) * 100) : 0,
      projectBookedFte: r1(proj),
      operateBookedFte: r1(op),
      operateRequiredFte: r1(opRequired),
    };
  });
}
