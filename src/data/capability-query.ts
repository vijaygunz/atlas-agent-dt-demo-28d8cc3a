import { objKey, postStatus } from "./collab";
import { isClosed } from "./pursuit-holds";
/**
 * Pursuit Lead capability queries: multi-dimension headcount matrices over the
 * firm-wide roster with evidence mix, confidence and strict/broad ranges.
 * Counts only; names need Practice Manager approval per capability, and every
 * name drill-down is audited.
 */
import { weeks } from "./calendar";
import { createLocalList } from "./local-store";
import { getAvailabilityForecast, getProfile, type SkillEvidence } from "./profile";
import { pursuits, type Pursuit } from "./pursuits";
import { approvals, auditEvents, practitioners } from "./seed";
import { SEA } from "./talent-search";
import { ALL_CAPABILITIES, GRADES, type Capability, type Grade, type Industry, type Practitioner } from "./types";

export const PURSUIT_LEAD_NAME = "Sarah Wong";

export type DimKind = "capability" | "skill" | "certification" | "industry" | "delivery";
export interface CapabilityDim { id: string; kind: DimKind; value: string; /** skill: min proficiency 1-4; industry: min years */ threshold: number }
export interface QueryScope {
  countries: string[];
  grades: Grade[];
  /** Availability window; null = no window. */
  window: { fromWeek: number; forWeeks: number; atPercent: number } | null;
}
export interface CapabilityQuery { text: string; dims: CapabilityDim[]; scope: QueryScope }

export const ALL_COUNTRIES = ["Singapore", "Malaysia", "Indonesia", "Thailand", "Philippines", "Vietnam", "Australia", "India"];
export const DIM_LABEL: Record<DimKind, string> = {
  capability: "Capability",
  skill: "Skill",
  certification: "Certification",
  industry: "Industry experience",
  delivery: "Delivery model experience",
};
export const SOURCE_SYSTEMS: Record<DimKind, string[]> = {
  capability: ["HR roster", "Skills register"],
  skill: ["Skills register", "Project history"],
  certification: ["Certification register"],
  industry: ["Project history"],
  delivery: ["Project history"],
};

/** Core skills that evidence experience in a capability outside its home practice. */
const CAP_SKILLS: Partial<Record<Capability, string[]>> = {
  "Application Management Services": ["ITIL 4", "ServiceNow", "Incident Management", "SLA Management", "Run Operations"],
  Integration: ["MuleSoft", "API Design", "Kafka", "Boomi", "Event-driven Architecture"],
  "Platform Engineering": ["Kubernetes", "Terraform", "GitOps", "Platform SRE"],
  ERP: ["SAP S/4HANA", "Oracle Fusion", "SAP BTP", "Workday"],
  Cyber: ["Zero Trust", "IAM", "SOC Operations", "Threat Modelling"],
  Cloud: ["Azure", "AWS", "GCP", "Cloud FinOps"],
  "AI & Data": ["Databricks", "Snowflake", "MLOps", "LLM Engineering", "Python"],
};

const STRICT: SkillEvidence[] = ["certified", "manager-validated"];
const RANK: Record<SkillEvidence, number> = { certified: 4, "manager-validated": 3, "project-evidenced": 2, "self-declared": 1 };

let dimN = 0;
export const newDim = (kind: DimKind, value: string, threshold = kind === "skill" ? 2 : kind === "industry" ? 1 : 0): CapabilityDim => ({
  id: `d${++dimN}-${Date.now() % 100000}`,
  kind,
  value,
  threshold,
});

export function dimLabel(d: CapabilityDim): string {
  if (d.kind === "skill") return `${d.value} (≥ level ${d.threshold})`;
  if (d.kind === "industry") return `${d.value} (≥ ${d.threshold} yr)`;
  if (d.kind === "delivery") return `${d.value[0]!.toUpperCase()}${d.value.slice(1)} delivery`;
  return d.value;
}

/* ---------------------------------------------------------------- parser */

const CAP_ALIASES: Array<[RegExp, Capability]> = [
  [/\bams\b|application management/, "Application Management Services"],
  [/integration( management)?\b/, "Integration"],
  [/platform (management|engineering)|\bsre\b/, "Platform Engineering"],
  [/\berp\b/, "ERP"],
  [/\bcyber\b|security/, "Cyber"],
  [/\bcloud\b/, "Cloud"],
  [/ai (&|and) data|\bdata\b|analytics/, "AI & Data"],
];
const SKILL_WORDS = ["MuleSoft", "Kafka", "ServiceNow", "Databricks", "SAP S/4HANA", "Oracle Fusion", "Kubernetes", "Terraform", "Zero Trust", "ITIL 4", "Snowflake", "Azure", "AWS", "Python"];
const CERT_WORDS: Array<[RegExp, string]> = [
  [/\bitil\b.*cert|itil 4 foundation/, "ITIL 4 Foundation"],
  [/\bcissp\b/, "CISSP"],
  [/\btogaf\b/, "TOGAF Enterprise Architecture"],
  [/servicenow (csa|certified)/, "ServiceNow Certified System Administrator"],
];
const INDUSTRY_WORDS: Array<[RegExp, Industry]> = [
  [/bank|financial services/, "Banking"],
  [/government|public sector/, "Government"],
  [/telco|telecom/, "Telco"],
  [/health/, "Healthcare"],
  [/logistics|retail/, "Logistics"],
];
const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];

function weekFromMonth(m: number): number {
  const start = new Date(weeks[0]?.startDate ?? "2026-10-26");
  let y = start.getUTCFullYear();
  if (m < start.getUTCMonth()) y += 1;
  const d = Date.UTC(y, m, 1);
  return Math.max(0, Math.min(25, Math.floor((d - start.getTime()) / (7 * 864e5))));
}

export function parseCapabilityQuery(text: string): { query: CapabilityQuery; notes: string[] } {
  const t = text.toLowerCase();
  const dims: CapabilityDim[] = [];
  const notes: string[] = [];
  for (const [re, cap] of CAP_ALIASES) if (re.test(t) && !dims.some((d) => d.value === cap)) dims.push(newDim("capability", cap));
  for (const s of SKILL_WORDS) if (t.includes(s.toLowerCase())) dims.push(newDim("skill", s));
  for (const [re, c] of CERT_WORDS) if (re.test(t)) dims.push(newDim("certification", c));
  for (const [re, ind] of INDUSTRY_WORDS) if (re.test(t) && /experience|industry|sector/.test(t)) dims.push(newDim("industry", ind));
  if (/\boperate\b|managed service|run service/.test(t)) dims.push(newDim("delivery", "operate"));
  let countries: string[] = [];
  if (/\bsea\b|south ?east asia/.test(t)) countries = [...SEA];
  if (/\bap\b|asia pacific|region/.test(t) && !countries.length) countries = [...ALL_COUNTRIES];
  for (const c of ALL_COUNTRIES) if (t.includes(c.toLowerCase()) && !countries.includes(c)) countries.push(c);
  const grades = GRADES.filter((g) => t.includes(g.toLowerCase()));
  let window: QueryScope["window"] = null;
  const m = MONTHS.findIndex((mo) => new RegExp(`(available|from)[^.]*\\b${mo}`).test(t));
  if (m >= 0) window = { fromWeek: weekFromMonth(m), forWeeks: 4, atPercent: 50 };
  else if (/available/.test(t)) window = { fromWeek: 0, forWeeks: 4, atPercent: 50 };
  if (!dims.length) notes.push("No capability recognised — add a dimension row below.");
  if (!countries.length) notes.push("No country given — counting every market.");
  return { query: { text, dims, scope: { countries: countries.length ? countries : [...ALL_COUNTRIES], grades, window } }, notes };
}

/* ---------------------------------------------------------------- matching */

interface Match { ok: boolean; evidence: SkillEvidence | "roster" }

function bestEvidence(p: Practitioner, names: string[]): SkillEvidence | null {
  const prof = getProfile(p.id);
  let best: SkillEvidence | null = null;
  for (const s of prof?.skills ?? []) if (names.includes(s.name) && (!best || RANK[s.evidence] > RANK[best])) best = s.evidence;
  return best;
}

function matchDim(p: Practitioner, d: CapabilityDim, strict: boolean): Match {
  const prof = getProfile(p.id)!;
  switch (d.kind) {
    case "capability": {
      // Experience counts, not just home practice: practice members, or anyone
      // holding that capability's core skills on their skills register.
      const core = CAP_SKILLS[d.value as Capability] ?? [];
      const held = prof.skills.filter((x) => core.includes(x.name));
      const operateRuns = prof.projectHistory.filter((h) => h.deliveryModel === "operate").length;
      const onProjects =
        prof.projectHistory.some((h) => h.skillsUsed.some((x) => core.includes(x))) ||
        (d.value === "Application Management Services" && operateRuns >= 3);
      if (p.capability !== d.value && !held.length) return onProjects ? { ok: !strict, evidence: "project-evidenced" } : { ok: false, evidence: "roster" };
      if (p.capability === d.value && !held.length) return { ok: true, evidence: "roster" };
      const ev = held.reduce<SkillEvidence>((b, x) => (RANK[x.evidence] > RANK[b] ? x.evidence : b), "self-declared");
      return { ok: !strict || STRICT.includes(ev) || p.capability === d.value, evidence: p.capability === d.value && !STRICT.includes(ev) ? "roster" : ev };
    }
    case "skill": {
      const s = prof.skills.find((x) => x.name === d.value && x.proficiency >= d.threshold);
      if (!s) return { ok: false, evidence: "self-declared" };
      return { ok: !strict || STRICT.includes(s.evidence), evidence: s.evidence };
    }
    case "certification":
      return { ok: prof.certifications.some((c) => c.name === d.value), evidence: "certified" };
    case "industry": {
      const y = prof.industryExperience.find((x) => x.industry === d.value)?.years ?? 0;
      return { ok: y >= d.threshold, evidence: "project-evidenced" };
    }
    case "delivery":
      return { ok: prof.projectHistory.some((h) => h.deliveryModel === d.value), evidence: "project-evidenced" };
  }
}

export function isAvailable(p: Practitioner, w: NonNullable<QueryScope["window"]>): boolean {
  const f = getAvailabilityForecast(p.id);
  for (let i = w.fromWeek; i < Math.min(f.length, w.fromWeek + w.forWeeks); i += 1) if ((f[i]?.availablePct ?? 0) < w.atPercent) return false;
  return true;
}

function inScope(p: Practitioner, s: QueryScope) {
  return s.countries.includes(p.country) && (!s.grades.length || s.grades.includes(p.grade));
}

export type Confidence = "High" | "Medium" | "Low";
export interface CellDetail {
  dim: CapabilityDim | null;
  country: string | null;
  count: number;
  strictCount: number;
  broadCount: number;
  availableCount: number;
  evidence: Record<string, number>;
  confidence: Confidence;
  method: string[];
  sources: string[];
  asOf: string;
  ids: string[];
}

export interface QueryResult {
  rows: { dim: CapabilityDim; cells: Record<string, CellDetail>; total: CellDetail }[];
  countries: string[];
  byCountry: { country: string; total: number; available: number }[];
  byGrade: { grade: Grade; total: number; available: number }[];
  overlap: { label: string; dims: string[]; count: number }[];
  allMatch: CellDetail;
}

export const AS_OF = weeks[0]?.startDate ?? "2026-10-26";

function confidenceOf(ev: Record<string, number>, n: number): Confidence {
  if (!n) return "Low";
  const strong = (ev["certified"] ?? 0) + (ev["manager-validated"] ?? 0) + (ev["roster"] ?? 0);
  const share = strong / n;
  return share >= 0.6 ? "High" : share >= 0.35 ? "Medium" : "Low";
}

function scopeText(s: QueryScope): string[] {
  const out = [`Countries: ${s.countries.join(", ")}`, `Grades: ${s.grades.length ? s.grades.join(", ") : "all"}`];
  if (s.window) out.push(`Available window: from ${weeks[s.window.fromWeek]?.label ?? `week ${s.window.fromWeek + 1}`} for ${s.window.forWeeks} weeks at ≥ ${s.window.atPercent}% free`);
  return out;
}

function buildCell(dims: CapabilityDim[], dim: CapabilityDim | null, country: string | null, people: Practitioner[], q: CapabilityQuery, strict: boolean, availOnly: boolean): CellDetail {
  const pool = people.filter((p) => inScope(p, q.scope) && (!country || p.country === country));
  const broad = pool.filter((p) => dims.every((d) => matchDim(p, d, false).ok));
  const strictSet = broad.filter((p) => dims.every((d) => matchDim(p, d, true).ok));
  const counted = strict ? strictSet : broad;
  const available = q.scope.window ? counted.filter((p) => isAvailable(p, q.scope.window!)) : counted;
  const shown = availOnly && q.scope.window ? available : counted;
  const evidence: Record<string, number> = {};
  for (const p of shown) {
    const evs = dims.map((d) => matchDim(p, d, false).evidence);
    const weakest = evs.sort((a, b) => (a === "roster" ? 5 : RANK[a]) - (b === "roster" ? 5 : RANK[b]))[0] ?? "roster";
    evidence[weakest] = (evidence[weakest] ?? 0) + 1;
  }
  return {
    dim,
    country,
    count: shown.length,
    strictCount: strictSet.length,
    broadCount: broad.length,
    availableCount: available.length,
    evidence,
    confidence: confidenceOf(evidence, shown.length),
    method: [
      ...(dims.length ? dims.map((d) => `${DIM_LABEL[d.kind]}: ${dimLabel(d)}`) : ["No capability filter"]),
      ...scopeText({ ...q.scope, countries: country ? [country] : q.scope.countries }),
      strict ? "Strict: only certified or manager-validated skills count" : "Broad: all evidence levels count",
      availOnly && q.scope.window ? "Showing people available in the window" : "Showing total headcount",
    ],
    sources: Array.from(new Set(["HR roster", ...dims.flatMap((d) => SOURCE_SYSTEMS[d.kind]), ...(q.scope.window ? ["Allocations", "Leave calendar"] : [])])),
    asOf: AS_OF,
    ids: shown.map((p) => p.id),
  };
}

export function runCapabilityQuery(q: CapabilityQuery, strict: boolean, availOnly: boolean): QueryResult {
  const people = practitioners;
  const countries = q.scope.countries;
  const rows = q.dims.map((dim) => ({
    dim,
    cells: Object.fromEntries(countries.map((c) => [c, buildCell([dim], dim, c, people, q, strict, availOnly)])),
    total: buildCell([dim], dim, null, people, q, strict, availOnly),
  }));
  const allMatch = buildCell(q.dims, null, null, people, q, strict, availOnly);
  const matched = new Set(allMatch.ids);
  const anyIds = new Set(rows.flatMap((r) => r.total.ids));
  const anyPeople = people.filter((p) => anyIds.has(p.id));
  const available = (p: Practitioner) => !q.scope.window || isAvailable(p, q.scope.window);
  const byCountry = countries.map((country) => {
    const ps = anyPeople.filter((p) => p.country === country);
    return { country, total: ps.length, available: ps.filter(available).length };
  });
  const byGrade = GRADES.map((grade) => {
    const ps = anyPeople.filter((p) => p.grade === grade);
    return { grade, total: ps.length, available: ps.filter(available).length };
  });
  // Venn-style regions over the first three dimensions.
  const sets = rows.slice(0, 3).map((r) => new Set(r.total.ids));
  const overlap: QueryResult["overlap"] = [];
  const n = sets.length;
  for (let mask = 1; mask < 1 << n; mask += 1) {
    const inside = [...Array(n).keys()].filter((i) => mask & (1 << i));
    const outside = [...Array(n).keys()].filter((i) => !(mask & (1 << i)));
    let count = 0;
    for (const id of anyIds) if (inside.every((i) => sets[i]!.has(id)) && outside.every((i) => !sets[i]!.has(id))) count += 1;
    overlap.push({ label: inside.map((i) => String.fromCharCode(65 + i)).join(""), dims: inside.map((i) => dimLabel(rows[i]!.dim)), count });
  }
  void matched;
  return { rows, countries, byCountry, byGrade, overlap, allMatch };
}

/* ---------------------------------------------------------------- saved queries */

export interface SavedQuery { ref: string; pursuitId: string; query: CapabilityQuery; strict: boolean; createdAt: string; headline: { strict: number; broad: number; available: number; confidence: Confidence } }
export const savedQueries = createLocalList<SavedQuery>("atlas-capability-queries");

export function saveQuery(pursuitId: string, q: CapabilityQuery, strict: boolean): SavedQuery {
  const list = savedQueries.all();
  const n = list.filter((x) => x.pursuitId === pursuitId).length + 1;
  const res = runCapabilityQuery(q, true, false).allMatch;
  const broad = runCapabilityQuery(q, false, false).allMatch;
  const avail = runCapabilityQuery(q, strict, true).allMatch;
  const saved: SavedQuery = {
    ref: `CQ-${pursuitId.replace("-", "")}-${String(n).padStart(3, "0")}`,
    pursuitId,
    query: q,
    strict,
    createdAt: new Date().toISOString(),
    headline: { strict: res.count, broad: broad.count, available: avail.count, confidence: (strict ? res : broad).confidence },
  };
  savedQueries.set([saved, ...list]);
  postStatus(objKey("query", saved.ref), `${saved.ref} · ${pursuitId}`, `Query saved: ${saved.headline.strict}–${saved.headline.broad} people`);
  postStatus(objKey("pursuit", pursuitId), pursuitId, `Capability query ${saved.ref} saved`);
  auditEvents.push({
    id: `aud-${saved.ref}`,
    timestamp: saved.createdAt,
    agent: `${PURSUIT_LEAD_NAME} (Pursuit Lead)`,
    action: `Saved capability query ${saved.ref} against ${pursuitId}`,
    dataAccessed: ["roster.counts", "skills.evidence", "allocations.availability"],
    outcome: `Counts only: ${res.count}–${broad.count} people (strict–broad)`,
    humanOverride: false,
  });
  return saved;
}

export function outstandingQueries(p: Pursuit): string[] {
  const done = savedQueries.all().filter((s) => s.pursuitId === p.id).flatMap((s) => s.query.dims.map((d) => d.value.toLowerCase()));
  return p.capabilityQueries.filter((c) => !done.includes(c.toLowerCase()));
}

export const openPursuits = () => pursuits.filter((p) => !isClosed(p));

/* ---------------------------------------------------------------- name drill-down */

export interface DrilldownRequest { id: string; capability: string; pursuitId: string; reason: string; status: "pending" | "approved" | "declined"; createdAt: string; decidedAt?: string; decidedBy?: string }
export const drilldowns = createLocalList<DrilldownRequest>("atlas-drilldown-requests");

export function drilldownStatus(capability: string): DrilldownRequest["status"] | null {
  const r = drilldowns.all().find((x) => x.capability === capability && x.status !== "declined") ?? drilldowns.all().find((x) => x.capability === capability);
  return r?.status ?? null;
}

export function requestDrilldown(capability: string, pursuitId: string, reason: string) {
  if (drilldownStatus(capability) === "pending" || drilldownStatus(capability) === "approved") return;
  const now = new Date().toISOString();
  const id = `apr-drill-${Date.now()}`;
  drilldowns.set([{ id, capability, pursuitId, reason, status: "pending", createdAt: now }, ...drilldowns.all()]);
  postStatus(objKey("pursuit", pursuitId), pursuitId, `Name drill-down requested for ${capability}`, { to: ["practice-manager"], kind: "action", approvable: true });
  approvals.push({ id, type: "Name drill-down", subject: `Names for ${capability} (${pursuitId})`, proposedBy: PURSUIT_LEAD_NAME, rationale: reason, status: "pending", createdAt: now });
  auditEvents.push({ id: `aud-${id}`, timestamp: now, agent: `${PURSUIT_LEAD_NAME} (Pursuit Lead)`, action: `Requested name drill-down for ${capability}`, dataAccessed: ["roster.counts"], outcome: "Pending Practice Manager approval", humanOverride: false });
}

export function decideDrilldown(id: string, approve: boolean, decidedBy: string) {
  const now = new Date().toISOString();
  const list = drilldowns.all().map((r) => (r.id === id ? { ...r, status: approve ? ("approved" as const) : ("declined" as const), decidedAt: now, decidedBy } : r));
  drilldowns.set(list);
  const r = list.find((x) => x.id === id);
  if (r) postStatus(objKey("pursuit", r.pursuitId), r.pursuitId, `Name drill-down for ${r.capability} ${approve ? "approved" : "declined"} by ${decidedBy}`, { to: ["pursuit-lead"], kind: "update" });
  auditEvents.push({ id: `aud-${id}-d`, timestamp: now, agent: decidedBy, action: `${approve ? "Approved" : "Declined"} name drill-down for ${r?.capability}`, dataAccessed: ["approval"], outcome: approve ? "Names visible to Pursuit Lead for this capability" : "Names stay hidden", humanOverride: true });
}

/** Records the drill-down and returns names only when approved for every capability in the cell. */
export function drillToNames(cell: CellDetail, capabilities: string[], pursuitId: string): Practitioner[] | null {
  if (!capabilities.every((c) => drilldownStatus(c) === "approved")) return null;
  auditEvents.push({
    id: `aud-drill-${Date.now()}`,
    timestamp: new Date().toISOString(),
    agent: `${PURSUIT_LEAD_NAME} (Pursuit Lead)`,
    action: `Viewed ${cell.ids.length} names for ${capabilities.join(" + ")}${cell.country ? ` in ${cell.country}` : ""}`,
    dataAccessed: cell.ids.map((id) => `practitioner:${id}`).slice(0, 50),
    outcome: `Drill-down for ${pursuitId} under approved request`,
    humanOverride: false,
  });
  return cell.ids.map((id) => practitioners.find((p) => p.id === id)).filter((p): p is Practitioner => !!p);
}

export { ALL_CAPABILITIES };
