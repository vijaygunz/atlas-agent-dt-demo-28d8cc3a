import { getRegionProfile } from '@/config/regions';
/**
 * Practitioner self-service extras: skills with verification basis, skill
 * submissions, an Atlas-drafted profile update, YTD utilisation vs grade KPI,
 * time breakdown and next-4-weeks plan. Derived deterministically from seed
 * data; submissions are browser-local and never change the roster record.
 */
import { WINDOW_WEEKS, weekAt } from "./calendar";
import { createLocalList } from "./local-store";
import { getSelfUtilisationSeries } from "./practitioner-self";
import { getOpenDemand } from "./resource-manager";
import { matchScore } from "./role-fill";
import { allocations, auditEvents, engagements } from "./seed";
import { getAllocatedPercent, isOnLeave } from "./selectors";
import type { Grade, Practitioner } from "./types";
import { assertRmAction } from './rm-viewing';

/** Billable utilisation KPI per grade (demo planning values). */
export const GRADE_KPI: Record<Grade, number> = {
  Analyst: 80,
  Consultant: 80,
  "Senior Consultant": 78,
  Manager: 72,
  "Senior Manager": 65,
  Director: 55,
};

function hash(s: string): number {
  let h = 0;
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 9973;
  return h;
}

export type SkillLevel = "Basic" | "Intermediate" | "Advanced" | "Expert";
export const SKILL_LEVELS: SkillLevel[] = ["Basic", "Intermediate", "Advanced", "Expert"];

export interface SkillRow {
  skill: string;
  level: SkillLevel;
  lastUsed: string;
  basis: "Verified by engagement leader" | "Self-declared";
}

export function getMySkills(p: Practitioner): SkillRow[] {
  const latest = allocations
    .filter((a) => a.practitionerId === p.id)
    .map((a) => engagements.find((e) => e.id === a.engagementId)?.name)
    .filter(Boolean) as string[];
  return p.skills.map((skill, i) => {
    const h = hash(p.id + skill);
    return {
      skill,
      level: SKILL_LEVELS[Math.min(3, 1 + (h % 3))]!,
      lastUsed: latest[i % Math.max(1, latest.length)] ?? `${1 + (h % 10)} months ago`,
      basis: h % 4 === 0 ? "Self-declared" : "Verified by engagement leader",
    };
  });
}

/** Best-matching open role for the person — used as "my proposed placement". */
export function getPlacementMatch(p: Practitioner) {
  const best = getOpenDemand()
    .filter((d) => d.opportunity.country === p.country)
    .map((d) => ({ d, match: matchScore(p, d) }))
    .sort((a, b) => b.match - a.match)[0];
  if (!best) return null;
  return {
    demand: best.d,
    match: best.match,
    have: best.d.skills.filter((s) => p.skills.includes(s)),
    missing: best.d.skills.filter((s) => !p.skills.includes(s)),
  };
}

/* ------------------------------------------------ skill submissions */

export interface SkillSubmission {
  id: string;
  practitionerId: string;
  skill: string;
  level: SkillLevel;
  evidence: string;
  raisedAt: string;
  state: "pending" | "verified" | "declined";
  kind: "skill" | "profile-update";
}

const subs = createLocalList<SkillSubmission>("atlas-skill-submissions");
export const useSkillSubmissionsVersion = subs.useVersion;

export function getSkillSubmissions(practitionerId?: string): SkillSubmission[] {
  return subs.all().filter((s) => !practitionerId || s.practitionerId === practitionerId);
}

export function submitSkill(
  practitionerId: string,
  skill: string,
  level: SkillLevel,
  evidence: string,
  kind: SkillSubmission["kind"] = "skill",
): string | null {
  if (!skill.trim()) return "Name the skill.";
  if (!evidence.trim()) return "Evidence is required.";
  const s: SkillSubmission = {
    id: `SK-${subs.all().length + 201}`,
    practitionerId,
    skill: skill.trim().slice(0, 60),
    level,
    evidence: evidence.trim().slice(0, 400),
    raisedAt: new Date().toISOString(),
    state: "pending",
    kind,
  };
  subs.set([s, ...subs.all()]);
  auditEvents.push({
    id: `aud-${s.id}`,
    timestamp: s.raisedAt,
    agent: "Practitioner",
    action: kind === "skill" ? `Skill ${s.skill} (${level}) submitted for verification by ${practitionerId}` : `Atlas-drafted profile update confirmed by ${practitionerId}`,
    dataAccessed: ["practitioner.skills"],
    outcome: "Sent to Resource Manager for verification — profile unchanged until verified",
    humanOverride: false,
  });
  return null;
}

export function decideSkill(id: string, verify: boolean, by: string) {
  assertRmAction(subs.all().find(s => s.id === id)?.practitionerId);
  subs.set(subs.all().map((s) => (s.id === id ? { ...s, state: verify ? "verified" : "declined" } : s)));
  auditEvents.push({
    id: `aud-${id}-${Date.now()}`,
    timestamp: new Date().toISOString(),
    agent: by,
    action: `Skill submission ${id} ${verify ? "verified" : "declined"}`,
    dataAccessed: ["skill_submission"],
    outcome: verify ? "Verified — queued for the profile system update" : "Declined — profile unchanged",
    humanOverride: true,
  });
}

/** The Atlas-drafted profile update: the most recent engagement as new experience. */
export function getDraftedProfileUpdate(p: Practitioner): { engagement: string; text: string } | null {
  const a = allocations
    .filter((x) => x.practitionerId === p.id && x.status === "confirmed")
    .sort((x, y) => y.endWeek - x.endWeek)[0];
  const e = a ? engagements.find((x) => x.id === a.engagementId) : undefined;
  if (!e) return null;
  return {
    engagement: e.name,
    text: `${p.grade} on ${e.name} (${e.client}, ${e.industry}) — ${p.skillSet} work using ${p.skills.slice(0, 3).join(", ")}.`,
  };
}

/* ---------------------------------------------- utilisation & time */

export interface MonthPoint {
  month: string;
  pct: number;
  forecast: boolean;
}

export function getMonthlyUtilisation(p: Practitioner): MonthPoint[] {
  const series = getSelfUtilisationSeries(p);
  const groups = new Map<string, { sum: number; n: number; forecast: boolean }>();
  series.forEach((s, i) => {
    const key = s.forecast ? `F${Math.floor((i - series.findIndex((x) => x.forecast)) / 4.33)}` : s.label.split(" ")[0]!;
    const g = groups.get(key) ?? { sum: 0, n: 0, forecast: s.forecast };
    g.sum += s.pct;
    g.n += 1;
    groups.set(key, g);
  });
  const now = new Date();
  return [...groups.entries()].map(([k, g]) => ({
    month: k.startsWith("F")
      ? new Date(now.getFullYear(), now.getMonth() + Number(k.slice(1)), 1).toLocaleString("en", { month: "short" }) + " (f)"
      : k,
    pct: Math.round(g.sum / g.n),
    forecast: g.forecast,
  }));
}

/** Year-to-date utilisation estimate from the person's history series. */
export function getYtdUtilisation(p: Practitioner): number {
  const past = getSelfUtilisationSeries(p).filter((s) => !s.forecast);
  const now = new Date();
  const weeksYtd = Math.max(1, Math.min(past.length, Math.round((now.getTime() - new Date(now.getFullYear(), 0, 1).getTime()) / 6.048e8)));
  const ytd = past.slice(-weeksYtd);
  return Math.round(ytd.reduce((s, x) => s + x.pct, 0) / ytd.length);
}

export function getTimeBreakdown(p: Practitioner): { label: string; pct: number }[] {
  const client = getYtdUtilisation(p);
  const h = hash(p.id);
  const learning = 4 + (h % 4);
  const bd = 3 + (h % 5);
  const leave = 8;
  const unalloc = Math.max(0, 100 - client - learning - bd - leave);
  return [
    { label: "Client", pct: client },
    { label: "Learning", pct: learning },
    { label: "Business development", pct: bd },
    { label: "Leave", pct: leave },
    { label: "Unallocated", pct: unalloc },
  ];
}

export function getScorecard(p: Practitioner) {
  const ytd = getYtdUtilisation(p);
  const kpi = GRADE_KPI[p.grade];
  const fwd = Array.from({ length: getRegionProfile().forecastWeeks }, (_, w) => getAllocatedPercent(p.id, w));
  const forecast = Math.round(fwd.reduce((s, v) => s + v, 0) / fwd.length);
  const learningDays = 3 + (hash(p.id) % 6);
  return [
    { label: "Utilisation YTD", value: `${ytd}%`, target: `${kpi}%`, ok: ytd >= kpi },
    { label: "Forecast next 13 weeks", value: `${forecast}%`, target: `${kpi}%`, ok: forecast >= kpi },
    { label: "Learning days YTD", value: `${learningDays}`, target: "5", ok: learningDays >= 5 },
  ];
}

export function getNextFourWeeks(p: Practitioner) {
  return Array.from({ length: 4 }, (_, w) => {
    if (isOnLeave(p, w)) return { ...weekAt(w), week: w, items: ["Annual leave · 5 days"] };
    const items = allocations
      .filter((a) => a.practitionerId === p.id && w >= a.startWeek && w <= a.endWeek)
      .map((a) => {
        const e = engagements.find((x) => x.id === a.engagementId);
        return `${e?.name ?? a.engagementId} · ${Math.round((a.percent / 100) * 5 * 10) / 10} days${a.status === "confirmed" ? "" : " (soft-booked)"}`;
      });
    return { ...weekAt(w), week: w, items: items.length ? items : ["Unallocated"] };
  });
}
