import { applyPipelineDates } from "./pipeline-dates";
import { regionFromCountry } from '@/config/regions';
import { enrichWorkforceFields } from './workforce-fields';
/**
 * Resource Manager stage-1 fields. Derived deterministically from stable IDs so
 * the same practitioner/opportunity always gets the same value, whether it came
 * from the local seed or the hosted demo tables (which don't store these yet).
 */
import { INDUSTRIES, type Industry, type Opportunity, type Practitioner, type PractitionerInput } from "./types";

export const TRAVEL_PREFERENCES = ["Open to travel", "Limited travel", "No travel"] as const;
export type TravelPreference = (typeof TRAVEL_PREFERENCES)[number];

export const WORK_PREFERENCES = ["Remote-first", "Hybrid", "On-site"] as const;
export type WorkPreference = (typeof WORK_PREFERENCES)[number];

export const PIPELINE_STAGES = ["Proposed", "Verbally sold", "Sold"] as const;
export type PipelineStage = (typeof PIPELINE_STAGES)[number];

/** The demo Resource Manager persona. */
export const DEMO_RESOURCE_MANAGER = "Lisa";

export const RESOURCE_MANAGERS = [
  "Lisa",
  "Rajesh Kumar",
  "Hannah Lee",
  "Siti Rahman",
  "Andre Santos",
  "Olivia Grant",
  "Arjun Mehta",
] as const;

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function resourceManagerFor(p: Pick<Practitioner, "id" | "country">): string {
  switch (p.country) {
    case "Singapore":
      // Stable cross-practice slices, independent of capability and skill set.
      return ["Lisa", "Rajesh Kumar", "Hannah Lee"][hash(p.id) % 3] ?? "Lisa";
    case "Malaysia":
    case "Thailand":
      return "Siti Rahman";
    case "Indonesia":
    case "Philippines":
    case "Vietnam":
      return "Andre Santos";
    case "Australia":
      return "Olivia Grant";
    case "India":
      return "Arjun Mehta";
    default:
      return RESOURCE_MANAGERS[hash(p.id) % RESOURCE_MANAGERS.length] ?? DEMO_RESOURCE_MANAGER;
  }
}

const TRAVEL_WEIGHTS: TravelPreference[] = [
  "Open to travel", "Open to travel", "Open to travel", "Limited travel", "Limited travel", "No travel",
];
const WORK_WEIGHTS: WorkPreference[] = ["Hybrid", "Hybrid", "Hybrid", "Remote-first", "On-site", "On-site"];

const GENAI_SKILLS = ["GenAI Engineering", "Prompt Engineering", "RAG Pipelines", "Azure OpenAI", "LLM Evaluation", "AI Agents", "Vector Databases"];

/**
 * Demo GenAI depth: a deterministic slice of AI & Data (and some adjacent
 * developer/architect) practitioners carries 2-3 GenAI skills, so bench and
 * matching questions about GenAI have real answers. Idempotent on re-hydration.
 */
function addGenAiSkills(p: PractitionerInput) {
  const h = hash(`${p.id}-genai`);
  const ai = p.capability === "AI & Data";
  const adjacent = ["Architect", "Back End Developer", "Full Stack Developer", "Integration Developer"].includes(p.skillSet);
  if (!(ai ? h % 10 < 6 : adjacent && h % 10 < 2)) return;
  const n = 2 + (h % 2);
  const picks = Array.from({ length: n }, (_, i) => GENAI_SKILLS[(h + i * 3) % GENAI_SKILLS.length]!);
  p.skills = [...new Set([...p.skills, ...picks])];
}

/** Re-derives demo ownership and fills other missing Resource Manager fields. */
export function enrichPractitioner<T extends PractitionerInput>(p: T): T & Practitioner {
  const h = hash(p.id);
  p.resourceManager = resourceManagerFor(p);
  addGenAiSkills(p);
  // The Practitioner demo persona logs in as this roster record.
  if (p.id === "P-061") p.name = `Jane ${p.name.split(" ").slice(1).join(" ")}`.trim();
  p.travelPreference ||= TRAVEL_WEIGHTS[h % TRAVEL_WEIGHTS.length]!;
  p.workPreference ||= WORK_WEIGHTS[(h >> 3) % WORK_WEIGHTS.length]!;
  if (!p.industryPreference) {
    // Most people prefer the industry they already work in.
    p.industryPreference =
      (h >> 6) % 3 === 0 ? (INDUSTRIES[(h >> 8) % INDUSTRIES.length] as Industry) : p.industry;
  }
  if (!p.certs) {
    const pool = CERTS_BY_SKILL_SET[p.skillSet] ?? [];
    p.certs = (h >> 10) % 5 < 3 && pool.length ? [pool[(h >> 12) % pool.length]!] : [];
    if (p.certs.length && (h >> 14) % 4 === 0 && pool.length > 1) {
      const second = pool[((h >> 12) + 1) % pool.length]!;
      p.certs.push(second);
    }
  }
  if (!p.languageSkills) {
    const local = LOCAL_LANGUAGES[p.country] ?? [];
    const langs: string[] = [];
    if ((h >> 20) % 20 !== 0 || local.length === 0) langs.push("English");
    if (local.length) langs.push(local[(h >> 21) % local.length]!);
    if ((h >> 23) % 4 === 0) {
      const extra = EXTRA_LANGUAGES[(h >> 24) % EXTRA_LANGUAGES.length]!;
      if (!langs.includes(extra)) langs.push(extra);
    }
    p.languageSkills = [...new Set(langs)].slice(0, 3);
  }
  if (p.pod === undefined) {
    const pods = PODS_BY_CAPABILITY[p.capability] ?? ["Delivery Pod"];
    p.pod = (h >> 16) % 2 === 0 ? pods[(h >> 17) % pods.length]! : null;
  }
  if (p.baseFTE === undefined) {
    // Part-time arrangements sit with a minority of Manager grade and above.
    const senior = ["Manager", "Senior Manager", "Director", "Partner"].includes(p.grade);
    const r = (h >> 26) % 10;
    p.baseFTE = senior ? (r < 2 ? 0.8 : r < 3 ? 0.6 : 1) : 1;
  }
  if (!p.homeCountry) p.homeCountry = p.country;
  if (!p.city || !p.timezone) {
    const loc = CITY_BY_COUNTRY[p.homeCountry] ?? CITY_BY_COUNTRY["Singapore"]!;
    const c = loc.cities[(h >> 5) % loc.cities.length]!;
    p.city ||= c;
    p.timezone ||= loc.timezone;
  }
  if (p.willingToTravel === undefined) p.willingToTravel = p.travelPreference !== "No travel";
  if (!p.performanceRating) {
    const r = (h >> 4) % 20;
    p.performanceRating = r < 3 ? "Exceeds" : r < 7 ? "Strong" : r < 18 ? "Meets" : "Developing";
  }
  return enrichWorkforceFields(p) as T & Practitioner;
}

export const LANGUAGES = [
  "English", "Mandarin", "Malay", "Tamil", "Bahasa Indonesia", "Thai", "Filipino", "Vietnamese", "Hindi", "Cantonese", "Japanese",
] as const;

const LOCAL_LANGUAGES: Record<string, string[]> = {
  Singapore: ["Mandarin", "Mandarin", "Malay", "Tamil"],
  Malaysia: ["Malay", "Malay", "Mandarin", "Tamil"],
  Indonesia: ["Bahasa Indonesia"],
  Thailand: ["Thai"],
  Philippines: ["Filipino"],
  Vietnam: ["Vietnamese"],
  Australia: [],
  India: ["Hindi", "Tamil"],
};

const EXTRA_LANGUAGES = ["Mandarin", "Cantonese", "Japanese", "Malay", "Hindi"];

const CERTS_BY_SKILL_SET: Record<string, string[]> = {
  PMO: ["PMP", "PRINCE2 Practitioner", "SAFe Agilist"],
  Architect: ["AWS Solutions Architect – Professional", "TOGAF 9", "Azure Solutions Architect Expert"],
  "Full Stack Developer": ["AWS Developer – Associate", "Azure Developer Associate"],
  QC: ["ISTQB Foundation", "ISTQB Advanced Test Analyst"],
  "UI/UX Designer": ["NN/g UX Certification", "Certified Usability Analyst"],
  "Front End Developer": ["Meta Front-End Developer", "AWS Developer – Associate"],
  "Back End Developer": ["Oracle Java SE Professional", "AWS Developer – Associate", "Databricks Data Engineer Associate"],
  "Integration Developer": ["MuleSoft Certified Developer", "Salesforce Integration Architect", "SAP BTP Integration"],
};

const PODS_BY_CAPABILITY: Record<string, string[]> = {
  "AI & Data": ["Databricks Pod", "GenAI Pod"],
  Cloud: ["Cloud Migration Pod", "Platform Engineering Pod"],
  Cyber: ["Cyber Response Pod", "Identity Pod"],
  Risk: ["Regulatory Risk Pod"],
  Strategy: ["Growth Strategy Pod"],
  "Finance Transformation": ["SAP Finance Pod", "Close & Reporting Pod"],
};

export function pipelineStageFor(o: Pick<Opportunity, "id" | "probabilityPct">): PipelineStage {
  const tilt = hash(o.id) % 2 === 0;
  if (o.probabilityPct >= 80) return "Sold";
  if (o.probabilityPct >= 70) return tilt ? "Sold" : "Verbally sold";
  if (o.probabilityPct >= 50) return "Verbally sold";
  if (o.probabilityPct >= 40) return tilt ? "Verbally sold" : "Proposed";
  return "Proposed";
}

/** Indicative grade day rates (mirrors DAY_RATE in shortlist.ts; duplicated to avoid an import cycle). */
const RATE: Record<string, number> = {
  Analyst: 900, Consultant: 1250, "Senior Consultant": 1650, Manager: 2200, "Senior Manager": 2900, Director: 3800,
};

/** Demo fees must cover the staffing they imply: lift any fee below a 15% margin to a believable 22-44%. */
function believableFee(o: Opportunity): number {
  const cost = o.requiredRoles.reduce((s, r) => s + (RATE[r.grade] ?? 1500) * o.durationWeeks * 5 * (r.percent / 100) * r.count, 0);
  if (!cost || o.estimatedValueSgd >= cost / 0.85) return o.estimatedValueSgd;
  const margin = 0.22 + (hash(o.id) % 23) / 100;
  return Math.ceil(cost / (1 - margin) / 50_000) * 50_000;
}

export function enrichOpportunity<T extends Opportunity>(o: T): T {
  o.region = regionFromCountry(o.country);
  o.pipelineStage ||= pipelineStageFor(o);
  o.requiredRoles.forEach((role,index)=>{role.openToAnyOffering ??= index===0 && hash(`${o.id}-${index}`)%3===0;});
  o.estimatedValueSgd = believableFee(o);
  return applyPipelineDates(o);
}

const CITY_BY_COUNTRY: Record<string, { cities: string[]; timezone: string }> = {
  Singapore: { cities: ["Singapore"], timezone: "Asia/Singapore" },
  Malaysia: { cities: ["Kuala Lumpur", "Penang", "Johor Bahru"], timezone: "Asia/Kuala_Lumpur" },
  Indonesia: { cities: ["Jakarta", "Surabaya", "Bandung"], timezone: "Asia/Jakarta" },
  Thailand: { cities: ["Bangkok", "Chiang Mai"], timezone: "Asia/Bangkok" },
  Philippines: { cities: ["Manila", "Cebu"], timezone: "Asia/Manila" },
  Vietnam: { cities: ["Ho Chi Minh City", "Hanoi", "Da Nang"], timezone: "Asia/Ho_Chi_Minh" },
  Australia: { cities: ["Sydney", "Melbourne", "Brisbane"], timezone: "Australia/Sydney" },
  India: { cities: ["Bengaluru", "Hyderabad", "Mumbai"], timezone: "Asia/Kolkata" },
};
