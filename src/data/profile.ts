import { getRegionProfile } from '@/config/regions';
import { weeklyAvailability } from "./definitions";
import { ensureDemoEngagement } from "./demo-path";
import { pursuitHoldsFor } from "./pursuit-holds";
/**
 * Rich practitioner profiles derived deterministically from the roster record:
 * graded skills, certifications, project history, interests and a 52-week
 * availability forecast. The simple `skills: string[]` stays the matching key.
 */
import { weeks, weekAt } from "./calendar";
import { MARCUS_TAN_ID } from "./firm-pool";
import { allocations, engagements, opportunities, practitioners } from "./seed";
import type { Capability, Engagement, Industry, Practitioner } from "./types";
import { getApWorkforce } from './ap-workforce';

export type Proficiency = 1 | 2 | 3 | 4;
export const PROFICIENCY_LABELS: Record<Proficiency, string> = { 1: "Aware", 2: "Practitioner", 3: "Expert", 4: "Thought leader" };
export type SkillEvidence = "certified" | "manager-validated" | "project-evidenced" | "self-declared";

export interface ProfileSkill { name: string; proficiency: Proficiency; evidence: SkillEvidence; lastValidated: string }
export interface Certification { name: string; issuer: string; issued: string; expires: string | null }
export interface ProjectHistoryItem {
  engagementName: string; client: string; industry: Industry; role: string;
  start: string; end: string; skillsUsed: string[]; deliveryModel: "project" | "operate" | "hybrid";
}
export interface Interests {
  preferredRoles: string[]; preferredIndustries: Industry[]; skillsToGrow: string[];
  mobility: "open to secondment" | "Singapore only" | "home country only"; shareWithStaffing: boolean;
}
export type Confidence = "high" | "medium" | "low";
export type WeekStatus = "confirmed" | "soft-hold" | "pipeline" | "leave" | "free";
export interface AvailabilityWeek { status: WeekStatus; week: number; label: string; weekCommencing: string; isoWeek: number; fyWeek: number; allocatedPct: number; availablePct: number; onLeave: boolean; confidence: Confidence; confidenceReason: string; pipelineProbabilities: number[]; availability: ReturnType<typeof weeklyAvailability> }

export interface Profile {
  practitioner: Practitioner;
  skills: ProfileSkill[];
  certifications: Certification[];
  projectHistory: ProjectHistoryItem[];
  /** Years per industry, derived from projectHistory. */
  industryExperience: { industry: Industry; years: number }[];
  /** null when the person opted out of sharing and the viewer is not their coach. */
  interests: Interests | null;
  interestsHidden: boolean;
}

function hash(s: string) {
  let x = 2166136261;
  for (let i = 0; i < s.length; i += 1) { x ^= s.charCodeAt(i); x = Math.imul(x, 16777619); }
  return Math.abs(x);
}

const CERT_CATALOGUE: Array<{ name: string; issuer: string; years: number; caps: Capability[] }> = [
  { name: "Azure Solutions Architect Expert", issuer: "Microsoft", years: 2, caps: ["Cloud", "Platform Engineering", "AI & Data"] },
  { name: "AWS Solutions Architect – Professional", issuer: "Amazon Web Services", years: 3, caps: ["Cloud", "Platform Engineering"] },
  { name: "Databricks Data Engineer Professional", issuer: "Databricks", years: 2, caps: ["AI & Data"] },
  { name: "ITIL 4 Foundation", issuer: "PeopleCert", years: 0, caps: ["Application Management Services", "Platform Engineering"] },
  { name: "CISSP", issuer: "ISC2", years: 3, caps: ["Cyber", "Risk"] },
  { name: "SAP Certified – S/4HANA Finance", issuer: "SAP", years: 0, caps: ["ERP", "Finance Transformation"] },
  { name: "ServiceNow Certified System Administrator", issuer: "ServiceNow", years: 0, caps: ["Application Management Services"] },
  { name: "TOGAF Enterprise Architecture", issuer: "The Open Group", years: 0, caps: ["Strategy", "Integration", "Cloud"] },
  { name: "MuleSoft Certified Developer", issuer: "Salesforce", years: 2, caps: ["Integration"] },
];

const CLIENTS = ["Bank A", "Bank B", "Insurer C", "Insurer D", "Agency E", "Telco F", "Hospital G", "Retailer H", "Logistics I", "Utility J"];
const CLIENT_INDUSTRY: Record<string, Industry> = {
  Bank: "Banking", Insurer: "Banking", Agency: "Government", Telco: "Telco", Hospital: "Healthcare", Retailer: "Logistics", Logistics: "Logistics", Utility: "Government",
};
const ROLE_BY_GRADE: Record<string, string> = {
  Analyst: "Analyst", Consultant: "Consultant", "Senior Consultant": "Workstream lead", Manager: "Project manager", "Senior Manager": "Delivery lead", Director: "Engagement director",
};
const GROW = ["GenAI Engineering", "Kubernetes", "SAP BTP", "Zero Trust", "Product Management", "Data Governance", "MuleSoft", "Platform SRE"];

const iso = (d: Date) => d.toISOString().slice(0, 10);
const TODAY = new Date(weeks[0]?.startDate ?? "2026-10-26");
const monthsAgo = (m: number) => { const d = new Date(TODAY); d.setMonth(d.getMonth() - m); return d; };

function buildSkills(p: Practitioner, certs: Certification[]): ProfileSkill[] {
  return p.skills.map((name, i) => {
    const r = hash(`${p.id}-${name}`);
    const certified = certs.some((c) => c.name.toLowerCase().includes(name.split(" ")[0]!.toLowerCase()));
    const evidence: SkillEvidence = certified ? "certified" : (["manager-validated", "project-evidenced", "project-evidenced", "self-declared"] as const)[r % 4]!;
    const base = ["Analyst", "Consultant"].includes(p.grade) ? 1 : ["Senior Consultant", "Manager"].includes(p.grade) ? 2 : 3;
    const proficiency = Math.min(4, base + ((r >> 3) % 2) + (i === 0 ? 0 : 0)) as Proficiency;
    return { name, proficiency, evidence, lastValidated: iso(monthsAgo((r >> 5) % 30)) };
  });
}

function buildCerts(p: Practitioner): Certification[] {
  const h = hash(`${p.id}-certs`);
  const pool = CERT_CATALOGUE.filter((c) => c.caps.includes(p.capability));
  const n = pool.length ? h % 3 : 0;
  return Array.from({ length: n }, (_, i) => pool[(h + i) % pool.length]!).filter((c, i, a) => a.indexOf(c) === i).map((c, i) => {
    const issued = monthsAgo(3 + ((h >> (i + 2)) % 40));
    const exp = c.years ? new Date(issued.getFullYear() + c.years, issued.getMonth(), issued.getDate()) : null;
    return { name: c.name, issuer: c.issuer, issued: iso(issued), expires: exp ? iso(exp) : null };
  });
}

function buildHistory(p: Practitioner): ProjectHistoryItem[] {
  if(p.subOfferingId==='sub-hc-owt'&&p.skills.includes('M&A'))return [{engagementName:'M&A workforce integration · Project Cedar',client:'Bank B',industry:'Banking',role:'Organisation transformation lead',start:'2025-01-06',end:'2025-08-29',skillsUsed:['M&A','Organisation Design','Workforce Planning'],deliveryModel:'project'},{engagementName:'M&A organisation due diligence · Project Orchid',client:'Insurer D',industry:'Banking',role:'Workstream lead',start:'2024-02-05',end:'2024-07-26',skillsUsed:['M&A','Change Management'],deliveryModel:'project'}];
  const h = hash(`${p.id}-hist`);
  const n = 2 + (h % 7);
  let cursor = 1;
  return Array.from({ length: n }, (_, i) => {
    const len = 3 + ((h >> (i + 1)) % 10);
    const end = monthsAgo(cursor);
    const start = monthsAgo(cursor + len);
    cursor += len + ((h >> (i + 3)) % 3);
    const client = CLIENTS[(h + i * 3) % CLIENTS.length]!;
    return {
      engagementName: `${p.capability} ${["Programme", "Uplift", "Run Service", "Assessment", "Rollout"][(h + i) % 5]}`,
      client,
      industry: i === 0 ? p.industry : CLIENT_INDUSTRY[client.split(" ")[0]!] ?? p.industry,
      role: ROLE_BY_GRADE[p.grade] ?? "Consultant",
      start: iso(start),
      end: iso(end),
      skillsUsed: p.skills.slice(0, 1 + ((h >> i) % Math.max(1, p.skills.length))),
      deliveryModel: (["project", "project", "operate", "hybrid"] as const)[(h >> (i + 2)) % 4]!,
    };
  });
}

export function deriveIndustryExperience(history: ProjectHistoryItem[]) {
  const m = new Map<Industry, number>();
  history.forEach((x) => m.set(x.industry, (m.get(x.industry) ?? 0) + (Date.parse(x.end) - Date.parse(x.start)) / (365.25 * 864e5)));
  return [...m.entries()].map(([industry, y]) => ({ industry, years: Math.round(y * 10) / 10 })).sort((a, b) => b.years - a.years);
}

/** ~20% opt out of sharing interests with staffing. Deterministic on ID. */
export function sharesWithStaffing(id: string) {
  return hash(`${id}-share`) % 5 !== 0;
}

function buildInterests(p: Practitioner): Interests {
  const h = hash(`${p.id}-int`);
  return {
    preferredRoles: [ROLE_BY_GRADE[p.grade] ?? "Consultant", h % 2 ? "Solution architect" : "Delivery lead"],
    preferredIndustries: [p.industryPreference || p.industry],
    skillsToGrow: [GROW[h % GROW.length]!, GROW[(h >> 3) % GROW.length]!].filter((x, i, a) => a.indexOf(x) === i),
    mobility: p.willingToTravel ? "open to secondment" : p.country === "Singapore" ? "Singapore only" : "home country only",
    shareWithStaffing: sharesWithStaffing(p.id),
  };
}

const cache = new Map<string, Omit<Profile, "interests" | "interestsHidden"> & { rawInterests: Interests }>();

/**
 * Full profile. `viewerName` is the person looking; interests of someone who
 * opted out are only returned to their own career coach.
 */
export function getProfile(id: string, viewerName?: string): Profile | undefined {
  const p = practitioners.find((x) => x.id === id) ?? getApWorkforce().find(x => x.id === id);
  if (!p) return undefined;
  let c = cache.get(id);
  if (!c || c.practitioner !== p) {
    const certifications = buildCerts(p);
    const projectHistory = buildHistory(p);
    c = {
      practitioner: p,
      certifications,
      skills: buildSkills(p, certifications),
      projectHistory,
      industryExperience: deriveIndustryExperience(projectHistory),
      rawInterests: buildInterests(p),
    };
    cache.set(id, c);
  }
  const { rawInterests, ...rest } = c;
  const visible = rawInterests.shareWithStaffing || (!!viewerName && viewerName === p.careerCoach);
  return { ...rest, interests: visible ? rawInterests : null, interestsHidden: !visible };
}

/* ---------------------------------------------------- availability */

export const FORECAST_WEEKS = 52;

/** Forecasts retain actual confirmed bookings; otherwise long-range estimates are low confidence. */
export function getAvailabilityForecast(id: string, start = 0, count = FORECAST_WEEKS): AvailabilityWeek[] {
  const p = practitioners.find((x) => x.id === id) ?? getApWorkforce().find(x => x.id === id);
  if (!p) return [];
  const mine = allocations.filter((a) => a.practitionerId === id);
  const country = p.country;
  // Pursuit soft-holds are not bookings: they only surface as pipeline.
  const holds = pursuitHoldsFor(id);
  return Array.from({ length: Math.max(0,Math.min(count,FORECAST_WEEKS-start)) }, (_, offset) => {
    const w = start + offset;
    const onLeave = p.onLeave.some((l) => w >= l.startWeek && w <= l.endWeek);
    const live = mine.filter((a) => w >= a.startWeek && w <= a.endWeek);
    const allocatedPct = Math.min(100, live.reduce((s, a) => s + a.percent, 0));
    const hasSoft = live.some((a) => a.status === "soft-hold");
    const pipelineProbabilities = opportunities.filter(
      (o) => o.country === country && o.probabilityPct > 0 && w >= o.expectedStartWeek && w < o.expectedStartWeek + o.durationWeeks &&
        o.requiredRoles.some((r) => r.grade === p.grade && r.skillSet === p.skillSet),
    ).map(o => o.probabilityPct).concat(holds.filter(h => w >= h.start && w <= h.end).map(h => h.probability));
    const strongPipeline = pipelineProbabilities.some(probability => probability >= 60);
    const confirmed = live.some(a => a.status === 'confirmed');
    const confidence: Confidence = w >= getRegionProfile().forecastWeeks && !confirmed ? 'low' : onLeave || (live.length && !hasSoft)
      ? "high"
      : hasSoft || strongPipeline || holds.some((h) => w >= h.start && w <= h.end) ? "medium" : w < getRegionProfile().forecastWeeks && !live.length ? "high" : "low";
    const pursuitHold = holds.some((h) => w >= h.start && w <= h.end);
    const availability=weeklyAvailability(p,w,mine,TODAY);
    const status: WeekStatus = onLeave ? "leave" : live.length ? (hasSoft ? "soft-hold" : "confirmed") : pipelineProbabilities.length || pursuitHold ? "pipeline" : "free";
    return {
      ...weekAt(w, TODAY),
      status,
      week: w,
      allocatedPct: onLeave||!availability.workingDays ? 0 : allocatedPct,
      availablePct: availability.workingDays?availability.freeDays/availability.workingDays*100:0,
      availability,
      onLeave,
      confidence,
      pipelineProbabilities,
      confidenceReason: confidence === 'low' ? 'Low: beyond confirmed bookings; pipeline and expected roll-offs only, not a staffing commitment.' : confidence === 'medium' ? 'Tentative soft-bookings or pipeline overlap; dates may change.' : 'Based on recorded bookings, leave and current working-day capacity.',
    };
  });
}

/** First week with at least 50% free, with that week's confidence. */
export function getAvailableFrom(id: string): { label: string; startDate: string | null; confidence: Confidence } | null {
  const f = getAvailabilityForecast(id).find((w) => w.availablePct >= 50 && !w.onLeave);
  if (!f) return null;
  return { label: f.label, startDate: f.weekCommencing, confidence: f.confidence };
}

/* ------------------------------------------------------- selectors */

/** Free-text search across name, ID, skills, capability, skill set, city and certifications. */
export function searchPractitioners(query: string, limit = 50): Practitioner[] {
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!terms.length) return practitioners.slice(0, limit);
  return practitioners
    .map((p) => {
      const hay = [p.name, p.id, p.capability, p.skillSet, p.grade, p.country, p.city, ...p.skills, ...(p.certs ?? [])].join(" ").toLowerCase();
      const score = terms.reduce((s, t) => s + (hay.includes(t) ? 1 : 0), 0);
      return { p, score };
    })
    .filter((x) => x.score === terms.length)
    .slice(0, limit)
    .map((x) => x.p);
}

/** Engagements an Engagement Manager runs. */
export function getPortfolio(engagementManagerId: string = MARCUS_TAN_ID): Engagement[] {
  ensureDemoEngagement();
  return engagements.filter((e) => e.engagementManagerId === engagementManagerId);
}

export function getCoachees(coachName: string): Practitioner[] {
  return practitioners.filter((p) => p.careerCoach === coachName);
}

export interface PractitionerFilters { country?: string; grade?: string; skillSet?: string; homeCountry?: string }

export function countByCapability(filters: PractitionerFilters = {}): { capability: Capability; count: number }[] {
  const m = new Map<Capability, number>();
  practitioners
    .filter((p) => (!filters.country || p.country === filters.country) && (!filters.grade || p.grade === filters.grade) &&
      (!filters.skillSet || p.skillSet === filters.skillSet) && (!filters.homeCountry || p.homeCountry === filters.homeCountry))
    .forEach((p) => m.set(p.capability, (m.get(p.capability) ?? 0) + 1));
  return [...m.entries()].map(([capability, count]) => ({ capability, count })).sort((a, b) => b.count - a.count);
}
