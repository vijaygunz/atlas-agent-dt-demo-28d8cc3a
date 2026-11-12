import type { Region } from '@/config/regions';
export type Grade =
  | "Analyst"
  | "Consultant"
  | "Senior Consultant"
  | "Manager"
  | "Senior Manager"
  | "Director";

export const GRADES: Grade[] = [
  "Analyst",
  "Consultant",
  "Senior Consultant",
  "Manager",
  "Senior Manager",
  "Director",
];

export type Capability =
  | "AI & Data"
  | "Cyber"
  | "Cloud"
  | "Strategy"
  | "Risk"
  | "Finance Transformation"
  | "Application Management Services"
  | "Integration"
  | "Platform Engineering"
  | "ERP";

export const CAPABILITIES: Capability[] = [
  "AI & Data",
  "Cyber",
  "Cloud",
  "Strategy",
  "Risk",
  "Finance Transformation",
];

/** Practices added with the firm-wide pool. Kept separate so the original seed cycles stay stable. */
export const EXTENDED_CAPABILITIES: Capability[] = [
  "Application Management Services",
  "Integration",
  "Platform Engineering",
  "ERP",
];

export const ALL_CAPABILITIES: Capability[] = [...CAPABILITIES, ...EXTENDED_CAPABILITIES];

export type Industry = "Banking" | "Government" | "Telco" | "Healthcare" | "Logistics";

export const INDUSTRIES: Industry[] = [
  "Banking",
  "Government",
  "Telco",
  "Healthcare",
  "Logistics",
];

export type Location = "Singapore" | "Client site";

/** Extensible market identifier; the seeded registry owns the current country list. */
export type Country = string;

/** Markets shown in the Regional Managing Partner experience and included in Core AP totals. */
export const RMP_COUNTRIES = [
  "Singapore",
  "Malaysia",
  "Indonesia",
  "Thailand",
  "Philippines",
  "Vietnam",
  "Australia",
] as const;

export function isRmpCountry(country: string): boolean {
  return (RMP_COUNTRIES as readonly string[]).includes(country);
}

export type Clearance = "None" | "Baseline" | "Secret";

export const SKILL_SETS = [
  "PMO",
  "Architect",
  "Full Stack Developer",
  "QC",
  "UI/UX Designer",
  "Front End Developer",
  "Back End Developer",
  "Integration Developer",
] as const;

export type SkillSet = (typeof SKILL_SETS)[number];

export const PRODUCTS = [
  "Salesforce",
  "Adobe",
  "SAP",
  "Sitecore",
  "Oracle",
  "Platform-agnostic",
] as const;

export type Product = (typeof PRODUCTS)[number];

export interface LeavePeriod {
  /** Inclusive week index within the rolling 13-week window. */
  startWeek: number;
  endWeek: number;
  type: "Annual" | "Medical" | "Study" | "Parental";
}

export type LevelBand = Grade | 'Graduate' | 'Intern';
export type LevelGroup = 'Junior' | 'Mid' | 'Senior' | 'Leadership';
export type WorkingDay = 'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri';
export interface WorkforceFields {
  region?: Region;
  offeringPortfolioId: string;
  offeringPortfolio: string;
  offeringId: string;
  subOfferingId: string;
  subOffering: string;
  levelBand: LevelBand;
  levelGroup: LevelGroup;
  employmentType: 'permanent' | 'contractor' | 'secondee';
  contractedFte: 1 | 0.8 | 0.6 | 0.4;
  workingDays: WorkingDay[];
  startDate: string;
  status: 'active' | 'starting' | 'leaving' | 'left';
  contractEndDate?: string;
  /** Restricted: same persona masking as noticePeriod; never use in AI context. */
  leavingDate?: string;
}
export type PractitionerInput = Omit<Practitioner, keyof WorkforceFields> & Partial<WorkforceFields>;

export interface Practitioner extends WorkforceFields {
  id: string;
  name: string;
  grade: Grade;
  capability: Capability;
  industry: Industry;
  location: Location;
  country: Country;
  skillSet: SkillSet;
  product: Product;
  skills: string[];
  clearance: Clearance;
  onLeave: LeavePeriod[];
  /** Restricted field — only visible to authorised roles in the demo. */
  noticePeriod: boolean;
  careerCoach: string;
  practiceManager: string;
  /** Operational Resource Manager owning this person's bookings (distinct from practiceManager). */
  resourceManager: string;
  travelPreference: "Open to travel" | "Limited travel" | "No travel";
  workPreference: "Remote-first" | "Hybrid" | "On-site";
  industryPreference: Industry;
  /** Org hierarchy, derived from capability via the editable hierarchy. */
  businessUnit: string;
  portfolio: string;
  offering: string;
  certs: string[];
  languageSkills: string[];
  pod: string | null;
  /** Contracted base FTE (1.0 full-time; 0.8 / 0.6 part-time). Allocation percent is a share of this. */
  baseFTE: 1 | 0.8 | 0.6;
  /** Restricted field — masked for personas not cleared for sensitive people data. */
  performanceRating: "Exceeds" | "Strong" | "Meets" | "Developing";
  /** Home market (same as country unless seconded). Filled by enrichment. */
  homeCountry: Country;
  city: string;
  timezone: string;
  willingToTravel: boolean;
}

export type AllocationStatus = "confirmed" | "soft-hold";

export interface Allocation {
  region?: Region;
  crossBorder?: boolean;
  chips?: string[];
  purpose?: 'pursuit-support';
  pursuitName?: string;
  opportunityCode?: string;
  workstreamCode?: string;
  billRate?: number;
  costRate?: number;
  hours?: number;
  /** Explicit weekly hourly demand, separate from total booked hours. */
  hoursPerWeek?: number;
  id: string;
  practitionerId: string;
  engagementId: string;
  startWeek: number;
  endWeek: number;
  percent: number;
  status: AllocationStatus;
  /** Optional explicit role reference used to confirm an unfilled role. */
  demandRoleId?: string;
  holdExpiresAt?: string | undefined;
}

export interface ClientConstraints {
  clearance: Clearance;
  onsiteDays: number;
  namedTeam: boolean;
  noOffshoreData: boolean;
}

export interface Engagement {
  region?: Region;
  letterRequiresChangeNotification?: boolean;
  engagementCode?: string;
  opportunityCode?: string;
  workstreams?: {code:string;name:string}[];
  id: string;
  name: string;
  client: string;
  industry: Industry;
  capability: Capability;
  country: Country;
  startDate: string;
  endDate: string;
  soldMarginPct: number;
  marginFloorPct: number;
  partner: string;
  projectManager: string;
  clientConstraints: ClientConstraints;
  businessUnit?: string;
  portfolio?: string;
  offering?: string;
  deliveryModel?: DeliveryModel;
  engagementManagerId?: string;
  /** Operate engagements only; placeholder scope until service catalogue lands. */
  serviceScope?: { services: string[]; slaTier: "Gold" | "Silver" | "Bronze"; coverageHours: string };
}

export type DeliveryModel = "project" | "operate" | "hybrid";

export interface RequiredRole {
  /** Explicit sourcing flag; does not expand a viewer's book access. */
  openToAnyOffering?: boolean;
  offeringId?: string;
  filledCount?: number;
  grade: Grade;
  skillSet: SkillSet;
  product: Product;
  skills: string[];
  clearance: Clearance;
  count: number;
  percent: number;
}

export interface Opportunity {
  region?: Region;
  id: string;
  name: string;
  client: string;
  industry: Industry;
  capability: Capability;
  country: Country;
  probabilityPct: number;
  expectedStartWeek: number;
  durationWeeks: number;
  estimatedValueSgd: number;
  partner: string;
  requiredRoles: RequiredRole[];
  /** Additive to probabilityPct. */
  pipelineStage: "Proposed" | "Verbally sold" | "Sold";
  businessUnit?: string;
  portfolio?: string;
  offering?: string;
}

export type SecondmentStatus = "proposed" | "approved" | "rejected";

export interface CrossBorderSecondment {
  id: string;
  practitionerId: string;
  fromCountry: Country;
  toCountry: Country;
  startWeek: number;
  endWeek: number;
  status: SecondmentStatus;
}

export interface IndependenceFlag {
  practitionerId: string;
  client: string;
  status: "red" | "green";
  reason: string;
}

export type ApprovalStatus =
  | "pending"
  | "approved"
  | "approved-with-change"
  | "rejected"
  | "escalated";

export interface Approval {
  id: string;
  type:
    | "Allocation"
    | "Soft-hold release"
    | "Margin exception"
    | "Independence override"
    | "Bench action"
    | "Coach recommendation"
    | "Name drill-down"
    | "Change proposal";
  subject: string;
  proposedBy: string;
  rationale: string;
  status: ApprovalStatus;
  decisionRationale?: string | undefined;
  decidedBy?: string | undefined;
  createdAt: string;
  decidedAt?: string | undefined;
}

export interface AuditEvent {
  id: string;
  timestamp: string;
  agent: string;
  action: string;
  dataAccessed: string[];
  outcome: string;
  humanOverride: boolean;
}

export interface Week {
  index: number;
  /** Monday of the week, ISO date string. */
  startDate: string;
  weekCommencing: string;
  isoWeek: number;
  fyWeek: number;
  label: string;
}
