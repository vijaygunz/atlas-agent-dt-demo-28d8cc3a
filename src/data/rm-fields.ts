/**
 * Resource Manager stage-1 fields. Derived deterministically from stable IDs so
 * the same practitioner/opportunity always gets the same value, whether it came
 * from the local seed or the hosted demo tables (which don't store these yet).
 */
import { INDUSTRIES, type Industry, type Opportunity, type Practitioner } from "./types";

export const TRAVEL_PREFERENCES = ["Open to travel", "Limited travel", "No travel"] as const;
export type TravelPreference = (typeof TRAVEL_PREFERENCES)[number];

export const WORK_PREFERENCES = ["Remote-first", "Hybrid", "On-site"] as const;
export type WorkPreference = (typeof WORK_PREFERENCES)[number];

export const PIPELINE_STAGES = ["Proposed", "Verbally sold", "Sold"] as const;
export type PipelineStage = (typeof PIPELINE_STAGES)[number];

/** The demo Resource Manager persona. */
export const DEMO_RESOURCE_MANAGER = "Mei Lin Tan";

export const RESOURCE_MANAGERS = [
  "Mei Lin Tan",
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

function resourceManagerFor(p: Pick<Practitioner, "id" | "country" | "capability">): string {
  switch (p.country) {
    case "Singapore":
      if (p.capability === "AI & Data" || p.capability === "Cloud") return "Mei Lin Tan";
      if (p.capability === "Cyber" || p.capability === "Risk") return "Rajesh Kumar";
      return "Hannah Lee";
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
      return RESOURCE_MANAGERS[hash(p.id) % RESOURCE_MANAGERS.length]!;
  }
}

const TRAVEL_WEIGHTS: TravelPreference[] = [
  "Open to travel", "Open to travel", "Open to travel", "Limited travel", "Limited travel", "No travel",
];
const WORK_WEIGHTS: WorkPreference[] = ["Hybrid", "Hybrid", "Hybrid", "Remote-first", "On-site", "On-site"];

/** Fills Resource Manager fields in place when they're missing. */
export function enrichPractitioner<T extends Practitioner>(p: T): T {
  const h = hash(p.id);
  p.resourceManager ||= resourceManagerFor(p);
  p.travelPreference ||= TRAVEL_WEIGHTS[h % TRAVEL_WEIGHTS.length]!;
  p.workPreference ||= WORK_WEIGHTS[(h >> 3) % WORK_WEIGHTS.length]!;
  if (!p.industryPreference) {
    // Most people prefer the industry they already work in.
    p.industryPreference =
      (h >> 6) % 3 === 0 ? (INDUSTRIES[(h >> 8) % INDUSTRIES.length] as Industry) : p.industry;
  }
  return p;
}

export function pipelineStageFor(o: Pick<Opportunity, "id" | "probabilityPct">): PipelineStage {
  const tilt = hash(o.id) % 2 === 0;
  if (o.probabilityPct >= 80) return "Sold";
  if (o.probabilityPct >= 70) return tilt ? "Sold" : "Verbally sold";
  if (o.probabilityPct >= 50) return "Verbally sold";
  if (o.probabilityPct >= 40) return tilt ? "Verbally sold" : "Proposed";
  return "Proposed";
}

export function enrichOpportunity<T extends Opportunity>(o: T): T {
  o.pipelineStage ||= pipelineStageFor(o);
  return o;
}
