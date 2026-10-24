/**
 * Coach (Aisha Rahman) views. Read-only compositions of profile, allocation,
 * utilisation and opportunity data. Recommendations create approval records
 * for the Offering Lead; nothing here assigns anyone or contacts a practitioner.
 */
import { useSyncExternalStore } from "react";

import { WINDOW_WEEKS, weeks } from "./calendar";
import { getNextMoves, type NextMove } from "./people-page";
import { getProfile, type Profile } from "./profile";
import { getSelfUtilisationSeries } from "./practitioner-self";
import { allocations, approvals, auditEvents, engagements, practitioners } from "./seed";
import { DEMO_PRACTITIONER_ID } from "./session";
import { GRADES, type Practitioner } from "./types";

export const COACH_NAME = "Aisha Rahman";
const TODAY = new Date(weeks[0]?.startDate ?? "2026-10-26");

function hash(s: string) {
  let x = 11;
  for (const c of s) x = (x * 31 + c.charCodeAt(0)) % 100003;
  return x;
}

let picked: string[] | null = null;

/** 8 Singapore coachees: one per grade with distinct capabilities, plus two more. */
function pickCoachees(): string[] {
  if (picked) return picked;
  const pool = practitioners
    .filter((p) => p.country === "Singapore" && p.id !== DEMO_PRACTITIONER_ID)
    .sort((a, b) => hash(a.id) - hash(b.id));
  // Prefer people with something worth raising, so the demo shows each flag type.
  const flagsOf = (p: Practitioner) => getCoacheeCard(p).flags;
  const scored = pool.slice(0, 80).map((p) => ({ p, f: flagsOf(p) }));
  const out: Practitioner[] = [];
  const caps = new Set<string>();
  const seen = new Set<string>();
  const take = (p: Practitioner, f: string[]) => {
    out.push(p);
    caps.add(p.capability);
    f.forEach((x) => seen.add(x));
  };
  for (const flag of ["high-util-6w", "cert-expiring", "same-client-18m"]) {
    const c = scored.find((x) => x.f.includes(flag as CoachFlag) && !out.includes(x.p) && !caps.has(x.p.capability));
    if (c) take(c.p, c.f);
  }
  for (const g of GRADES) {
    if (out.length >= 8) break;
    if (out.some((x) => x.grade === g)) continue;
    const c = scored.find((x) => x.p.grade === g && !out.includes(x.p) && !caps.has(x.p.capability)) ?? scored.find((x) => x.p.grade === g && !out.includes(x.p));
    if (c) take(c.p, c.f);
  }
  for (const c of scored) {
    if (out.length >= 8) break;
    if (!out.includes(c.p)) take(c.p, c.f);
  }
  picked = out.slice(0, 8).map((p) => p.id);
  return picked;
}

/** Re-applied on every read so hydrated records keep their coach. */
export function getCoachPractitioners(): Practitioner[] {
  const ids = pickCoachees();
  return ids
    .map((id) => practitioners.find((p) => p.id === id))
    .filter((p): p is Practitioner => !!p)
    .map((p) => {
      p.careerCoach = COACH_NAME;
      return p;
    });
}

export function coachProfile(id: string): Profile | undefined {
  return getProfile(id, COACH_NAME);
}

/* ---------------------------------------------------------------- cards */

export type CoachFlag = "same-client-18m" | "high-util-6w" | "cert-expiring" | "bench-heavy";
export const FLAG_LABEL: Record<CoachFlag, string> = {
  "same-client-18m": "On same client 18+ months",
  "high-util-6w": "Utilisation above 95% for 6 weeks",
  "cert-expiring": "Certification expiring",
  "bench-heavy": "10+ bench days this quarter",
};

export interface CoacheeCard {
  practitioner: Practitioner;
  engagementName: string | null;
  client: string | null;
  role: string;
  series: { label: string; pct: number; forecast: boolean }[];
  monthsOnEngagement: number;
  monthsOnClient: number;
  rollOff: string | null;
  benchDaysQuarter: number;
  flags: CoachFlag[];
  expiringCerts: string[];
}

function monthsBetween(a: Date, b: Date) {
  return Math.max(0, Math.round((b.getTime() - a.getTime()) / (30.4 * 86400000)));
}

export function getCoacheeCard(p: Practitioner): CoacheeCard {
  const prof = coachProfile(p.id)!;
  const full = getSelfUtilisationSeries(p);
  const past = full.filter((s) => !s.forecast).slice(-13);
  const fwd = full.filter((s) => s.forecast).slice(0, 13);
  const live = allocations.filter((a) => a.practitionerId === p.id && a.startWeek <= 0 && a.endWeek >= 0).sort((a, b) => b.percent - a.percent);
  const main = live[0];
  const eng = main ? engagements.find((e) => e.id === main.engagementId) : undefined;
  // Tenure on the current engagement is not stored; derive a stable value from the IDs.
  const monthsOnEngagement = eng ? 2 + (hash(`${p.id}-${eng.id}`) % 21) : 0;
  const sameClientHistory = eng
    ? prof.projectHistory.filter((h) => h.client === eng.client).reduce((s, h) => s + monthsBetween(new Date(h.start), new Date(h.end)), 0)
    : 0;
  const monthsOnClient = monthsOnEngagement + sameClientHistory;
  const endWeek = live.length ? Math.min(...live.map((a) => a.endWeek)) : null;
  const rollOff = endWeek === null ? null : endWeek >= WINDOW_WEEKS - 1 ? "Beyond 13 weeks" : `${weeks[endWeek]?.label ?? `Week ${endWeek + 1}`}`;
  const benchDaysQuarter = Math.round(past.reduce((s, w) => s + (w.pct < 50 ? ((100 - w.pct) / 100) * 5 : 0), 0));
  let run = 0;
  let maxRun = 0;
  for (const w of [...past, ...fwd.slice(0, 1)]) {
    run = w.pct > 95 ? run + 1 : 0;
    maxRun = Math.max(maxRun, run);
  }
  const soon = new Date(TODAY.getTime() + 90 * 86400000);
  const expiringCerts = prof.certifications.filter((c) => c.expires && new Date(c.expires) <= soon && new Date(c.expires) >= TODAY).map((c) => c.name);
  const flags: CoachFlag[] = [];
  if (monthsOnClient >= 18) flags.push("same-client-18m");
  if (maxRun >= 6) flags.push("high-util-6w");
  if (expiringCerts.length) flags.push("cert-expiring");
  if (benchDaysQuarter >= 10) flags.push("bench-heavy");
  return {
    practitioner: p,
    engagementName: eng?.name ?? null,
    client: eng?.client ?? null,
    role: main ? `${p.grade} · ${main.percent}%` : `${p.grade} · on bench`,
    series: [...past, ...fwd],
    monthsOnEngagement,
    monthsOnClient,
    rollOff,
    benchDaysQuarter,
    flags,
    expiringCerts,
  };
}

export function getCoacheeCards(): CoacheeCard[] {
  return getCoachPractitioners().map(getCoacheeCard);
}

/* ---------------------------------------------------------------- development */

export interface LearningRecord { title: string; kind: "Course" | "Certification" | "Mentoring"; date: string; status: "Completed" | "In progress" | "Planned" }

const COURSES = ["Data storytelling", "Cloud architecture foundations", "Client leadership", "Agile delivery", "GenAI for consultants", "Commercial acumen"];

export interface Development {
  practitioner: Practitioner;
  skillsToGrow: string[];
  recentSkills: string[];
  gap: { skill: string; wanted: number; used: number }[];
  notSupported: string[];
  learning: LearningRecord[];
  interestsHiddenFromStaffing: boolean;
}

export function getDevelopment(p: Practitioner): Development {
  const prof = coachProfile(p.id)!;
  const grow = prof.interests?.skillsToGrow ?? [];
  const recent = prof.projectHistory.slice(0, 3);
  const used = new Map<string, number>();
  recent.forEach((h) => h.skillsUsed.forEach((s) => used.set(s, (used.get(s) ?? 0) + 1)));
  const recentSkills = [...used.keys()];
  const gap = grow.map((skill) => ({ skill, wanted: 3, used: used.get(skill) ?? 0 }));
  const h = hash(p.id);
  const learning: LearningRecord[] = [
    ...prof.certifications.slice(0, 2).map((c) => ({ title: c.name, kind: "Certification" as const, date: c.issued, status: "Completed" as const })),
    { title: COURSES[h % COURSES.length]!, kind: "Course", date: weeks[0]?.startDate ?? "", status: "In progress" },
    ...(grow[0] ? [{ title: `${grow[0]} fundamentals`, kind: "Course" as const, date: weeks[8]?.startDate ?? "", status: "Planned" as const }] : []),
  ];
  return {
    practitioner: p,
    skillsToGrow: grow,
    recentSkills,
    gap,
    notSupported: gap.filter((g) => g.used === 0).map((g) => g.skill),
    learning,
    interestsHiddenFromStaffing: prof.interests ? !prof.interests.shareWithStaffing : false,
  };
}

/* ---------------------------------------------------------------- opportunities + recommendations */

export function getCoacheeOpportunities(p: Practitioner): NextMove[] {
  return getNextMoves(p.id);
}

export interface CoachRecommendation { id: string; practitionerId: string; title: string; client: string; note: string; createdAt: string }
export interface CoachNote { text: string; updatedAt: string }

const KEY = "atlas-coach-v1";
let recs: CoachRecommendation[] = [];
let notes: Record<string, CoachNote> = {};
let loaded = false;
let version = 0;
const listeners = new Set<() => void>();

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const s = JSON.parse(window.localStorage.getItem(KEY) ?? "{}");
    recs = s.recs ?? [];
    notes = s.notes ?? {};
  } catch {
    /* ignore */
  }
}
function emit() {
  version += 1;
  if (typeof window !== "undefined") window.localStorage.setItem(KEY, JSON.stringify({ recs, notes }));
  listeners.forEach((l) => l());
}
function subscribe(cb: () => void) {
  load();
  listeners.add(cb);
  return () => listeners.delete(cb);
}
export function useCoachVersion(): number {
  return useSyncExternalStore(subscribe, () => version, () => 0);
}

export function isRecommended(practitionerId: string, title: string): boolean {
  load();
  return recs.some((r) => r.practitionerId === practitionerId && r.title === title);
}

export function getRecommendations(): CoachRecommendation[] {
  load();
  return recs;
}

/** Creates a pending "Coach recommendation" approval for the Offering Lead. Never assigns. */
export function recommendToPracticeManager(p: Practitioner, move: NextMove, note: string) {
  load();
  if (isRecommended(p.id, move.title)) return;
  const now = new Date().toISOString();
  const id = `apr-coach-${Date.now()}`;
  recs.unshift({ id, practitionerId: p.id, title: move.title, client: move.client, note, createdAt: now });
  approvals.push({
    id,
    type: "Coach recommendation",
    subject: `${p.name} for ${move.title}`,
    proposedBy: COACH_NAME,
    rationale: note.trim() || move.reason,
    status: "pending",
    createdAt: now,
  });
  auditEvents.push({
    id: `aud-${id}`,
    timestamp: now,
    agent: `${COACH_NAME} (Coach)`,
    action: `Coach recommendation raised for ${p.id}`,
    dataAccessed: [`practitioner:${p.id}`, "profile.interests", "opportunity.requiredRoles"],
    outcome: "Pending Offering Lead review — no assignment made, practitioner not contacted",
    humanOverride: false,
  });
  emit();
}

export function getNote(id: string): CoachNote | undefined {
  load();
  return notes[id];
}
export function saveNote(id: string, text: string) {
  load();
  notes[id] = { text, updatedAt: new Date().toISOString() };
  emit();
}

/* ---------------------------------------------------------------- conversation prep */

export interface PrepSection { heading: string; lines: string[] }

/** Deterministic template over the coachee's data. */
export function getPrepSummary(p: Practitioner): PrepSection[] {
  const card = getCoacheeCard(p);
  const dev = getDevelopment(p);
  const prof = coachProfile(p.id)!;
  const moves = getCoacheeOpportunities(p);
  const past = card.series.filter((s) => !s.forecast);
  const avgPast = past.length ? Math.round(past.reduce((s, w) => s + w.pct, 0) / past.length) : 0;
  const fwd = card.series.filter((s) => s.forecast);
  const avgFwd = fwd.length ? Math.round(fwd.reduce((s, w) => s + w.pct, 0) / fwd.length) : 0;
  const last = prof.projectHistory[0];
  const wellbeing: string[] = [];
  if (card.flags.includes("high-util-6w")) wellbeing.push("Sustained utilisation above 95% — check workload and leave plans.");
  if (card.flags.includes("same-client-18m")) wellbeing.push(`${card.monthsOnClient} months on ${card.client} — ask whether they want a change of scene.`);
  if (card.flags.includes("bench-heavy")) wellbeing.push(`${card.benchDaysQuarter} bench days this quarter — check confidence and visibility.`);
  if (!wellbeing.length) wellbeing.push("No workload or tenure signals in the data. Ask open questions.");
  return [
    {
      heading: "Recent work",
      lines: [
        card.engagementName ? `Currently on ${card.engagementName} (${card.client}) as ${card.role}, about ${card.monthsOnEngagement} months in.` : "Not currently on an engagement.",
        ...(last ? [`Before that: ${last.role} on ${last.engagementName} (${last.client}).`] : []),
        card.rollOff ? `Rolls off: ${card.rollOff}.` : "No roll-off scheduled.",
      ],
    },
    {
      heading: "Utilisation",
      lines: [`Averaged ${avgPast}% over the last 13 weeks; ${avgFwd}% booked for the next 13.`, `${card.benchDaysQuarter} bench days this quarter.`],
    },
    {
      heading: "Skills growth",
      lines: dev.skillsToGrow.length
        ? [
            `Wants to grow: ${dev.skillsToGrow.join(", ")}.`,
            dev.notSupported.length ? `Not used on recent projects: ${dev.notSupported.join(", ")} — staffing is not yet supporting this goal.` : "Recent projects are using the skills they want to grow.",
            ...(card.expiringCerts.length ? [`Certification renewal due: ${card.expiringCerts.join(", ")}.`] : []),
          ]
        : ["No stated growth goals on record."],
    },
    {
      heading: "Opportunities",
      lines: moves.length ? moves.map((m) => `${m.title} (${m.client}) — ${m.reason}`) : ["No open roles or pursuits match right now."],
    },
    { heading: "Wellbeing signals", lines: wellbeing },
  ];
}
