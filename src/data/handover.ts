/**
 * Handover packs: deterministic drafts for every upcoming roll-off or phase
 * transition, edited and approved by the Engagement Partner (browser storage).
 * Approval records the pack and audits it; it never changes allocations.
 */
import { weeks, WINDOW_WEEKS } from "./calendar";
import { createLocalList } from "./local-store";
import { getServiceTowers, isRun, operateEngagements } from "./operate";
import { bumpAll } from "./remote/bus";
import { allocations, auditEvents, engagements, practitioners } from "./seed";
import type { Engagement, Practitioner } from "./types";

export type HandoverKind = "Roll-off" | "Phase transition";
export interface HandoverSections {
  roleContext: string;
  openItems: string[];
  stakeholders: string[];
  access: string[];
  knowledgeRisks: string[];
  applications: string[];
  runbooks: string[];
}
export interface HandoverItem {
  id: string;
  engagement: Engagement;
  outgoing: Practitioner;
  kind: HandoverKind;
  week: number;
  weekLabel: string;
  suggestedIncomingId: string | null;
  candidates: Practitioner[];
}
export interface HandoverPack { id: string; sections: HandoverSections; incomingId: string | null; status: "draft" | "approved"; approvedBy?: string; approvedAt?: string; updatedAt: string }

export const handoverPacks = createLocalList<HandoverPack>("atlas-handover-packs");

const person = (id: string) => practitioners.find((p) => p.id === id);
const wkLabel = (w: number) => weeks[w]?.label ?? `Week ${w + 1}`;

/** Engagements the Engagement Partner can plan handovers for: their own plus Singapore run engagements. */
export function handoverEngagements(): Engagement[] {
  const own = engagements.find((e) => e.country === "Singapore");
  const run = operateEngagements("Singapore").length ? operateEngagements("Singapore") : operateEngagements().slice(0, 2);
  return [...new Map([own, ...run].filter(Boolean).map((e) => [e!.id, e!])).values()];
}

export function getHandoverItems(e: Engagement): HandoverItem[] {
  const allocs = allocations.filter((a) => a.engagementId === e.id && a.status === "confirmed");
  const teamIds = [...new Set(allocs.map((a) => a.practitionerId))];
  const team = teamIds.map(person).filter(Boolean) as Practitioner[];
  const items: HandoverItem[] = [];
  for (const id of teamIds) {
    const end = Math.max(...allocs.filter((a) => a.practitionerId === id).map((a) => a.endWeek));
    if (end >= WINDOW_WEEKS - 1) continue;
    const p = person(id);
    if (!p) continue;
    items.push(makeItem(e, p, "Roll-off", end + 1, team));
  }
  if (items.length < 2) {
    // Phase transition: the most senior remaining people hand phase ownership on at mid-window.
    const seniors = team.filter((p) => !items.some((i) => i.outgoing.id === p.id)).slice(0, 2 - items.length);
    seniors.forEach((p, i) => items.push(makeItem(e, p, "Phase transition", 6 + i * 3, team)));
  }
  return items.sort((a, b) => a.week - b.week);
}

function makeItem(e: Engagement, p: Practitioner, kind: HandoverKind, week: number, team: Practitioner[]): HandoverItem {
  const stays = (q: Practitioner) =>
    q.id !== p.id && allocations.some((a) => a.practitionerId === q.id && a.engagementId === e.id && a.endWeek > week);
  const sameSet = team.filter((q) => stays(q) && q.skillSet === p.skillSet);
  const others = practitioners.filter((q) => q.country === e.country && q.id !== p.id && q.skillSet === p.skillSet && !team.includes(q)).slice(0, 4);
  const candidates = [...sameSet, ...team.filter((q) => stays(q) && !sameSet.includes(q)).slice(0, 3), ...others];
  return {
    id: `ho-${e.id}-${p.id}`,
    engagement: e,
    outgoing: p,
    kind,
    week: Math.min(week, WINDOW_WEEKS - 1),
    weekLabel: wkLabel(Math.min(week, WINDOW_WEEKS - 1)),
    suggestedIncomingId: candidates[0]?.id ?? null,
    candidates,
  };
}

const OPEN_ITEMS: Record<string, string[]> = {
  PMO: ["Update RAID log and close resolved risks", "Hand over steering committee pack and next meeting date", "Transfer change-request register"],
  Architect: ["Walk through open architecture decision records", "Confirm integration patterns awaiting sign-off", "Brief on non-functional requirements still in test"],
  "Integration Developer": ["List interfaces in build and their test status", "Share error-handling backlog", "Pair on deployment pipeline"],
};
const DEFAULT_OPEN = ["Review open backlog items they own", "Share in-flight defects and workarounds", "Pair for one sprint on current work"];

export function draftSections(item: HandoverItem): HandoverSections {
  const { engagement: e, outgoing: p } = item;
  const allocs = allocations.filter((a) => a.practitionerId === p.id && a.engagementId === e.id);
  const pct = Math.max(...allocs.map((a) => a.percent), 0);
  const team = new Set(allocations.filter((a) => a.engagementId === e.id && a.practitionerId !== p.id).map((a) => a.practitionerId));
  const uniqueSkills = p.skills.filter((s) => ![...team].some((id) => person(id)?.skills.includes(s)));
  const towers = isRun(e) ? getServiceTowers(e) : [];
  const myTowers = towers.filter((t) => t.team.includes(p.id));
  const apps = [...new Set((myTowers.length ? myTowers : towers).flatMap((t) => t.applications))];
  const risks = [
    ...uniqueSkills.slice(0, 3).map((s) => `Only person on the team with ${s} — knowledge leaves with them`),
    ...(item.suggestedIncomingId ? [] : ["No incoming person identified yet"]),
    ...(e.clientConstraints.namedTeam ? ["Named-team contract: client must approve the replacement"] : []),
  ];
  return {
    roleContext: `${p.grade} ${p.skillSet} at ${pct}% on ${e.name} (${e.client}). ${item.kind} in ${item.weekLabel}. Core skills: ${p.skills.slice(0, 4).join(", ")}.`,
    openItems: OPEN_ITEMS[p.skillSet] ?? DEFAULT_OPEN,
    stakeholders: ["Client sponsor (business owner)", "Client product owner", "Client IT / security lead", `${e.partner} (Client Partner, internal)`],
    access: [`${e.client} VPN and laptop accounts`, "Project workspace and document library", "Issue tracker board", ...(p.product !== "Platform-agnostic" ? [`${p.product} environment roles`] : []), ...(e.clientConstraints.noOffshoreData ? ["Onshore data-room access (Singapore only)"] : [])],
    knowledgeRisks: risks.length ? risks : ["No single-person knowledge found on this team"],
    applications: apps,
    runbooks: apps.map((a) => `runbooks/${e.id.toLowerCase()}/${a.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`),
  };
}

export const getPack = (id: string) => handoverPacks.all().find((p) => p.id === id);

export function savePack(item: HandoverItem, sections: HandoverSections, incomingId: string | null) {
  const next: HandoverPack = { id: item.id, sections, incomingId, status: getPack(item.id)?.status ?? "draft", updatedAt: new Date().toISOString() };
  handoverPacks.set([...handoverPacks.all().filter((p) => p.id !== item.id), next]);
}

export function approvePack(item: HandoverItem, sections: HandoverSections, incomingId: string | null, by: string) {
  const at = new Date().toISOString();
  handoverPacks.set([...handoverPacks.all().filter((p) => p.id !== item.id), { id: item.id, sections, incomingId, status: "approved", approvedBy: by, approvedAt: at, updatedAt: at }]);
  auditEvents.push({
    id: `aud-handover-${item.id}-${Date.now()}`,
    timestamp: at,
    agent: "Handover Agent",
    action: `Handover pack approved: ${item.outgoing.name} → ${person(incomingId ?? "")?.name ?? "unassigned"} on ${item.engagement.name}`,
    dataAccessed: ["allocation.record", "engagement.team", ...(sections.applications.length ? ["operate.serviceScope"] : [])],
    outcome: `${item.kind} pack approved by ${by}; no allocation changed`,
    humanOverride: true,
  });
  bumpAll();
}

export function reopenPack(id: string) {
  handoverPacks.set(handoverPacks.all().map((p) => (p.id === id ? { ...p, status: "draft" } : p)));
}
