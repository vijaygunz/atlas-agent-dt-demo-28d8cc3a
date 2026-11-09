import { getRegionProfile, countryInRegion } from '@/config/regions';
/**
 * Engagement Manager (Marcus Tan) portfolio views.
 * Composes allocations, economics and a small hand-authored open-role plan;
 * actions only create requests or approvals — never allocations.
 */
import { useSyncExternalStore } from "react";

import { WINDOW_WEEKS, weeks, weekAt } from "./calendar";
import { getEngagementEconomics, marginImpact } from "./economics";
import { MARCUS_TAN_ID } from "./firm-pool";
import { getPortfolio } from "./profile";
import { allocations, auditEvents, practitioners } from "./seed";
import type { Engagement, Grade, Practitioner } from "./types";

export type Rag = "green" | "amber" | "red";

export interface OpenRole {
  id: string;
  engagementId: string;
  grade: Grade;
  skill: string;
  startWeek: number;
  endWeek: number;
  percent: number;
  /** Cost premium when the role can only be sourced cross-border (e.g. AU secondee). */
  costMultiplier?: number;
  sourcingNote?: string;
}

/** Unfilled roles per client — planning data for the demo portfolio. */
const ROLE_PLAN: Record<string, Array<Omit<OpenRole, "id" | "engagementId">>> = {
  "Bank A": [
    { grade: "Senior Consultant", skill: "MuleSoft", startWeek: 3, endWeek: 12, percent: 100 },
    { grade: "Consultant", skill: "Kafka", startWeek: 5, endWeek: 12, percent: 100 },
  ],
  "Insurer D": [
    { grade: "Senior Manager", skill: "SLA Management", startWeek: 2, endWeek: 12, percent: 100, costMultiplier: 1.6, sourcingNote: "only available as an Australia secondee at a 60% rate premium" },
    { grade: "Analyst", skill: "ServiceNow", startWeek: 1, endWeek: 8, percent: 100 },
  ],
  "Statutory Board B": [
    { grade: "Senior Consultant", skill: "Databricks", startWeek: 4, endWeek: 12, percent: 100 },
    { grade: "Consultant", skill: "MuleSoft", startWeek: 4, endWeek: 10, percent: 50 },
  ],
  "Telco C": [
    { grade: "Senior Consultant", skill: "Databricks", startWeek: 4, endWeek: 12, percent: 100 },
    { grade: "Analyst", skill: "Run Operations", startWeek: 1, endWeek: 12, percent: 100 },
  ],
  "Retailer E": [
    { grade: "Manager", skill: "Oracle Fusion", startWeek: 0, endWeek: 12, percent: 100 },
    { grade: "Senior Consultant", skill: "MuleSoft", startWeek: 3, endWeek: 9, percent: 100 },
  ],
};

/** Operate coverage register: skills the run service depends on. */
const COVERAGE_KEYS: Record<string, string[]> = {
  "Telco C": ["SAP PI"],
  "Insurer D": ["ServiceNow", "Incident Management"],
  "Statutory Board B": ["Databricks"],
};

const SCARCE = new Set(["MuleSoft", "Databricks", "SAP PI", "Oracle Fusion", "Kafka"]);

export const EM_ID = MARCUS_TAN_ID;
export const HORIZON = getRegionProfile('AP').forecastWeeks;
const pById = new Map<string, Practitioner>();
function person(id: string) {
  if (!pById.size) practitioners.forEach((p) => pById.set(p.id, p));
  return pById.get(id) ?? practitioners.find((p) => p.id === id);
}

export function getEmEngagements(): Engagement[] {
  // Planner-only scenario fixtures (ENG-SCENARIO-1…5) duplicate client names and stay out of the portfolio.
  return getPortfolio(EM_ID).filter(e=>countryInRegion(e.country)&&!/^ENG-SCENARIO-\d+$/.test(e.id))
    .sort((a,b)=>a.client.localeCompare(b.client)||a.name.localeCompare(b.name));
}

export function isEmEngagement(id: string): boolean {
  return getEmEngagements().some((e) => e.id === id);
}

export function getOpenRoles(e: Engagement): OpenRole[] {
  if(e.id.endsWith('-SUPPORT'))return [];
  return (ROLE_PLAN[e.client] ?? []).map((r, i) => ({ ...r, id: `OR-${e.id}-${i + 1}`, engagementId: e.id }));
}

function teamAllocs(e: Engagement) {
  return allocations.filter((a) => a.engagementId === e.id);
}

function liveAt(e: Engagement, w: number) {
  return teamAllocs(e).filter((a) => a.startWeek <= w && a.endWeek >= w);
}

export function weekLabel(w: number): string {
  return weekAt(w).label;
}

/* ---------------------------------------------------------------- roll-offs */

export interface RollOff {
  engagementId: string;
  week: number;
  people: Practitioner[];
}

/** People whose allocation ends before the 13-week horizon while the engagement continues. */
export function getRollOffs(e: Engagement): RollOff[] {
  const byWeek = new Map<number, Practitioner[]>();
  for (const a of teamAllocs(e)) {
    if (a.endWeek < 0 || a.endWeek >= getRegionProfile().forecastWeeks - 1) continue;
    const p = person(a.practitionerId);
    if (!p) continue;
    const list = byWeek.get(a.endWeek) ?? [];
    if (!list.some((x) => x.id === p.id)) list.push(p);
    byWeek.set(a.endWeek, list);
  }
  return [...byWeek.entries()].sort((a, b) => a[0] - b[0]).map(([week, people]) => ({ engagementId: e.id, week, people }));
}

/* ---------------------------------------------------------------- coverage */

export interface CoverageEntry { engagementId: string; skill: string; holders: Practitioner[] }

export function getCoverage(e: Engagement): CoverageEntry[] {
  const team = [...new Set(liveAt(e, 0).map((a) => a.practitionerId))].map(person).filter(Boolean) as Practitioner[];
  return (COVERAGE_KEYS[e.client] ?? []).map((skill) => ({
    engagementId: e.id,
    skill,
    // SAP PI is recorded on the run-service coverage register, not the skills roster.
    holders: skill === "SAP PI" ? team.slice(0, 1) : team.filter((p) => p.skills.includes(skill)),
  }));
}

/* ---------------------------------------------------------------- demand */

export interface DemandWeek {
  weekCommencing: string;
  isoWeek: number;
  fyWeek: number;
  week: number;
  label: string;
  [key: string]: number | string;
}

/** Required FTE by week, split confirmed (allocated) vs unfilled (open roles). */
export function getDemandSeries(mode: "engagement" | "grade"): { rows: DemandWeek[]; keys: string[] } {
  const engs = getEmEngagements();
  const keys = new Set<string>();
  const rows: DemandWeek[] = [];
  for (let w = 0; w < getRegionProfile().forecastWeeks; w += 1) {
    const row: DemandWeek = { ...weekAt(w), week: w, label: weekLabel(w) };
    for (const e of engs) {
      for (const a of liveAt(e, w)) {
        const p = person(a.practitionerId);
        const k = mode === "engagement" ? e.client : (p?.grade ?? "Unknown");
        keys.add(k);
        row[`${k}`] = Math.round((((row[k] as number) ?? 0) + a.percent / 100) * 10) / 10;
      }
      for (const r of getOpenRoles(e)) {
        if (r.startWeek > w || r.endWeek < w) continue;
        const k = mode === "engagement" ? e.client : r.grade;
        keys.add(k);
        row[`${k}__u`] = Math.round((((row[`${k}__u`] as number) ?? 0) + r.percent / 100) * 10) / 10;
      }
    }
    rows.push(row);
  }
  return { rows, keys: [...keys] };
}

export interface SkillCollision {
  skill: string;
  weeks: number[];
  engagements: Engagement[];
  suggestion: string;
}

/** Weeks where 2+ engagements need the same scarce skill at once. */
export function getSkillCollisions(): SkillCollision[] {
  const engs = getEmEngagements();
  const bySkill = new Map<string, Map<number, Set<string>>>();
  for (const e of engs) {
    for (const r of getOpenRoles(e)) {
      if (!SCARCE.has(r.skill)) continue;
      const m = bySkill.get(r.skill) ?? new Map<number, Set<string>>();
      for (let w = r.startWeek; w <= r.endWeek && w < getRegionProfile().forecastWeeks; w += 1) {
        const s = m.get(w) ?? new Set<string>();
        s.add(e.id);
        m.set(w, s);
      }
      bySkill.set(r.skill, m);
    }
  }
  const out: SkillCollision[] = [];
  for (const [skill, m] of bySkill) {
    const clash = [...m.entries()].filter(([, s]) => s.size >= 2);
    if (!clash.length) continue;
    const ids = new Set(clash.flatMap(([, s]) => [...s]));
    const list = engs.filter((e) => ids.has(e.id));
    const wks = clash.map(([w]) => w).sort((a, b) => a - b);
    const roles = list.flatMap((e) => getOpenRoles(e).filter((r) => r.skill === skill));
    const anyPart = roles.some((r) => r.percent < 100);
    const latest = [...roles].sort((a, b) => b.startWeek - a.startWeek)[0]!;
    const latestEng = list.find((e) => e.id === latest.engagementId)!;
    out.push({
      skill,
      weeks: wks,
      engagements: list,
      suggestion: anyPart
        ? `Share one ${skill} specialist across ${list.map((e) => e.client).join(" and ")} — at least one need is part-time.`
        : `Sequence the work: start ${latestEng.client}'s ${skill} role after week ${wks[wks.length - 1]! + 1}, or share one specialist across ${list.length} engagements.`,
    });
  }
  return out.sort((a, b) => b.engagements.length - a.engagements.length || b.weeks.length - a.weeks.length);
}

/* ---------------------------------------------------------------- portfolio */

export interface PortfolioLine {
  engagement: Engagement;
  phase: string;
  teamSize: number;
  openRoles: number;
  rag: { staffing: Rag; margin: Rag; schedule: Rag };
  nextRollOff: string;
  projectedMarginPct: number;
  soldMarginPct: number;
  floorPct: number;
  weeklyCostSgd: number;
  fteNow: number;
}

function phaseOf(e: Engagement): string {
  if (e.deliveryModel === "operate") return "Run";
  const today = new Date(weeks[0]?.startDate ?? Date.now()).getTime();
  const s = new Date(e.startDate).getTime();
  const end = new Date(e.endDate).getTime();
  const f = end > s ? (today - s) / (end - s) : 0.5;
  const base = f < 0.15 ? "Mobilise" : f > 0.85 ? "Close" : "Deliver";
  return e.deliveryModel === "hybrid" ? `${base} · build & run` : base;
}

function staffingGap(e: Engagement, upTo = 6): number {
  let req = 0;
  let unfilled = 0;
  for (let w = 0; w < upTo; w += 1) {
    const conf = liveAt(e, w).reduce((s, a) => s + a.percent / 100, 0);
    const open = getOpenRoles(e).filter((r) => r.startWeek <= w && r.endWeek >= w).reduce((s, r) => s + r.percent / 100, 0);
    req += conf + open;
    unfilled += open;
  }
  return req ? unfilled / req : 0;
}

export function getPortfolioLines(): PortfolioLine[] {
  void versionSnapshot();
  return getEmEngagements().map((e) => {
    const eco = getEngagementEconomics(e.id)!;
    const live = liveAt(e, 0);
    const gap = staffingGap(e);
    const rolls = getRollOffs(e).filter((r) => r.week < 6 && !hasAction(`roll-${e.id}-${r.week}`));
    const soonRoles = getOpenRoles(e).filter((r) => r.startWeek <= 2 && !hasAction(`role-${r.id}`));
    const sched = rolls.length + soonRoles.length;
    const next = getRollOffs(e)[0];
    return {
      engagement: e,
      phase: phaseOf(e),
      teamSize: new Set(live.map((a) => a.practitionerId)).size,
      openRoles: getOpenRoles(e).length,
      rag: {
        staffing: gap < 0.1 ? "green" : gap < 0.25 ? "amber" : "red",
        margin: eco.projectedMarginPct >= eco.soldMarginPct - 1 ? "green" : eco.projectedMarginPct >= eco.floorPct ? "amber" : "red",
        schedule: sched === 0 ? "green" : sched === 1 ? "amber" : "red",
      },
      nextRollOff: next ? `Week ${next.week + 1} · ${next.people.length} ${next.people.length === 1 ? "person" : "people"}` : "None in 13 weeks",
      projectedMarginPct: eco.projectedMarginPct,
      soldMarginPct: eco.soldMarginPct,
      floorPct: eco.floorPct,
      weeklyCostSgd: eco.weeklyCostSgd,
      fteNow: Math.round(live.reduce((s, a) => s + a.percent / 100, 0) * 10) / 10,
    };
  });
}

export interface EmKpis {
  teamSize: number;
  openRoles: number;
  atRisk6w: number;
  blendedMarginPct: number;
  blendedSoldPct: number;
  chargeabilityPct: number;
}

export function getEmKpis(): EmKpis {
  const lines = getPortfolioLines();
  const engs = lines.map((l) => l.engagement);
  const people = new Set(engs.flatMap((e) => liveAt(e, 0).map((a) => a.practitionerId)));
  const weight = lines.reduce((s, l) => s + Math.max(l.weeklyCostSgd, 1), 0);
  const blended = lines.reduce((s, l) => s + l.projectedMarginPct * Math.max(l.weeklyCostSgd, 1), 0) / weight;
  const sold = lines.reduce((s, l) => s + l.soldMarginPct * Math.max(l.weeklyCostSgd, 1), 0) / weight;
  const atRisk =
    engs.reduce((s, e) => s + getOpenRoles(e).filter((r) => r.startWeek <= 5).length, 0) +
    engs.reduce((s, e) => s + getRollOffs(e).filter((r) => r.week <= 5).reduce((n, r) => n + r.people.length, 0), 0);
  const fte = lines.reduce((s, l) => s + l.fteNow, 0);
  return {
    teamSize: people.size,
    openRoles: lines.reduce((s, l) => s + l.openRoles, 0),
    atRisk6w: atRisk,
    blendedMarginPct: Math.round(blended * 10) / 10,
    blendedSoldPct: Math.round(sold * 10) / 10,
    chargeabilityPct: people.size ? Math.round((fte / people.size) * 100) : 0,
  };
}

/* ---------------------------------------------------------------- risks */

export type RiskActionKind = "request" | "approval";

export interface StaffingRisk {
  id: string;
  engagement: Engagement;
  severity: number; // higher = worse
  title: string;
  why: string;
  action: { kind: RiskActionKind; label: string };
}

export function getStaffingRisks(): StaffingRisk[] {
  const out: StaffingRisk[] = [];
  for (const e of getEmEngagements()) {
    for (const r of getRollOffs(e)) {
      if (r.people.length < 2 && r.week > 3) continue;
      const n = r.people.length;
      out.push({
        id: `roll-${e.id}-${r.week}`,
        engagement: e,
        severity: 60 + n * 10 - r.week * 2,
        title: `${n} ${n === 1 ? "key person rolls" : "key people roll"} off ${e.client} in week ${r.week + 1} with no handover planned`,
        why: `Their allocations end in week ${r.week + 1} while ${e.name} continues to ${e.endDate}. No handover or backfill request exists yet.`,
        action: { kind: "request", label: "Request handover cover" },
      });
    }
    for (const c of getCoverage(e)) {
      if (c.holders.length > 1) continue;
      const pod = e.deliveryModel === "operate" ? "operate pod" : "team";
      out.push({
        id: `cov-${e.id}-${c.skill}`,
        engagement: e,
        severity: c.holders.length === 0 ? 85 : 75,
        title:
          c.holders.length === 0
            ? `${e.client} ${pod} has nobody covering ${c.skill}`
            : `${e.client} ${pod} has a single person covering ${c.skill}`,
        why: `${c.skill} is on the coverage register for ${e.name}. Leave or sickness would leave the service uncovered.`,
        action: { kind: "request", label: `Request a second ${c.skill} practitioner` },
      });
    }
    const eco = getEngagementEconomics(e.id)!;
    for (const role of getOpenRoles(e)) {
      const weeksLen = role.endWeek - role.startWeek + 1;
      const impact = marginImpact(eco, role.grade, weeksLen, role.percent * (role.costMultiplier ?? 1));
      if (impact.breachesFloor) {
        out.push({
          id: `margin-${role.id}`,
          engagement: e,
          severity: 80,
          title: `${e.client} margin falls below floor if the requested ${role.grade} is confirmed`,
          why: `Projected margin moves from ${eco.projectedMarginPct}% to ${impact.projectedMarginPct}% against a ${eco.floorPct}% floor (${weeksLen} weeks at ${role.percent}%${role.sourcingNote ? `, ${role.sourcingNote}` : ""}).`,
          action: { kind: "approval", label: "Raise margin-floor exception" },
        });
      } else if (role.startWeek <= 3) {
        out.push({
          id: `role-${role.id}`,
          engagement: e,
          severity: 55 - role.startWeek * 3,
          title: `${e.client} needs ${/^[AEIOU]/.test(role.grade) ? "an" : "a"} ${role.grade} (${role.skill}) from week ${role.startWeek + 1} and nobody is proposed`,
          why: `The role is unfilled and starts within ${role.startWeek + 1} week${role.startWeek ? "s" : ""}.`,
          action: { kind: "request", label: "Send staffing request" },
        });
      }
    }
  }
  return out.sort((a, b) => b.severity - a.severity);
}

/* ---------------------------------------------------------------- health */

export interface HealthScore {
  engagement: Engagement;
  axes: { axis: string; score: number; placeholder?: boolean }[];
  trend: { label: string; coverage: number; fte: number }[];
}

function hash(s: string) {
  let x = 7;
  for (const c of s) x = (x * 31 + c.charCodeAt(0)) % 10007;
  return x;
}

export function getHealth(): HealthScore[] {
  return getEmEngagements().map((e) => {
    const eco = getEngagementEconomics(e.id)!;
    const trend = Array.from({ length: getRegionProfile().forecastWeeks }, (_, w) => {
      const conf = liveAt(e, w).reduce((s, a) => s + a.percent / 100, 0);
      const open = getOpenRoles(e).filter((r) => r.startWeek <= w && r.endWeek >= w).reduce((s, r) => s + r.percent / 100, 0);
      return { label: weekLabel(w), coverage: conf + open ? Math.round((conf / (conf + open)) * 100) : 100, fte: Math.round(conf * 10) / 10 };
    });
    const coverage = Math.round(trend.reduce((s, t) => s + t.coverage, 0) / trend.length);
    const single = getCoverage(e).filter((c) => c.holders.length <= 1).length;
    const rolls = getRollOffs(e).filter((r) => r.week < 6).length;
    const keyPerson = Math.max(0, 100 - single * 30 - rolls * 15);
    const span = Math.max(eco.soldMarginPct - eco.floorPct, 1);
    const margin = Math.max(0, Math.min(100, Math.round(50 + ((eco.projectedMarginPct - eco.floorPct) / span) * 50)));
    const team = [...new Set(liveAt(e, 0).map((a) => a.practitionerId))];
    const over = team.filter((id) =>
      allocations.filter((a) => a.practitionerId === id && a.startWeek <= 0 && a.endWeek >= 0).reduce((s, a) => s + a.percent, 0) > 100,
    ).length;
    const overtime = team.length ? Math.round(100 - (over / team.length) * 100) : 100;
    return {
      engagement: e,
      axes: [
        { axis: "Staffing coverage", score: coverage },
        { axis: "Key-person risk", score: keyPerson },
        { axis: "Margin", score: margin },
        { axis: "Overtime", score: overtime },
        { axis: "Sentiment", score: 60 + (hash(e.id) % 26), placeholder: true },
      ],
      trend,
    };
  });
}

/* ---------------------------------------------------------------- actions store */

export interface EmRequest { id: string; riskId?: string; engagementId: string; text: string; createdAt: string }
export type EmApprovalStatus = "pending" | "approved" | "declined" | "awaiting-partner";
export interface EmApproval {
  id: string;
  riskId?: string;
  engagementId: string;
  title: string;
  detail: string;
  status: EmApprovalStatus;
  /** "em" = within Marcus's authority; "partner" = routed to the Client Partner. */
  authority: "em" | "partner";
  rationale?: string;
  decidedAt?: string;
}

const KEY = "atlas-em-actions-v1";
let requests: EmRequest[] = [];
let raised: EmApproval[] = [];
let decisions: Record<string, { status: EmApprovalStatus; rationale: string; decidedAt: string }> = {};
let loaded = false;
let version = 0;
const listeners = new Set<() => void>();

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const s = JSON.parse(window.localStorage.getItem(KEY) ?? "{}");
    requests = s.requests ?? [];
    raised = s.raised ?? [];
    decisions = s.decisions ?? {};
  } catch {
    /* ignore */
  }
}
function emit() {
  version += 1;
  if (typeof window !== "undefined") window.localStorage.setItem(KEY, JSON.stringify({ requests, raised, decisions }));
  listeners.forEach((l) => l());
}
function subscribe(cb: () => void) {
  load();
  listeners.add(cb);
  return () => listeners.delete(cb);
}
export function useEmVersion(): number {
  return useSyncExternalStore(subscribe, () => version, () => 0);
}
function versionSnapshot() {
  load();
  return version;
}

export function hasAction(riskId: string): boolean {
  load();
  return requests.some((r) => r.riskId === riskId) || raised.some((a) => a.riskId === riskId);
}

function audit(action: string, outcome: string, data: string[]) {
  auditEvents.push({
    id: `aud-em-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    timestamp: new Date().toISOString(),
    agent: "Engagement Manager",
    action,
    dataAccessed: data,
    outcome,
    humanOverride: false,
  });
}

export function actOnRisk(risk: StaffingRisk) {
  load();
  if (hasAction(risk.id)) return;
  const now = new Date().toISOString();
  if (risk.action.kind === "request") {
    requests.unshift({ id: `EMR-${Date.now()}`, riskId: risk.id, engagementId: risk.engagement.id, text: `${risk.action.label}: ${risk.title}`, createdAt: now });
    audit(`Request sent to Resource Manager for ${risk.engagement.name}`, risk.action.label, ["engagement.team", "allocation.dates"]);
  } else {
    raised.unshift({
      id: `EMA-${Date.now()}`,
      riskId: risk.id,
      engagementId: risk.engagement.id,
      title: risk.title,
      detail: risk.why,
      status: "awaiting-partner",
      authority: "partner",
    });
    audit(`Margin-floor exception raised on ${risk.engagement.name}`, "Routed to Client Partner — outside Engagement Manager authority", ["engagement.margin", "rate.card"]);
  }
  emit();
}

export function getEmRequests(): EmRequest[] {
  load();
  return requests;
}

/** Seeded in-portfolio approvals Marcus can decide himself. */
function seededApprovals(): EmApproval[] {
  const out: EmApproval[] = [];
  for (const e of getEmEngagements()) {
    const a = liveAt(e, 0)[0];
    const p = a ? person(a.practitionerId) : undefined;
    if (!a || !p) continue;
    const kind = hash(e.id) % 3;
    out.push({
      id: `EMA-seed-${e.id}`,
      engagementId: e.id,
      title:
        kind === 0
          ? `Extend ${p.name} on ${e.name} by 4 weeks`
          : kind === 1
            ? `Confirm ${p.name}'s booking on ${e.name}`
            : `Approve 2 weeks of extra hours for ${p.name} on ${e.name}`,
      detail: `Requested by the Project Manager (${e.projectManager}). Within the engagement's sold budget and margin floor.`,
      status: "pending",
      authority: "em",
    });
  }
  return out;
}

export function getEmApprovals(): EmApproval[] {
  load();
  const allowed = new Set(getEmEngagements().map((e) => e.id));
  return [...raised, ...seededApprovals()]
    .filter((a) => allowed.has(a.engagementId))
    .map((a) => (decisions[a.id] ? { ...a, ...decisions[a.id] } : a));
}

export function decideEmApproval(id: string, status: "approved" | "declined", rationale: string) {
  load();
  const item = getEmApprovals().find((a) => a.id === id);
  if (!item || item.authority !== "em" || !rationale.trim()) return false;
  decisions[id] = { status, rationale: rationale.trim(), decidedAt: new Date().toISOString() };
  audit(`${status === "approved" ? "Approved" : "Declined"}: ${item.title}`, `Rationale: ${rationale.trim()}`, ["approval", "engagement.team"]);
  emit();
  return true;
}
