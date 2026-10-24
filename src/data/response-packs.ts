import { objKey, postStatus } from "./collab";
/**
 * Response packs compose saved capability queries into a bid-ready document.
 * Every figure is footnoted with its query reference ID and as-of date. Practice
 * Manager validation is recorded per section in browser storage and audited.
 */
import { AS_OF, dimLabel, runCapabilityQuery, savedQueries, type QueryResult, type SavedQuery } from "./capability-query";
import { createLocalList } from "./local-store";
import { getProfile } from "./profile";
import { PURSUIT_LEAD } from "./pursuit-holds";
import type { Pursuit } from "./pursuits";
import { auditEvents } from "./seed";

export type SectionDecision = "confirm" | "confirm-with-change" | "reject";
export const DECISION_LABEL: Record<SectionDecision, string> = { confirm: "Confirmed", "confirm-with-change": "Confirmed with change", reject: "Rejected" };

export interface PackSection {
  key: string; queryRef: string; label: string; strict: number; broad: number;
  decision?: SectionDecision; changedTo?: number | undefined; reason?: string | undefined; decidedBy?: string; decidedAt?: string;
}
export interface ResponsePack {
  ref: string; pursuitId: string; queryRefs: string[]; createdAt: string; asOf: string;
  sentForValidation: boolean; sections: PackSection[];
}

export const packStore = createLocalList<ResponsePack>("atlas-response-packs");

function audit(agent: string, action: string, outcome: string) {
  auditEvents.push({ id: `aud-rp-${Date.now()}-${Math.round(Math.random() * 1e4)}`, timestamp: new Date().toISOString(), agent, action, dataAccessed: ["roster.counts", "skills.evidence"], outcome, humanOverride: true });
}

export function generatePack(pursuit: Pursuit, queryRefs: string[]): ResponsePack {
  const qs = savedQueries.all().filter((q) => queryRefs.includes(q.ref));
  const n = packStore.all().filter((p) => p.pursuitId === pursuit.id).length + 1;
  const sections: PackSection[] = qs.flatMap((q) => {
    const strict = runCapabilityQuery(q.query, true, false);
    const broad = runCapabilityQuery(q.query, false, false);
    return q.query.dims.map((d, i) => ({ key: `${q.ref}:${d.id}`, queryRef: q.ref, label: dimLabel(d), strict: strict.rows[i]?.total.count ?? 0, broad: broad.rows[i]?.total.count ?? 0 }));
  });
  const pack: ResponsePack = { ref: `RP-${pursuit.id.replace("-", "")}-${String(n).padStart(2, "0")}`, pursuitId: pursuit.id, queryRefs, createdAt: new Date().toISOString(), asOf: AS_OF, sentForValidation: false, sections };
  packStore.set([pack, ...packStore.all()]);
  postStatus(objKey("pack", pack.ref), `${pack.ref} · ${pursuit.name}`, `Pack generated from ${queryRefs.join(", ")}`);
  audit(PURSUIT_LEAD, `Generated response pack ${pack.ref} for ${pursuit.id}`, `${sections.length} sections from ${qs.length} queries`);
  return pack;
}

function updatePack(ref: string, fn: (p: ResponsePack) => ResponsePack) {
  packStore.set(packStore.all().map((p) => (p.ref === ref ? fn(p) : p)));
}

export function sendForValidation(ref: string) {
  updatePack(ref, (p) => ({ ...p, sentForValidation: true }));
  postStatus(objKey("pack", ref), ref, "Sent to Practice Managers for validation", { to: ["practice-manager"], kind: "action", approvable: true });
  audit(PURSUIT_LEAD, `Sent ${ref} to Practice Managers for validation`, "Awaiting typed section decisions in Atlas");
}

export function decideSection(ref: string, key: string, decision: SectionDecision, by: string, changedTo?: number, reason?: string) {
  updatePack(ref, (p) => ({ ...p, sections: p.sections.map((s) => (s.key === key ? { ...s, decision, changedTo, reason, decidedBy: by, decidedAt: new Date().toISOString() } : s)) }));
  postStatus(objKey("pack", ref), ref, `Section ${key.split(":")[0]}: ${DECISION_LABEL[decision]}${changedTo !== undefined ? ` → ${changedTo}` : ""}${reason ? ` (${reason})` : ""} by ${by}`, { to: ["pursuit-lead"], kind: "update" });
  audit(by, `${DECISION_LABEL[decision]} section ${key} of ${ref}`, reason ?? (changedTo !== undefined ? `Figure changed to ${changedTo}` : "Figure confirmed"));
}

export const pendingSections = (p: ResponsePack) => p.sections.filter((s) => !s.decision);

/* -------------------------------------------------------------- content */

export interface Credential { id: string; industry: string; scope: string; deliveryModel: string; teamSize: number; period: string }
export interface PackContent {
  queries: { saved: SavedQuery; strict: QueryResult; broad: QueryResult }[];
  credentials: Credential[];
  certifications: { name: string; count: number }[];
  footnotes: string[];
}

export function buildPackContent(pack: ResponsePack): PackContent {
  const saved = savedQueries.all().filter((q) => pack.queryRefs.includes(q.ref));
  const queries = saved.map((q) => ({ saved: q, strict: runCapabilityQuery(q.query, true, false), broad: runCapabilityQuery(q.query, false, false) }));
  const ids = new Set(queries.flatMap((q) => q.broad.rows.flatMap((r) => r.total.ids)));
  const projects = new Map<string, Credential & { people: Set<string> }>();
  const certs = new Map<string, number>();
  for (const id of ids) {
    const prof = getProfile(id, "Sarah Wong");
    if (!prof) continue;
    prof.certifications.forEach((c) => certs.set(c.name, (certs.get(c.name) ?? 0) + 1));
    for (const h of prof.projectHistory) {
      const k = `${h.client}|${h.engagementName}`;
      const scope = h.engagementName.replace(h.client, "").replace(/^[\s–-]+/, "").trim() || h.skillsUsed.slice(0, 2).join(" and ");
      const e = projects.get(k) ?? { id: "", industry: h.industry, scope, deliveryModel: h.deliveryModel, teamSize: 0, period: `${h.start.slice(0, 4)}–${h.end.slice(0, 4)}`, people: new Set<string>() };
      e.people.add(id);
      projects.set(k, e);
    }
  }
  const credentials = [...projects.values()]
    .map((c) => ({ ...c, teamSize: c.people.size }))
    .sort((a, b) => b.teamSize - a.teamSize)
    .slice(0, 8)
    .map(({ people: _p, ...c }, i) => ({ ...c, id: `Credential ${String.fromCharCode(65 + i)}` }));
  return {
    queries,
    credentials,
    certifications: [...certs.entries()].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count),
    footnotes: saved.map((q) => `[${q.ref}] as of ${pack.asOf}`),
  };
}

export const generatedLabel = (p: ResponsePack) => `Generated from Atlas, ref ${p.ref}, as of ${p.asOf}`;
