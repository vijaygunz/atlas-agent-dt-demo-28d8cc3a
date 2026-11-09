/**
 * Seven-minute demo path across the five personas. Reset clears browser-local
 * demo state and seeds the starting point (pursuit team, pending drill-down).
 * Winning the demo pursuit adds a new operate engagement to Marcus's portfolio;
 * its team is soft-booked (allocation requests), never confirmed directly.
 */
import { MARCUS_TAN_ID } from "./firm-pool";
import { createLocalList } from "./local-store";
import { pursuits, type Pursuit } from "./pursuits";
import { stageOverrides, teamFor, teamStore, pursuitWindow } from "./pursuit-holds";
import { allocations, engagements, practitioners } from "./seed";
import type { Engagement, Practitioner } from "./types";

export const DEMO_PURSUIT_ID = "PU-011";
export const DEMO_ENGAGEMENT_ID = "ENG-DEMO-AMS";
export const DEMO_COACH = "Aisha Rahman";

export const DEMO_PURSUIT: Pursuit = {
  id: DEMO_PURSUIT_ID,
  name: "SEA AMS + Integration Managed Service",
  client: "Logistics K",
  country: "Singapore",
  valueBand: "> S$5m",
  stage: "Respond",
  pursuitLeadId: "Sarah Wong",
  submissionDate: "2026-10-20",
  capabilityQueries: ["Application Management Services", "Integration", "MuleSoft"],
  proposedTeam: [],
};
if (!pursuits.some((p) => p.id === DEMO_PURSUIT_ID)) pursuits.unshift(DEMO_PURSUIT);

/** Starting team: two Singapore people plus one Malaysia member-firm person (cross-border). */
export function demoTeam(): { sg: Practitioner[]; my: Practitioner | undefined } {
  const integ = (p: Practitioner) => p.skillSet === "Integration Developer" || p.skillSet === "Architect";
  const sg = practitioners.filter((p) => p.homeCountry === "Singapore" && integ(p) && p.grade !== "Analyst").slice(0, 2);
  const my = practitioners.find((p) => p.homeCountry === "Malaysia" && integ(p));
  return { sg, my };
}

export const demoModeStore = createLocalList<{ on: boolean; startedAt: string }>("atlas-demo-mode");
export const isDemoMode = () => demoModeStore.all()[0]?.on ?? false;

const KEEP = new Set(["atlas-session", "atlas-demo-mode", "atlas-language-choices"]);

/** Clears browser-local demo state and seeds the demo starting point, then reloads. */
export function resetToDemoStart(on = true) {
  if (typeof window === "undefined") return;
  Object.keys(window.localStorage)
    .filter((k) => k.startsWith("atlas-") && !KEEP.has(k))
    .forEach((k) => window.localStorage.removeItem(k));
  const { sg, my } = demoTeam();
  const team = [...sg, ...(my ? [my] : [])].map((p, i) => ({ pursuitId: DEMO_PURSUIT_ID, practitionerId: p.id, mode: i === 0 ? "named" : "indicative", hold: true, percent: 50 }));
  window.localStorage.setItem("atlas-pursuit-team", JSON.stringify(team));
  window.localStorage.setItem("atlas-drilldown-requests", JSON.stringify([{ id: "apr-drill-demo", capability: "Integration", pursuitId: DEMO_PURSUIT_ID, reason: "Need named MuleSoft leads for the proposal team slide.", status: "pending", createdAt: new Date().toISOString() }]));
  window.localStorage.setItem("atlas-demo-mode", JSON.stringify(on ? [{ on: true, startedAt: new Date().toISOString() }] : []));
  window.location.assign("/dashboard");
}

export const demoWon = () => stageOverrides.all().some((s) => s.pursuitId === DEMO_PURSUIT_ID && s.stage === "Won");

/** Adds the won demo engagement (operate) and soft-booked team allocations once. Safe to call repeatedly. */
export function ensureDemoEngagement(): Engagement | undefined {
  if (!demoWon()) return undefined;
  void teamStore.all();
  const existing = engagements.find((e) => e.id === DEMO_ENGAGEMENT_ID);
  if (existing) return existing;
  const w = pursuitWindow(DEMO_PURSUIT);
  const eng: Engagement = {
    id: DEMO_ENGAGEMENT_ID,
    name: DEMO_PURSUIT.name,
    client: DEMO_PURSUIT.client,
    industry: "Logistics",
    capability: "Integration",
    country: "Singapore",
    startDate: "2026-11-23",
    endDate: "2027-11-22",
    soldMarginPct: 31,
    marginFloorPct: 24,
    partner: "Susan",
    projectManager: "Marcus Tan",
    clientConstraints: { clearance: "None", onsiteDays: 1, namedTeam: false, noOffshoreData: false },
    deliveryModel: "operate",
    engagementManagerId: MARCUS_TAN_ID,
    serviceScope: { services: ["Application Management", "Integration Management"], slaTier: "Gold", coverageHours: "Extended 12x6" },
  };
  engagements.push(eng);
  teamFor(DEMO_PURSUIT_ID).forEach((m) =>
    allocations.push({ id: `alloc-demo-${m.practitionerId}`, practitionerId: m.practitionerId, engagementId: eng.id, startWeek: w.start, endWeek: w.end, percent: m.percent, status: "soft-hold" }),
  );
  return eng;
}

/** The single coachee Atlas suggests for the new engagement, chosen by their stated interest. */
export function demoCoacheeMove(p: Practitioner, interests: { preferredRoles: string[]; skillsToGrow: string[] } | null) {
  if (!demoWon() || p.careerCoach !== DEMO_COACH || !interests) return null;
  const coachees = practitioners.filter((x) => x.careerCoach === DEMO_COACH).map((x) => x.id).sort();
  if (coachees[0] !== p.id) return null;
  const want = interests.preferredRoles[0] ?? interests.skillsToGrow[0];
  if (!want) return null;
  return {
    kind: "Open role" as const,
    title: `${want} — ${DEMO_PURSUIT.name}`,
    client: DEMO_PURSUIT.client,
    detail: `New operate engagement · starts W${pursuitWindow(DEMO_PURSUIT).start + 1} · Singapore`,
    reason: `Matches their stated interest in ${want}; the new managed service needs this role from mobilisation.`,
    score: 99,
  };
}

/** Steps of the scripted path, with a live "done" signal read from the demo stores. */
export const DEMO_STEPS = [
  { persona: "pursuit-lead", title: "Sarah: capability query in Strict mode, generate pack, send for validation", to: "/capability-query" },
  { persona: "practice-manager", title: "Kevin: confirm a section with one change; approve the name drill-down", to: "/approvals" },
  { persona: "pursuit-lead", title: "Sarah: mark the pursuit Won on Pursuit Team (Malaysia member is cross-border)", to: "/pursuit-team" },
  { persona: "engagement-manager", title: "Marcus: new operate engagement in Portfolio, key-person risk on an application", to: "/dashboard" },
  { persona: "coach", title: "Aisha: recommend the matching coachee, then add a conversation note", to: "/opportunities" },
  { persona: "practice-manager", title: "Reports: staffing steps completed in-platform is rising", to: "/reports" },
] as const;
