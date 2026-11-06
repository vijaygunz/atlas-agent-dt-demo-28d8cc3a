/** Pursuits: bids in progress, before they become pipeline opportunities. Seeded, read-only. */
export type PursuitStage = "Qualify" | "Respond" | "Orals" | "Won" | "Lost";
export type ValueBand = "< S$250k" | "S$250k–1m" | "S$1–5m" | "> S$5m";

export interface Pursuit {
  id: string;
  name: string;
  client: string;
  country: string;
  valueBand: ValueBand;
  stage: PursuitStage;
  pursuitLeadId: string;
  submissionDate: string;
  capabilityQueries: string[];
  /** Practitioner IDs pencilled in for the bid team / proposed delivery team. */
  proposedTeam: string[];
  rfpWindow?: { startDate: string; endDate: string; startWeek: number; forWeeks: number; percent: number };
  rfpOwner?: string;
}

export const pursuits: Pursuit[] = [
  { id: "PU-001", name: "Core Banking AMS Renewal", client: "Bank A", country: "Singapore", valueBand: "> S$5m", stage: "Respond", pursuitLeadId: "Rob", submissionDate: "2026-11-20", capabilityQueries: ["Application Management Services", "ITIL 4"], proposedTeam: ["P-012", "P-FP-MY-004"] },
  { id: "PU-002", name: "Claims Data Platform", client: "Insurer D", country: "Malaysia", valueBand: "S$1–5m", stage: "Orals", pursuitLeadId: "Aisha Rahman", submissionDate: "2026-11-05", capabilityQueries: ["AI & Data", "Databricks"], proposedTeam: ["P-FP-MY-001", "P-FP-MY-011"] },
  { id: "PU-003", name: "S/4HANA Finance Rollout", client: "Retailer E", country: "Indonesia", valueBand: "S$1–5m", stage: "Qualify", pursuitLeadId: "Bima Santoso", submissionDate: "2026-12-12", capabilityQueries: ["ERP", "SAP S/4HANA"], proposedTeam: [] },
  { id: "PU-004", name: "Zero Trust Programme", client: "Agency E", country: "Singapore", valueBand: "S$1–5m", stage: "Respond", pursuitLeadId: "Susan", submissionDate: "2026-11-28", capabilityQueries: ["Cyber", "Zero Trust"], proposedTeam: ["P-002"] },
  { id: "PU-005", name: "Integration Factory Phase 2", client: "Telco AE", country: "Vietnam", valueBand: "S$250k–1m", stage: "Won", pursuitLeadId: "Linh Nguyen", submissionDate: "2026-09-30", capabilityQueries: ["Integration", "MuleSoft"], proposedTeam: ["P-FP-VN-002", "P-FP-VN-012"] },
  { id: "PU-006", name: "Platform SRE Managed Service", client: "Agency AB", country: "Thailand", valueBand: "S$1–5m", stage: "Orals", pursuitLeadId: "Nicha Srisuk", submissionDate: "2026-11-10", capabilityQueries: ["Platform Engineering", "Kubernetes"], proposedTeam: ["P-FP-TH-008"] },
  { id: "PU-007", name: "Hospital Cloud Landing Zone", client: "Hospital G", country: "Philippines", valueBand: "S$250k–1m", stage: "Lost", pursuitLeadId: "Miguel Santos", submissionDate: "2026-09-15", capabilityQueries: ["Cloud", "Azure"], proposedTeam: [] },
  { id: "PU-008", name: "Finance Operating Model", client: "Utility J", country: "Australia", valueBand: "< S$250k", stage: "Qualify", pursuitLeadId: "Sophie Bennett", submissionDate: "2026-12-01", capabilityQueries: ["Strategy", "Operating Model Design"], proposedTeam: [] },
  { id: "PU-009", name: "GenAI Contact Centre", client: "Telco F", country: "Singapore", valueBand: "S$1–5m", stage: "Respond", pursuitLeadId: "Kevin", submissionDate: "2026-11-25", capabilityQueries: ["AI & Data", "GenAI Engineering"], proposedTeam: ["P-061"] },
  { id: "PU-010", name: "Policy Admin AMS", client: "Insurer AF", country: "Philippines", valueBand: "S$1–5m", stage: "Won", pursuitLeadId: "Miguel Santos", submissionDate: "2026-10-01", capabilityQueries: ["Application Management Services"], proposedTeam: ["P-FP-PH-006"] },
];

export const PURSUIT_STAGES: PursuitStage[] = ["Qualify", "Respond", "Orals", "Won", "Lost"];
