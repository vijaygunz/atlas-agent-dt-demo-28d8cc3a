/**
 * Provenance registry: explain(metricId) says where a number comes from so
 * pages can show "How was this calculated?". Descriptions only — no maths here.
 */
import { DEFINITIONS } from "./definitions";
import { weeks } from "./calendar";

export interface Provenance {
  metricId: string;
  label: string;
  sourceEntities: string[];
  filtersApplied: string[];
  asOf: string;
  method: string;
}

type Entry = Omit<Provenance, "metricId" | "asOf">;

const REGISTRY: Record<string, Entry> = {
  "rm.bench": {label:"Bench",sourceEntities:["Practitioner","Allocation","LeavePeriod"],filtersApplied:["Selected book and global filters","Current week"],method:DEFINITIONS.bench.method},
  "rm.ageing": {label:"Bench ageing",sourceEntities:["Practitioner","Allocation","LeavePeriod"],filtersApplied:["Selected book and global filters"],method:DEFINITIONS.bench.method},
  'rm.demand': {label:DEFINITIONS.openDemand.label,sourceEntities:['Opportunity.requiredRoles','Engagement open roles'],filtersApplied:['Current book, global filters and demand scope','13-week average'],method:DEFINITIONS.openDemand.method},
  'rm.availabilityFte': {label:DEFINITIONS.availabilityFte.label,sourceEntities:['Practitioner.workingDays','Allocation','LeavePeriod'],filtersApplied:['Active people in current view'],method:DEFINITIONS.availabilityFte.method},
  'rm.freeDays': {label:DEFINITIONS.freeDays4.label,sourceEntities:['Practitioner.workingDays','Allocation','LeavePeriod'],filtersApplied:['Active headcount','Next four weeks'],method:DEFINITIONS.freeDays4.method},
  "practice.utilisation": { label: "Practice utilisation", sourceEntities: ["Practitioner", "Allocation"], filtersApplied: ["country = Singapore", "next 13 weeks", "people on leave excluded"], method: "Sum of allocated % ÷ available capacity weighted by base FTE." },
  "practice.bench": { label: "Bench count", sourceEntities: ["Practitioner", "Allocation"], filtersApplied: ["country = Singapore", "current week"], method: DEFINITIONS.bench.method },
  "region.utilisation": { label: "Core AP utilisation", sourceEntities: ["Practitioner", "Allocation"], filtersApplied: ["Core AP countries (India excluded)"], method: "Allocated % ÷ available capacity, per country then pooled." },
  "region.headcount": { label: "Firm-wide headcount", sourceEntities: ["Practitioner"], filtersApplied: [], method: "Count of roster records, including the regional firm-wide pool." },
  "demand.skillSet": { label: "Demand vs supply by skill set", sourceEntities: ["Opportunity.requiredRoles", "Practitioner", "Allocation"], filtersApplied: ["country = Singapore", "13 weeks"], method: "Demand = role FTE × probability; supply = free FTE by skill set." },
  "margin.projected": { label: "Projected margin", sourceEntities: ["Engagement", "Allocation", "Grade day rates"], filtersApplied: [], method: "(Fee − staffing cost) ÷ fee, cost from grade day rates × allocated days." },
  "availability.forecast": { label: "Availability forecast", sourceEntities: ["Allocation", "LeavePeriod", "Opportunity"], filtersApplied: ["52 weeks"], method: DEFINITIONS.freeDays.method + " " + DEFINITIONS.availability.method + " Beyond confirmed bookings confidence is Low: only pipeline and expected roll-offs inform the forecast. Indicative RFP members never hold capacity." },
  "profile.industryExperience": { label: "Industry experience", sourceEntities: ["Practitioner.projectHistory"], filtersApplied: [], method: "Sum of project durations per industry, in years." },
  "portfolio.engagements": { label: "Engagement Manager portfolio", sourceEntities: ["Engagement"], filtersApplied: ["engagementManagerId"], method: "Engagements assigned to the manager." },
  "pursuits.count": { label: "Active pursuits", sourceEntities: ["Pursuit"], filtersApplied: ["stage not Won/Lost"], method: "Count of pursuits still in Qualify, Respond or Orals." },
};

export function explain(metricId: string): Provenance {
  const e = REGISTRY[metricId];
  const asOf = weeks[0]?.startDate ?? new Date().toISOString().slice(0, 10);
  if (!e) return { metricId, label: metricId, sourceEntities: [], filtersApplied: [], asOf, method: "No provenance registered for this metric yet." };
  return { metricId, asOf, ...e };
}

export function registerProvenance(metricId: string, entry: Entry) {
  REGISTRY[metricId] = entry;
}

export const PROVENANCE_IDS = Object.keys(REGISTRY);
