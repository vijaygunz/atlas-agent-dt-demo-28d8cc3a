import { getRegionProfile } from '@/config/regions';
/**
 * Practitioner (self-service) persona. Composes existing data: the seeded
 * roster record, allocations, open demand and snapshot history. Applications
 * and self-reported preference edits live in browser storage.
 */
import { useSyncExternalStore } from "react";
import { weeklyAvailability } from './definitions';

import { weeks } from "./calendar";
import { snapshotsFor } from "./history";
import { DAY_RATE } from "./shortlist";
import { getOpenDemand, type OpenDemandRow } from "./resource-manager";
import { allocations, auditEvents, engagements, practitioners } from "./seed";
import { getAllocatedPercent, isOnLeave } from "./selectors";
import { DEMO_PRACTITIONER_ID } from "./session";
import { GRADES, type Industry, type Practitioner } from "./types";
import { assertRmAction } from './rm-viewing';

/* ------------------------------------------------------------- store */

export type ApplicationStatus = "pending" | "reviewed";

export interface Application {
  id: string;
  practitionerId: string;
  opportunityId: string;
  /** Role line inside the opportunity (index into requiredRoles). */
  roleIndex: number;
  timestamp: string;
  status: ApplicationStatus;
  note?: string;
}

type Prefs = Pick<Practitioner, "travelPreference" | "workPreference" | "industryPreference" | "languageSkills">;

const APP_KEY = "atlas-applications";
const PREF_KEY = "atlas-self-prefs";

let applications: Application[] = [];
let prefOverrides: Record<string, Partial<Prefs>> = {};
let loaded = false;
let version = 0;
const listeners = new Set<() => void>();

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    applications = JSON.parse(window.localStorage.getItem(APP_KEY) ?? "[]") as Application[];
    prefOverrides = JSON.parse(window.localStorage.getItem(PREF_KEY) ?? "{}") as Record<string, Partial<Prefs>>;
  } catch {
    applications = [];
    prefOverrides = {};
  }
}

function save() {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(APP_KEY, JSON.stringify(applications));
  window.localStorage.setItem(PREF_KEY, JSON.stringify(prefOverrides));
}

function emit() {
  version += 1;
  save();
  listeners.forEach((l) => l());
}

function subscribe(cb: () => void) {
  load();
  listeners.add(cb);
  return () => listeners.delete(cb);
}

export function useSelfServiceVersion(): number {
  return useSyncExternalStore(subscribe, () => version, () => 0);
}

/* ----------------------------------------------------------- profile */

/** The practitioner record with any self-reported preference edits applied in place. */
export function getSelf(id = DEMO_PRACTITIONER_ID): Practitioner | undefined {
  load();
  const p = practitioners.find((x) => x.id === id);
  if (p && prefOverrides[id]) Object.assign(p, prefOverrides[id]);
  return p;
}

export function updateMyPreferences(id: string, prefs: Prefs) {
  load();
  prefOverrides[id] = { ...prefs, languageSkills: [...prefs.languageSkills] };
  const p = practitioners.find((x) => x.id === id);
  if (p) Object.assign(p, prefOverrides[id]);
  auditEvents.push({
    id: `aud-self-pref-${id}-${Date.now()}`,
    timestamp: new Date().toISOString(),
    agent: "Practitioner",
    action: `Self-reported preferences updated for ${id}`,
    dataAccessed: ["practitioner.travelPreference", "practitioner.workPreference", "practitioner.industryPreference", "practitioner.languageSkills"],
    outcome: "Preferences saved; no approval required for self-reported fields",
    humanOverride: false,
  });
  emit();
}

/* ------------------------------------------------------------ status */

export interface SelfStatus {
  currentPct: number;
  engagementName: string | null;
  client: string | null;
  benchDays: number;
  freeFromLabel: string | null;
}

export function getSelfStatus(p: Practitioner): SelfStatus {
  const current = allocations.find((a) => a.practitionerId === p.id && a.startWeek <= 0 && a.endWeek >= 0);
  const e = current ? engagements.find((en) => en.id === current.engagementId) : undefined;
  let benchDays = 0;
  let freeFrom: number | null = null;
  for (let w = 0; w < getRegionProfile().forecastWeeks; w += 1) {
    if (isOnLeave(p, w)) continue;
    const availability=weeklyAvailability(p,w,allocations);
    const free = availability.freeDays;
    benchDays += free;
    if (availability.state==='Fully available' && freeFrom === null) freeFrom = w;
  }
  return {
    currentPct: getAllocatedPercent(p.id, 0),
    engagementName: e?.name ?? null,
    client: e?.client ?? null,
    benchDays,
    freeFromLabel: freeFrom === null ? null : (weeks[freeFrom]?.label ?? null),
  };
}

/**
 * Utilisation line for one person. Forward weeks come from real allocations;
 * past weeks follow the Singapore snapshot history with a stable personal
 * offset, because history is modelled at market level, not per person.
 */
export function getSelfUtilisationSeries(p: Practitioner): { label: string; pct: number; forecast: boolean }[] {
  const past = snapshotsFor(p.country).filter((s) => !s.forecast).slice(-26);
  let h = 0;
  for (const c of p.id) h = (h * 31 + c.charCodeAt(0)) % 997;
  const offset = (h % 15) - 4;
  const hist = past.map((s, i) => ({
    label: s.isoWeekLabel,
    pct: Math.max(0, Math.min(100, Math.round(s.utilisationPct + offset + ((i * 7 + h) % 9) - 4))),
    forecast: false,
  }));
  const fwd = Array.from({ length: getRegionProfile().forecastWeeks }, (_, w) => ({
    label: weeks[w]?.label ?? `W${w + 1}`,
    pct: getAllocatedPercent(p.id, w),
    forecast: true,
  }));
  return [...hist, ...fwd];
}

/* -------------------------------------------------------- open roles */

export interface OpenRoleMatch {
  demand: OpenDemandRow;
  fitSummary: string;
  weeksFree: number;
  totalWeeks: number;
  matchedSkills: string[];
}

/** Open demand whose required skill set matches the person's, within one grade, same capability or skill overlap. */
export function getMyOpenRoles(p: Practitioner): OpenRoleMatch[] {
  return getOpenDemand()
    .filter((d) => d.opportunity.country === p.country)
    .filter((d) => d.skillSet === p.skillSet)
    .filter((d) => Math.abs(GRADES.indexOf(p.grade) - GRADES.indexOf(d.grade as never)) <= 1)
    .filter((d) => d.opportunity.capability === p.capability || d.skills.some((s) => p.skills.includes(s)))
    .map((d) => {
      const wks = Array.from({ length: d.endWeek - d.startWeek + 1 }, (_, i) => d.startWeek + i);
      const loads = wks.map((w) => getAllocatedPercent(p.id, w));
      const avgLoad = loads.reduce((s, v) => s + v, 0) / Math.max(1, loads.length);
      const weeksFree = loads.filter((l) => 100 - l >= d.percent).length;
      const matched = d.skills.filter((s) => p.skills.includes(s));
      const missing = d.skills.filter((s) => !p.skills.includes(s));
      const gradeGap = GRADES.indexOf(p.grade) - GRADES.indexOf(d.grade as never);
      const priorClient = allocations.some(
        (a) => a.practitionerId === p.id && engagements.find((e) => e.id === a.engagementId)?.client === d.opportunity.client,
      );
      const days = wks.length * 5 * (d.percent / 100);
      const cost = Math.round(DAY_RATE[p.grade] * days);
      const fitSummary = [
        d.skills.length
          ? matched.length === d.skills.length
            ? `You have every skill asked for (${matched.join(", ")}).`
            : matched.length
              ? `You cover ${matched.join(", ")}; you'd need support on ${missing.join(", ")}.`
              : `No direct match on the named skills, but the role sits in your ${p.skillSet} skill set.`
          : `The role matches your ${p.skillSet} skill set.`,
        priorClient
          ? `You've worked with ${d.opportunity.client} before.`
          : p.industry === d.opportunity.industry
            ? `New client for you, but in your ${p.industry} sector.`
            : `New client and sector for you — expect a short ramp-up.`,
        weeksFree === wks.length
          ? `You're free at the requested ${d.percent}% for all ${wks.length} weeks.`
          : `You're free at the requested level for ${weeksFree} of ${wks.length} weeks; currently at ${Math.round(avgLoad)}% on average.`,
        `Your ${p.grade} rate puts the cost to the project at about S$${cost.toLocaleString("en-SG")}${
          gradeGap === 0 ? ", in line with the grade requested" : gradeGap > 0 ? ", above the grade requested" : ", below the grade requested"
        }.`,
      ].join(" ");
      return { demand: d, fitSummary, weeksFree, totalWeeks: wks.length, matchedSkills: matched };
    })
    .sort((a, b) => b.weeksFree / b.totalWeeks - a.weeksFree / a.totalWeeks || a.demand.startWeek - b.demand.startWeek);
}

/* ------------------------------------------------------ applications */

export function getApplications(): Application[] {
  load();
  return [...applications].sort((a, b) => b.timestamp.localeCompare(a.timestamp));
}

export function getMyApplications(id = DEMO_PRACTITIONER_ID): Application[] {
  return getApplications().filter((a) => a.practitionerId === id);
}

export function applicationFor(practitionerId: string, opportunityId: string, roleIndex: number) {
  load();
  return applications.find(
    (a) => a.practitionerId === practitionerId && a.opportunityId === opportunityId && a.roleIndex === roleIndex,
  );
}

export function applyToRole(practitionerId: string, opportunityId: string, roleIndex: number, note?: string): Application {
  load();
  const existing = applicationFor(practitionerId, opportunityId, roleIndex);
  if (existing) return existing;
  const app: Application = {
    id: `app-${Date.now()}`,
    practitionerId,
    opportunityId,
    roleIndex,
    timestamp: new Date().toISOString(),
    status: "pending",
    ...(note?.trim() ? { note: note.trim().slice(0, 280) } : {}),
  };
  applications = [app, ...applications];
  auditEvents.push({
    id: `aud-${app.id}`,
    timestamp: app.timestamp,
    agent: "Practitioner",
    action: `Application submitted by ${practitionerId} for ${opportunityId} (role ${roleIndex + 1})`,
    dataAccessed: ["opportunity.requiredRoles", "practitioner.skillSet"],
    outcome: "Pending Resource Manager review — no allocation or soft-booking created",
    humanOverride: false,
  });
  emit();
  return app;
}

export function markApplicationReviewed(id: string, by = "Resource Manager") {
  load();
  const app = applications.find((a) => a.id === id);
  if (!app || app.status === "reviewed") return;
  assertRmAction(app.practitionerId);
  app.status = "reviewed";
  auditEvents.push({
    id: `aud-${id}-reviewed-${Date.now()}`,
    timestamp: new Date().toISOString(),
    agent: by,
    action: `Practitioner-initiated application ${id} reviewed`,
    dataAccessed: ["application"],
    outcome: "Reviewed; any progression follows the normal shortlist and confirmation flow",
    humanOverride: true,
  });
  emit();
}

/* ------------------------------------------------------- Ask Atlas */

/** Personal-only context — no other people's data. */
export function practitionerAskContext(): Record<string, unknown> {
  const p = getSelf();
  if (!p) return {};
  const s = getSelfStatus(p);
  return {
    scope: "The practitioner's own record only. Do not discuss other people.",
    grade: p.grade,
    capability: p.capability,
    skillSet: p.skillSet,
    skills: p.skills,
    currentAllocationPct: s.currentPct,
    currentEngagement: s.engagementName,
    benchDaysNext13Weeks: s.benchDays,
    matchingOpenRoles: getMyOpenRoles(p).slice(0, 8).map((r) => ({
      opportunity: r.demand.opportunity.name,
      client: r.demand.opportunity.client,
      grade: r.demand.grade,
      skillSet: r.demand.skillSet,
      starts: weeks[r.demand.startWeek]?.label ?? `week ${r.demand.startWeek + 1}`,
      weeksFree: `${r.weeksFree}/${r.totalWeeks}`,
    })),
    applications: getMyApplications(p.id).map((a) => ({ opportunity: a.opportunityId, status: a.status })),
  };
}

export type { Industry };
