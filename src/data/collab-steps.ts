/**
 * Offline-work indicator: which staffing steps have evidence in Atlas, which were
 * recorded as happening outside it, and the in-platform completion rate for Reports.
 */
import { savedQueries } from "./capability-query";
import { humanComments, isOffline, objKey, offlineMarks, STAFFING_STEPS, type StaffingStep } from "./collab";
import { getHoldViews } from "./holds";
import { stageOf, teamFor } from "./pursuit-holds";
import { pursuits } from "./pursuits";
import { getHoldsForRequest, getRequests } from "./request-store";
import { packStore } from "./response-packs";
import { drilldowns } from "./capability-query";

export type StepState = "atlas" | "offline" | "pending";
export interface StepRow { step: StaffingStep; state: StepState }

function rows(key: string, evidence: Record<StaffingStep, boolean>): StepRow[] {
  return STAFFING_STEPS.map((step) => ({ step, state: evidence[step] ? "atlas" : isOffline(key, step) ? "offline" : "pending" }));
}

export function requestSteps(requestId: string): StepRow[] {
  const key = objKey("request", requestId);
  const holds = getHoldsForRequest(requestId);
  const views = getHoldViews().filter((v) => holds.some((h) => h.id === v.id));
  const confirmed = views.some((v) => v.confirmation?.complete);
  const anyApproval = views.some((v) => v.confirmation?.steps.some((s) => s.status === "done"));
  return rows(key, {
    request: true, search: true, shortlist: true,
    hold: holds.length > 0,
    negotiation: humanComments(key).length > 0 || holds.some((h) => humanComments(objKey("hold", h.id)).length > 0),
    approval: anyApproval, confirmation: confirmed, handover: false,
  });
}

export function pursuitSteps(pursuitId: string): StepRow[] {
  const key = objKey("pursuit", pursuitId);
  const p = pursuits.find((x) => x.id === pursuitId);
  const team = teamFor(pursuitId);
  const packs = packStore.all().filter((x) => x.pursuitId === pursuitId);
  const won = p ? stageOf(p) === "Won" : false;
  return rows(key, {
    request: true,
    search: savedQueries.all().some((q) => q.pursuitId === pursuitId),
    shortlist: team.length > 0,
    hold: team.some((m) => m.hold || m.converted),
    negotiation: humanComments(key).length > 0,
    approval: packs.some((x) => x.sections.length && x.sections.every((s) => s.decision && s.decision !== "reject")) || drilldowns.all().some((d) => d.pursuitId === pursuitId && d.status === "approved"),
    confirmation: won,
    handover: won && team.some((m) => m.converted),
  });
}

/** Seeded weekly history before live tracking began (illustrative). */
const HISTORY = [52, 55, 57, 61, 63, 64, 68, 70, 71, 74, 76];
export const IN_PLATFORM_TARGET = 90;
/** Illustrative: steps this period already known to have happened by email or call before tracking began. */
const SEEDED_OFFLINE = 14;

export function inPlatformRate(): { current: number; atlas: number; offline: number; trend: { label: string; pct: number }[] } {
  void offlineMarks.all();
  const all = [...getRequests().map((r) => requestSteps(r.id)), ...pursuits.map((p) => pursuitSteps(p.id))].flat();
  const atlas = all.filter((r) => r.state === "atlas").length;
  const offline = all.filter((r) => r.state === "offline").length + SEEDED_OFFLINE;
  const current = atlas + offline ? Math.round((atlas / (atlas + offline)) * 1000) / 10 : 78;
  const trend = [...HISTORY.map((pct, i) => ({ label: `W-${HISTORY.length - i}`, pct })), { label: "Now", pct: current }];
  return { current, atlas, offline, trend };
}
