import { homeOfferingLead } from "./cross-border";
import { objKey, postStatus } from "./collab";
/**
 * Pursuit Team state: stage overrides, proposed bid team, pursuit soft-holds and
 * Practice Manager notifications. Browser storage only.
 *
 * A pursuit soft-hold is NOT a booking: it never touches allocations. It only shows
 * as probability-weighted pipeline on availability and demand charts. Winning a
 * pursuit raises allocation requests (pending approvals with an independence check);
 * it never creates allocations directly.
 */
import { weeks } from "./calendar";
import { dateToForecastWeek } from './relative-dates';
import { createLocalList } from "./local-store";
import { pursuits, type Pursuit, type PursuitStage } from "./pursuits";
import { approvals, auditEvents, independenceFlags, practitioners } from "./seed";

export const PURSUIT_LEAD = "Sarah Wong (Pursuit Lead)";

export const STAGE_PROBABILITY: Record<PursuitStage, number> = { Qualify: 20, Respond: 40, Orals: 60, Won: 100, Lost: 0 };

export type TeamMode = "named" | "indicative" | "removed";
export interface TeamMember { pursuitId: string; practitionerId: string; mode: TeamMode; hold: boolean; percent: number; converted?: boolean }
export interface PmNotification { id: string; pursuitId: string; text: string; createdAt: string; read: boolean }

export const stageOverrides = createLocalList<{ pursuitId: string; stage: PursuitStage }>("atlas-pursuit-stages");
export const teamStore = createLocalList<TeamMember>("atlas-pursuit-team");
export const pmNotifications = createLocalList<PmNotification>("atlas-pm-notifications");

export function stageOf(p: Pursuit): PursuitStage {
  return stageOverrides.all().find((s) => s.pursuitId === p.id)?.stage ?? p.stage;
}
export const probabilityOf = (p: Pursuit) => STAGE_PROBABILITY[stageOf(p)];
export const isClosed = (p: Pursuit) => ["Won", "Lost"].includes(stageOf(p));

/** Delivery window if won: starts 4 weeks after submission, runs 12 weeks. */
export function pursuitWindow(p: Pursuit): { start: number; end: number } {
  if (p.rfpWindow) { const start = dateToForecastWeek(p.rfpWindow.startDate); return { start, end: start + p.rfpWindow.forWeeks - 1 }; }
  const idx = weeks.findIndex((w) => w.startDate >= p.submissionDate);
  const start = Math.max(0, (idx < 0 ? weeks.length : idx) + 4);
  return { start, end: start + 11 };
}

/** Stored members plus seeded proposedTeam (indicative, no hold) unless overridden. */
export function teamFor(pursuitId: string): TeamMember[] {
  const stored = teamStore.all().filter((m) => m.pursuitId === pursuitId);
  const seeded = (pursuits.find((p) => p.id === pursuitId)?.proposedTeam ?? [])
    .filter((id) => !stored.some((m) => m.practitionerId === id))
    .map((id): TeamMember => ({ pursuitId, practitionerId: id, mode: "indicative", hold: false, percent: 100 }));
  return [...stored, ...seeded].filter((m) => m.mode !== "removed");
}

export function upsertMember(m: TeamMember) {
  const rest = teamStore.all().filter((x) => !(x.pursuitId === m.pursuitId && x.practitionerId === m.practitionerId));
  teamStore.set([m, ...rest]);
}

function audit(action: string, outcome: string, data: string[]) {
  auditEvents.push({ id: `aud-pt-${Date.now()}-${Math.round(Math.random() * 1e4)}`, timestamp: new Date().toISOString(), agent: PURSUIT_LEAD, action, dataAccessed: data, outcome, humanOverride: true });
}

export function setHold(pursuitId: string, practitionerId: string, hold: boolean) {
  const m = teamFor(pursuitId).find((x) => x.practitionerId === practitionerId);
  if (!m) return;
  upsertMember({ ...m, hold });
  const p = pursuits.find((x) => x.id === pursuitId);
  postStatus(objKey("pursuit", pursuitId), p?.name ?? pursuitId, `${hold ? "Pursuit soft-hold placed on" : "Pursuit soft-hold released for"} ${practitioners.find((x) => x.id === practitionerId)?.name ?? practitionerId}`);
  audit(`${hold ? "Placed" : "Released"} pursuit soft-hold on ${practitionerId} for ${pursuitId}`, "Not a booking; shown as pipeline only", [`practitioner:${practitionerId}`]);
}

/** Active pursuit holds for a person, for availability charts. */
export function pursuitHoldsFor(practitionerId: string) {
  return teamStore.all()
    .filter((m) => m.practitionerId === practitionerId && m.hold && m.mode !== "removed")
    .map((m) => ({ m, p: pursuits.find((x) => x.id === m.pursuitId) }))
    .filter((x): x is { m: TeamMember; p: Pursuit } => !!x.p && !isClosed(x.p))
    .map(({ m, p }) => ({ pursuitId: p.id, probability: probabilityOf(p), percent: m.percent, ...pursuitWindow(p) }));
}

/** Probability-weighted FTE from pursuit holds per week, for one market. */
export function getPursuitDemandByWeek(country = "Singapore"): number[] {
  const out = weeks.map(() => 0);
  for (const pr of practitioners.filter((x) => x.country === country)) {
    for (const h of pursuitHoldsFor(pr.id)) {
      for (let w = h.start; w <= Math.min(h.end, out.length - 1); w += 1) out[w]! += (h.percent / 100) * (h.probability / 100);
    }
  }
  return out.map((v) => Math.round(v * 10) / 10);
}

export function setPursuitStage(p: Pursuit, stage: PursuitStage) {
  stageOverrides.set([{ pursuitId: p.id, stage }, ...stageOverrides.all().filter((s) => s.pursuitId !== p.id)]);
  const now = new Date().toISOString();
  const team = teamFor(p.id);
  postStatus(objKey("pursuit", p.id), p.name, `Stage changed to ${stage}${stage === "Won" ? `; ${team.length} allocation request(s) raised` : stage === "Lost" ? "; holds released" : ""}`, { to: ["practice-manager", "pursuit-lead"], kind: stage === "Won" ? "action" : "update" });
  if (stage === "Won") {
    for (const m of team.filter((x) => !x.converted)) {
      const person = practitioners.find((x) => x.id === m.practitionerId);
      if (!person) continue;
      const red = independenceFlags.some((f) => f.practitionerId === person.id && f.client === p.client && f.status === "red");
      approvals.push({
        id: `apr-pw-${p.id}-${person.id}-${Date.now()}`,
        type: "Allocation",
        subject: `${person.name} to ${p.name} (${p.client}) from ${weeks[pursuitWindow(p).start]?.label ?? "TBC"}`,
        proposedBy: PURSUIT_LEAD,
        rationale: `Pursuit ${p.id} won; ${m.mode === "named" ? "named in proposal" : "indicative"} member at ${m.percent}%. Independence check: ${red ? "RED flag against this client — blocked until remediated" : "no conflicts on record"}.${person.homeCountry !== p.country ? ` Cross-border from ${person.homeCountry}: home-country Offering Lead ${homeOfferingLead(person.homeCountry)} added to the approval chain; ${person.homeCountry} system updated (mock sync).` : ""}`,
        status: "pending",
        createdAt: now,
      });
      upsertMember({ ...m, converted: true, hold: false });
    }
    audit(`Marked ${p.id} Won`, `${team.length} allocation request(s) raised for confirmation`, team.map((m) => `practitioner:${m.practitionerId}`));
  } else if (stage === "Lost") {
    team.forEach((m) => m.hold && upsertMember({ ...m, hold: false }));
    pmNotifications.set([
      { id: `ntf-${p.id}-${Date.now()}`, pursuitId: p.id, text: `${p.name} (${p.client}) was lost. ${team.filter((m) => m.hold).length} pursuit soft-hold(s) released; ${team.length} people return to available supply.`, createdAt: now, read: false },
      ...pmNotifications.all(),
    ]);
    audit(`Marked ${p.id} Lost`, "Pursuit holds released; Practice Managers notified", []);
  } else {
    audit(`Moved ${p.id} to ${stage}`, `Hold probability now ${STAGE_PROBABILITY[stage]}%`, []);
  }
}
