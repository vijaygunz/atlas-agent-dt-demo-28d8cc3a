import { enrichEngagement, extendFirmPool } from "./firm-pool";
import { enrichOpportunity, enrichPractitioner } from "./rm-fields";
import { enrichWorkforceFields } from './workforce-fields';
import { withRmAuditContext } from './rm-audit-context';
import { enrichCommercialAllocation } from './commercial';
import { registerEmitter } from './remote/bus';
import { regionalArray } from './regional-array';
import { getSeaData } from './sea-seed';

/** Placeholders filled by enrichPractitioner() at the end of this module. */
const RM_BLANK = {
  resourceManager: "",
  travelPreference: "" as Practitioner["travelPreference"],
  workPreference: "" as Practitioner["workPreference"],
  industryPreference: "" as Practitioner["industryPreference"],
  businessUnit: "",
  portfolio: "",
  offering: "",
  certs: undefined as unknown as string[],
  languageSkills: undefined as unknown as string[],
  pod: undefined as unknown as string | null,
  baseFTE: undefined as unknown as 1 | 0.8 | 0.6,
  performanceRating: undefined as unknown as Practitioner["performanceRating"],
  homeCountry: "",
  city: "",
  timezone: "",
  willingToTravel: undefined as unknown as boolean,
};
import { WINDOW_WEEKS, weekDate, weeks } from "./calendar";
import { createRng } from "./random";
import { independenceId } from "./remote/mappers";
import {
  allocationToRow,
  approvalToRow,
  auditToRow,
  independenceToRow,
  secondmentToRow,
} from "./remote/mappers";
import { makeSynced } from "./remote/sync";
import {
  CAPABILITIES,
  GRADES,
  INDUSTRIES,
  type Product,
  type SkillSet,
  type Allocation,
  type Approval,
  type AuditEvent,
  type Capability,
  type Clearance,
  type Country,
  type CrossBorderSecondment,
  type Engagement,
  type Grade,
  type IndependenceFlag,
  type Industry,
  type LeavePeriod,
  type Opportunity,
  type Practitioner,
} from "./types";

const rng = createRng(20260921);

export interface CountryProfile {
  country: Country;
  offeringLead: string;
  offeringLeadTitle: string;
}

/** The current demo markets live in data, so selectors and screens remain list-agnostic. */
export const countryProfiles: CountryProfile[] = [
  { country: "Singapore", offeringLead: "Kevin", offeringLeadTitle: "Singapore Offering Lead, AI & Data practice" },
  { country: "Malaysia", offeringLead: "Aisha Rahman", offeringLeadTitle: "Malaysia Offering Lead, Cloud practice" },
  { country: "Indonesia", offeringLead: "Bima Santoso", offeringLeadTitle: "Indonesia Offering Lead, Strategy practice" },
  { country: "Thailand", offeringLead: "Nicha Srisuk", offeringLeadTitle: "Thailand Offering Lead, Cyber practice" },
  { country: "Philippines", offeringLead: "Miguel Santos", offeringLeadTitle: "Philippines Offering Lead, Cloud practice" },
  { country: "Vietnam", offeringLead: "Linh Nguyen", offeringLeadTitle: "Vietnam Offering Lead, AI & Data practice" },
  { country: "Australia", offeringLead: "Sophie Bennett", offeringLeadTitle: "Australia Offering Lead, Strategy practice" },
  { country: "India", offeringLead: "Ananya Iyer", offeringLeadTitle: "India Offering Lead, Cloud practice" },
];

/* ------------------------------------------------------------------ names */

const FIRST_NAMES = [
  "Wei Ming", "Siti", "Arjun", "Rachel", "Daniel", "Nurul", "Kavitha", "Jun Hao",
  "Priya", "Marcus", "Hui Ling", "Faizal", "Aaron", "Xin Yi", "Ramesh", "Grace",
  "Zhi Hao", "Nadia", "Vikram", "Charmaine", "Terence", "Aishah", "Divya", "Ryan",
  "Mei Ling", "Haziq", "Anand", "Joanne", "Kai Wen", "Farhana", "Sanjay", "Elaine",
  "Boon Keng", "Izzati", "Rohit", "Samantha", "Yong Sheng", "Amirah", "Deepak",
  "Cheryl", "Jia Hui", "Shafiq", "Nikhil", "Lydia", "Wen Jie", "Suhaila", "Karthik",
  "Valerie", "Ming Kai", "Zainab",
];

const LAST_NAMES = [
  "Tan", "Lim", "Lee", "Ng", "Wong", "Chan", "Koh", "Goh", "Sim", "Teo",
  "Bin Rahman", "Binte Yusof", "Ismail", "Subramaniam", "Nair", "Menon", "Raj",
  "Pillai", "D'Cruz", "Fernandez", "Chua", "Ong", "Yeo", "Low", "Toh", "Heng",
];

export const SKILLS = [
  "Databricks", "MAS TRM", "PDPA", "Python", "Azure", "Power BI", "AWS", "GCP",
  "Snowflake", "Kubernetes", "Zero Trust", "SOC Operations", "IAM", "SAP S/4HANA",
  "Oracle Fusion", "IFRS 17", "Financial Modelling", "Operating Model Design",
  "Basel III", "Cloud FinOps", "MLOps", "LLM Engineering", "Data Governance",
  "Threat Modelling", "OT Security", "Process Mining", "Tableau", "Terraform",
];

const CAPABILITY_SKILLS: Record<Capability, string[]> = {
  "Application Management Services": ["ITIL 4", "ServiceNow", "Incident Management", "SLA Management", "Run Operations"],
  Integration: ["MuleSoft", "API Design", "Kafka", "Boomi", "Event-driven Architecture"],
  "Platform Engineering": ["Kubernetes", "Terraform", "GitOps", "Platform SRE", "AWS"],
  ERP: ["SAP S/4HANA", "Oracle Fusion", "SAP BTP", "Workday", "ERP Migration"],
  "AI & Data": ["Databricks", "Python", "Snowflake", "MLOps", "LLM Engineering", "Power BI", "Data Governance", "Tableau"],
  Cyber: ["MAS TRM", "Zero Trust", "SOC Operations", "IAM", "Threat Modelling", "OT Security", "PDPA"],
  Cloud: ["Azure", "AWS", "GCP", "Kubernetes", "Terraform", "Cloud FinOps"],
  Strategy: ["Operating Model Design", "Financial Modelling", "Process Mining"],
  Risk: ["Basel III", "MAS TRM", "PDPA", "Data Governance"],
  "Finance Transformation": ["SAP S/4HANA", "Oracle Fusion", "IFRS 17", "Financial Modelling", "Process Mining"],
};

const GRADE_MIX: Array<[Grade, number]> = [
  ["Analyst", 25],
  ["Consultant", 35],
  ["Senior Consultant", 25],
  ["Manager", 20],
  ["Senior Manager", 10],
  ["Director", 5],
];

const LEADERS = [
  "Priscilla Yeo", "Andrew Krishnan", "Michelle Tan", "Hafiz Osman", "Serena Lau",
  "Jonathan Ee", "Rohan Mehta", "Clara Sim", "Desmond Foo", "Ayesha Karim",
];

const PRACTITIONER_SKILL_SET_CYCLE: SkillSet[] = [
  "Architect",
  "Integration Developer",
  "PMO",
  "PMO",
  "UI/UX Designer",
  "UI/UX Designer",
  "QC",
  "QC",
  "Front End Developer",
  "Front End Developer",
  "Front End Developer",
  "Back End Developer",
  "Back End Developer",
  "Back End Developer",
  "Back End Developer",
  "Full Stack Developer",
  "Full Stack Developer",
  "Full Stack Developer",
  "Full Stack Developer",
  "Full Stack Developer",
];

const OPPORTUNITY_SKILL_SET_CYCLE: SkillSet[] = [
  "Architect",
  "Integration Developer",
  "Architect",
  "Integration Developer",
  "Architect",
  "Integration Developer",
  "Architect",
  "Integration Developer",
  "Full Stack Developer",
  "Back End Developer",
];

const PRACTITIONER_PRODUCT_CYCLE: Product[] = [
  "Sitecore",
  "Oracle",
  "Oracle",
  "Adobe",
  "Adobe",
  "Adobe",
  "Platform-agnostic",
  "Platform-agnostic",
  "Platform-agnostic",
  "SAP",
  "SAP",
  "SAP",
  "SAP",
  "SAP",
  "Salesforce",
  "Salesforce",
  "Salesforce",
  "Salesforce",
  "Salesforce",
  "Salesforce",
];

const OPPORTUNITY_PRODUCT_CYCLE: Product[] = [
  "Sitecore",
  "Sitecore",
  "Adobe",
  "Sitecore",
  "Salesforce",
  "SAP",
  "Sitecore",
  "Adobe",
  "Salesforce",
  "SAP",
];

function makeName(index: number): string {
  const first = FIRST_NAMES[(index * 7 + rng.int(0, 3)) % FIRST_NAMES.length]!;
  const last = LAST_NAMES[(index * 5 + rng.int(0, 2)) % LAST_NAMES.length]!;
  return `${first} ${last}`;
}

/* ---------------------------------------------------------- practitioners */

function buildPractitioners(): Practitioner[] {
  const gradePool: Grade[] = [];
  GRADE_MIX.forEach(([grade, count]) => {
    for (let i = 0; i < count; i += 1) gradePool.push(grade);
  });

  return gradePool.map((grade, i) => {
    const capability = CAPABILITIES[i % CAPABILITIES.length]!;
    const industry = INDUSTRIES[(i * 3) % INDUSTRIES.length]! as Industry;
    const core = CAPABILITY_SKILLS[capability];
    const skills = Array.from(
      new Set([...rng.pickMany(core, rng.int(2, 4)), ...rng.pickMany(SKILLS, rng.int(1, 2))]),
    ).slice(0, 6);

    const clearance: Clearance = rng.chance(0.12)
      ? "Secret"
      : rng.chance(0.45)
        ? "Baseline"
        : "None";

    const onLeave: LeavePeriod[] = [];
    if (rng.chance(0.22)) {
      const startWeek = rng.int(0, WINDOW_WEEKS - 2);
      onLeave.push({
        startWeek,
        endWeek: Math.min(WINDOW_WEEKS - 1, startWeek + rng.int(0, 1)),
        type: rng.pick(["Annual", "Medical", "Study", "Parental"] as const),
      });
    }

    return enrichWorkforceFields({
      id: `P-${String(i + 1).padStart(3, "0")}`,
      name: makeName(i),
      grade,
      capability,
      industry,
      location: rng.chance(0.3) ? "Client site" : "Singapore",
      country: "Singapore",
      skillSet: PRACTITIONER_SKILL_SET_CYCLE[i % PRACTITIONER_SKILL_SET_CYCLE.length]!,
      product: PRACTITIONER_PRODUCT_CYCLE[i % PRACTITIONER_PRODUCT_CYCLE.length]!,
      skills,
      clearance,
      onLeave,
      noticePeriod: rng.chance(0.05),
      careerCoach: rng.pick(LEADERS),
      practiceManager: rng.pick(LEADERS),
      ...RM_BLANK,
    });
  });
}

export let practitioners: Practitioner[] = buildPractitioners();

const REGIONAL_FIRST_NAMES: Record<string, string[]> = {
  Malaysia: ["Amir", "Nur Aina", "Wei Jian", "Farah", "Haris", "Mei Xin"],
  Indonesia: ["Adi", "Putri", "Dimas", "Sari", "Rizky", "Ayu"],
  Thailand: ["Anan", "Pim", "Kiet", "Mali", "Narin", "Suda"],
  Philippines: ["Paolo", "Mika", "Luis", "Ana", "Rafael", "Bea"],
  Vietnam: ["Minh", "Trang", "Quang", "Mai", "Duc", "Lan"],
  Australia: ["Olivia", "Jack", "Sophie", "Liam", "Amelia", "Noah", "Charlotte", "Ethan"],
  India: ["Ananya", "Aarav", "Meera", "Rohan", "Ishita", "Vikram", "Kavya", "Arjun"],
};

const REGIONAL_LAST_NAMES: Record<string, string[]> = {
  Malaysia: ["Rahman", "Tan", "Ismail", "Lim", "Aziz", "Ong"],
  Indonesia: ["Pratama", "Sari", "Wijaya", "Putri", "Santoso", "Halim"],
  Thailand: ["Chai", "Sukhum", "Kittisak", "Srisuk", "Wattan", "Anan"],
  Philippines: ["Santos", "Reyes", "Cruz", "Garcia", "Mendoza", "Ramos"],
  Vietnam: ["Nguyen", "Tran", "Le", "Pham", "Hoang", "Vo"],
  Australia: ["Bennett", "Clarke", "Nguyen", "Wilson", "Taylor", "Singh"],
  India: ["Iyer", "Sharma", "Patel", "Rao", "Menon", "Kapoor"],
};

const COUNTRY_CODES: Record<string, string> = {
  Malaysia: "MY", Indonesia: "ID", Thailand: "TH", Philippines: "PH",
  Vietnam: "VN", Australia: "AU", India: "IN",
};

const COUNTRY_HEADCOUNT: Record<string, number> = {
  Malaysia: 24, Indonesia: 23, Thailand: 22, Philippines: 25,
  Vietnam: 24, Australia: 26, India: 30,
};

const COUNTRY_GRADE_MIX: Record<string, Grade[]> = {
  Malaysia: ["Analyst", "Consultant", "Consultant", "Senior Consultant", "Senior Consultant", "Manager", "Senior Manager", "Director"],
  Thailand: ["Analyst", "Consultant", "Consultant", "Senior Consultant", "Senior Consultant", "Manager", "Senior Manager", "Director"],
  Indonesia: ["Analyst", "Analyst", "Consultant", "Consultant", "Consultant", "Senior Consultant", "Manager", "Senior Manager"],
  Philippines: ["Analyst", "Analyst", "Analyst", "Consultant", "Consultant", "Senior Consultant", "Manager", "Senior Manager"],
  Vietnam: ["Analyst", "Analyst", "Consultant", "Consultant", "Consultant", "Senior Consultant", "Manager", "Director"],
  Australia: ["Consultant", "Senior Consultant", "Manager", "Manager", "Senior Manager", "Senior Manager", "Director", "Director"],
  India: ["Analyst", "Consultant", "Consultant", "Senior Consultant", "Senior Consultant", "Manager", "Senior Manager", "Director"],
};

const COUNTRY_SKILL_MIX: Record<string, SkillSet[]> = {
  Malaysia: ["PMO", "Architect", "Full Stack Developer", "QC", "Front End Developer", "Back End Developer", "Integration Developer"],
  Thailand: ["PMO", "Architect", "Full Stack Developer", "QC", "UI/UX Designer", "Front End Developer", "Back End Developer", "Integration Developer"],
  Indonesia: ["Full Stack Developer", "Full Stack Developer", "Front End Developer", "Front End Developer", "Back End Developer", "QC", "Integration Developer", "PMO"],
  Philippines: ["Full Stack Developer", "Full Stack Developer", "Front End Developer", "Front End Developer", "Back End Developer", "QC", "UI/UX Designer", "Integration Developer"],
  Vietnam: ["Full Stack Developer", "Full Stack Developer", "Front End Developer", "Front End Developer", "Back End Developer", "Integration Developer", "QC", "Architect"],
  Australia: ["Architect", "Architect", "Architect", "PMO", "PMO", "PMO", "Full Stack Developer", "Integration Developer"],
  India: ["Back End Developer", "Back End Developer", "Back End Developer", "Integration Developer", "Integration Developer", "QC", "QC", "Full Stack Developer", "Front End Developer", "Architect"],
};

countryProfiles.slice(1).forEach(({ country, offeringLead }, countryIndex) => {
  const firstNames = REGIONAL_FIRST_NAMES[country] ?? ["Alex"];
  const lastNames = REGIONAL_LAST_NAMES[country] ?? ["Lee"];
  const gradeMix = COUNTRY_GRADE_MIX[country] ?? GRADES;
  const skillMix = COUNTRY_SKILL_MIX[country] ?? PRACTITIONER_SKILL_SET_CYCLE;
  const headcount = COUNTRY_HEADCOUNT[country] ?? 24;
  for (let i = 0; i < headcount; i += 1) {
    const capability = CAPABILITIES[(i + countryIndex) % CAPABILITIES.length]!;
    const industry = INDUSTRIES[(i * 2 + countryIndex) % INDUSTRIES.length]!;
    practitioners.push(enrichWorkforceFields({
      id: `P-${COUNTRY_CODES[country] ?? country.slice(0, 2).toUpperCase()}-${String(i + 1).padStart(2, "0")}`,
      name: `${firstNames[i % firstNames.length]} ${lastNames[(i + countryIndex) % lastNames.length]}`,
      grade: gradeMix[(i + countryIndex) % gradeMix.length]!,
      capability,
      industry,
      location: i % 3 === 0 ? "Client site" : "Singapore",
      country,
      skillSet: skillMix[(i * 3 + countryIndex) % skillMix.length]!,
      product: PRACTITIONER_PRODUCT_CYCLE[(i * 2 + countryIndex) % PRACTITIONER_PRODUCT_CYCLE.length]!,
      skills: rng.pickMany(CAPABILITY_SKILLS[capability], 3),
      clearance: i % 4 === 0 ? "Baseline" : "None",
      onLeave: i === 6 ? [{ startWeek: 4, endWeek: 5, type: "Annual" }] : [],
      noticePeriod: false,
      careerCoach: offeringLead,
      practiceManager: offeringLead,
      ...RM_BLANK,
    }));
  }
});

/* ------------------------------------------------------------ engagements */

const ENGAGEMENT_SEEDS: Array<{
  client: string;
  name: string;
  industry: Industry;
  capability: Capability;
  clearance: Clearance;
  country?: Country;
}> = [
  { client: "Bank A", name: "Core Banking Cloud Migration", industry: "Banking", capability: "Cloud", clearance: "Baseline" },
  { client: "Bank A", name: "MAS TRM Uplift", industry: "Banking", capability: "Cyber", clearance: "Baseline" },
  { client: "Statutory Board B", name: "National Data Platform", industry: "Government", capability: "AI & Data", clearance: "Secret" },
  { client: "Statutory Board B", name: "Digital Services Review", industry: "Government", capability: "Strategy", clearance: "Baseline" },
  { client: "Telco C", name: "Network AI Operations", industry: "Telco", capability: "AI & Data", clearance: "None" },
  { client: "Telco C", name: "Finance Close Automation", industry: "Telco", capability: "Finance Transformation", clearance: "None" },
  { client: "Healthcare Cluster D", name: "Patient Data Governance", industry: "Healthcare", capability: "Risk", clearance: "Baseline" },
  { client: "Healthcare Cluster D", name: "Clinical Cloud Landing Zone", industry: "Healthcare", capability: "Cloud", clearance: "Baseline" },
  { client: "Logistics Group E", name: "Supply Chain Control Tower", industry: "Logistics", capability: "AI & Data", clearance: "None" },
  { client: "Logistics Group E", name: "Cyber Resilience Programme", industry: "Logistics", capability: "Cyber", clearance: "None" },
  { client: "Insurer F", name: "IFRS 17 Remediation", industry: "Banking", capability: "Finance Transformation", clearance: "None" },
  { client: "Ministry G", name: "Zero Trust Architecture", industry: "Government", capability: "Cyber", clearance: "Secret" },
  { client: "Malaysia Bank H", name: "Digital Lending Modernisation", industry: "Banking", capability: "Cloud", clearance: "Baseline", country: "Malaysia" },
  { client: "Malaysia Energy I", name: "Data Platform Renewal", industry: "Government", capability: "AI & Data", clearance: "None", country: "Malaysia" },
  { client: "Indonesia Bank J", name: "Risk Analytics Transformation", industry: "Banking", capability: "Risk", clearance: "Baseline", country: "Indonesia" },
  { client: "Indonesia Telco K", name: "Customer AI Programme", industry: "Telco", capability: "AI & Data", clearance: "None", country: "Indonesia" },
  { client: "Thailand Retail L", name: "Cloud Commerce Platform", industry: "Logistics", capability: "Cloud", clearance: "None", country: "Thailand" },
  { client: "Thailand Health M", name: "Cyber Resilience Review", industry: "Healthcare", capability: "Cyber", clearance: "Baseline", country: "Thailand" },
  { client: "Philippines Bank N", name: "Finance Transformation", industry: "Banking", capability: "Finance Transformation", clearance: "None", country: "Philippines" },
  { client: "Philippines Telco O", name: "Operating Model Reset", industry: "Telco", capability: "Strategy", clearance: "None", country: "Philippines" },
  { client: "Vietnam Logistics P", name: "Supply Chain Intelligence", industry: "Logistics", capability: "AI & Data", clearance: "None", country: "Vietnam" },
  { client: "Vietnam Bank Q", name: "Core Security Uplift", industry: "Banking", capability: "Cyber", clearance: "Baseline", country: "Vietnam" },
];

const REGIONAL_ENGAGEMENTS: Record<string, Array<[string, string, Industry, Capability, Clearance]>> = {
  Malaysia: [
    ["Meridian Bank Malaysia", "Digital Lending Renewal", "Banking", "Cloud", "Baseline"],
    ["Peninsula Energy", "Enterprise Data Foundation", "Government", "AI & Data", "None"],
    ["Kelana Health Network", "Patient Journey Redesign", "Healthcare", "Strategy", "Baseline"],
  ],
  Indonesia: [
    ["Nusantara Finance", "Risk Analytics Modernisation", "Banking", "Risk", "Baseline"],
    ["Garuda Digital Networks", "Customer Intelligence Platform", "Telco", "AI & Data", "None"],
    ["Archipelago Freight", "Cloud Operations Renewal", "Logistics", "Cloud", "None"],
  ],
  Thailand: [
    ["Siam Commerce Collective", "Omnichannel Platform", "Logistics", "Cloud", "None"],
    ["Chao Phraya Health", "Cyber Resilience Programme", "Healthcare", "Cyber", "Baseline"],
    ["Rattanakosin Bank", "Finance Close Transformation", "Banking", "Finance Transformation", "None"],
  ],
  Philippines: [
    ["Luzon Mutual Bank", "Finance Transformation", "Banking", "Finance Transformation", "None"],
    ["Bayan Communications", "Digital Operating Model", "Telco", "Strategy", "None"],
    ["Islands Health Alliance", "Cloud Care Platform", "Healthcare", "Cloud", "Baseline"],
  ],
  Vietnam: [
    ["Mekong Logistics", "Supply Chain Intelligence", "Logistics", "AI & Data", "None"],
    ["Lotus Commercial Bank", "Core Security Uplift", "Banking", "Cyber", "Baseline"],
    ["Viet Horizon Telecom", "Customer Platform Renewal", "Telco", "Cloud", "None"],
  ],
  Australia: [
    ["Southern Cross Bank", "Enterprise Architecture Reset", "Banking", "Strategy", "Baseline"],
    ["Harbour Health Group", "Clinical Operating Model", "Healthcare", "Strategy", "Baseline"],
    ["Coral Energy Network", "Cloud Governance Programme", "Government", "Cloud", "None"],
    ["Southern Freight Co", "Finance Transformation", "Logistics", "Finance Transformation", "None"],
    ["Wattle Telecommunications", "Cyber Target Operating Model", "Telco", "Cyber", "Baseline"],
  ],
  India: [
    ["Saffron Digital Bank", "Core Platform Engineering", "Banking", "Cloud", "Baseline"],
    ["Bharat Health Systems", "Data Integration Factory", "Healthcare", "AI & Data", "None"],
    ["Deccan Telecom", "Network Automation", "Telco", "Cloud", "None"],
    ["Indus Logistics Grid", "Quality Engineering Hub", "Logistics", "Risk", "None"],
    ["Civic Services India", "Citizen Platform Delivery", "Government", "AI & Data", "Baseline"],
  ],
};

Object.entries(REGIONAL_ENGAGEMENTS).forEach(([country, rows]) => {
  const existing = ENGAGEMENT_SEEDS.filter((seed) => seed.country === country).length;
  rows.slice(0, Math.max(0, 5 - existing)).forEach(([client, name, industry, capability, clearance]) => {
    ENGAGEMENT_SEEDS.push({ client, name, industry, capability, clearance, country });
  });
});

export let engagements: Engagement[] = ENGAGEMENT_SEEDS.map((seed, i) => {
  const startWeek = rng.int(-6, 2);
  const endWeek = startWeek + rng.int(10, 24);
  const deliberateMarginEscalation = seed.country === "Australia" && seed.client === "Southern Cross Bank";
  const soldMarginPct = deliberateMarginEscalation ? 28 : rng.int(31, 46);
  return {
    id: `E-${String(i + 1).padStart(3, "0")}`,
    name: seed.name,
    client: seed.client,
    industry: seed.industry,
    capability: seed.capability,
    country: seed.country ?? "Singapore",
    startDate: weekDate(Math.max(0, startWeek)),
    endDate: weekDate(Math.min(WINDOW_WEEKS - 1, endWeek)),
    soldMarginPct,
    marginFloorPct: deliberateMarginEscalation ? 34 : soldMarginPct - rng.int(6, 12),
    partner: rng.pick(LEADERS),
    projectManager: rng.pick(LEADERS),
    clientConstraints: {
      clearance: seed.clearance,
      onsiteDays: rng.int(0, 4),
      namedTeam: rng.chance(0.4),
      noOffshoreData: seed.industry === "Government" || rng.chance(0.3),
    },
  } satisfies Engagement;
});

/* ------------------------------------------------------------ allocations */

/**
 * Allocations are seeded to land overall utilisation near 74%, with a
 * deliberate Manager dip in weeks 3-5 and a visible bench cohort.
 */
function buildAllocations(): Allocation[] {
  const out: Allocation[] = [];
  let counter = 1;

  const add = (
    practitionerId: string,
    engagementId: string,
    startWeek: number,
    endWeek: number,
    percent: number,
  ) => {
    if (endWeek < startWeek) return;
    const softHold = rng.chance(0.18);
    out.push({
      id: `A-${String(counter++).padStart(4, "0")}`,
      practitionerId,
      engagementId,
      startWeek,
      endWeek,
      percent,
      status: softHold ? "soft-hold" : "confirmed",
      holdExpiresAt: softHold ? weekDate(Math.min(WINDOW_WEEKS - 1, startWeek + 1)) : undefined,
    });
  };

  // Bench cohort: 12 practitioners with >5 unallocated days over weeks 0-2.
  const benchIds = new Set(
    practitioners.filter((_, i) => i % 10 === 4).slice(0, 12).map((p) => p.id),
  );

  practitioners.forEach((p, i) => {
    const matching = engagements.filter(
      (e) => e.capability === p.capability || e.industry === p.industry,
    );
    const engagement = matching.length > 0 ? rng.pick(matching) : rng.pick(engagements);
    const isRegionalBench =
      (p.country === "Philippines" && i % 3 === 0) ||
      (p.country === "Indonesia" && i % 7 === 0) ||
      (!["Singapore", "India", "Philippines", "Indonesia"].includes(p.country) && i % 12 === 0);
    const isBench = benchIds.has(p.id) || isRegionalBench;
    const managerDip = p.grade === "Manager" && i % 4 !== 0;

    if (isBench) {
      // Only lightly loaded later in the window.
      add(p.id, engagement.id, rng.int(4, 7), WINDOW_WEEKS - 1, rng.int(50, 80));
      return;
    }

    const participationRate = p.country === "India" ? 1 : p.country === "Philippines" ? 0.78 : 0.94;
    if (!rng.chance(participationRate)) return; // fully unallocated tail

    const start = rng.chance(0.97) ? 0 : 1;
    const end = rng.chance(0.78) ? WINDOW_WEEKS - 1 : rng.int(7, 11);
    const percent = p.country === "India"
      ? rng.pick([90, 100, 100, 100])
      : p.country === "Philippines"
        ? rng.pick([50, 60, 70, 80])
        : rng.pick([70, 80, 80, 90, 90, 100]);

    if (managerDip) {
      // Split around weeks 3-5 to create the Manager availability dip.
      add(p.id, engagement.id, start, 2, percent);
      add(p.id, engagement.id, 6, end, percent);
    } else {
      add(p.id, engagement.id, start, end, percent);
      if (rng.chance(0.15)) {
        const second = rng.pick(engagements);
        add(p.id, second.id, rng.int(2, 8), WINDOW_WEEKS - 1, 20);
      }
    }
  });


  return out;
}

export let allocations: Allocation[] = makeSynced(buildAllocations(), {
  table: "allocations",
  toRow: allocationToRow,
});

/* ----------------------------------------------------------- opportunities */

export let opportunities: Opportunity[] = Array.from({ length: 10 }, (_, i) => {
  const seed = ENGAGEMENT_SEEDS[(i * 3) % ENGAGEMENT_SEEDS.length]!;
  const capability = CAPABILITIES[i % CAPABILITIES.length]!;
  const roleCount = rng.int(2, 3);
  return {
    id: `O-${String(i + 1).padStart(3, "0")}`,
    name: `${capability} Programme — Phase ${rng.int(1, 3)}`,
    client: seed.client,
    industry: seed.industry,
    capability,
    country: "Singapore",
    probabilityPct: rng.pick([20, 30, 40, 50, 60, 70, 80, 90]),
    expectedStartWeek: rng.int(2, WINDOW_WEEKS - 2),
    durationWeeks: rng.int(6, 20),
    estimatedValueSgd: rng.int(4, 32) * 100_000,
    partner: rng.pick(LEADERS),
    requiredRoles: Array.from({ length: roleCount }, (_unused, r) => {
      // Every third pursuit carries one deliberately hard-to-fill role.
      const hard = i % 3 === 1 && r === 0;
      return {
      // Weighted to the delivery grades a pursuit actually asks for.
      grade: hard
        ? "Senior Manager"
        : rng.pick([
        "Analyst",
        "Consultant",
        "Consultant",
        "Senior Consultant",
        "Senior Consultant",
        "Manager",
        "Senior Manager",
      ] as const),
      skillSet:
        OPPORTUNITY_SKILL_SET_CYCLE[
          (i * 2 + r) % OPPORTUNITY_SKILL_SET_CYCLE.length
        ]!,
      product: OPPORTUNITY_PRODUCT_CYCLE[(i * 2 + r) % OPPORTUNITY_PRODUCT_CYCLE.length]!,
      skills: rng.pickMany(CAPABILITY_SKILLS[capability], hard ? 4 : rng.int(1, 3)),
      clearance: hard
        ? ("Secret" as const)
        : rng.pick(["None", "None", "Baseline", "Baseline", "Secret"] as const),
      count: hard ? 3 : rng.int(2, 4),
      percent: rng.pick([50, 80, 100]),
      };
    }),
    pipelineStage: "" as Opportunity["pipelineStage"],
  } satisfies Opportunity;
});

countryProfiles.slice(1).forEach(({ country }, countryIndex) => {
  const localEngagements = engagements.filter((engagement) => engagement.country === country);
  const opportunityCount = country === "Australia" || country === "India" ? 6 : 5;
  for (let i = 0; i < opportunityCount; i += 1) {
    const engagement = localEngagements[i % localEngagements.length];
    if (!engagement) continue;
    const capability = CAPABILITIES[(countryIndex + i + 1) % CAPABILITIES.length]!;
    opportunities.push({
      id: `O-${COUNTRY_CODES[country] ?? country.slice(0, 2).toUpperCase()}-${i + 1}`,
      name: `${capability} Growth Programme — ${country}`,
      client: engagement.client,
      industry: engagement.industry,
      capability,
      country,
      probabilityPct: [30, 45, 60, 75, 85, 55][(countryIndex + i) % 6]!,
      expectedStartWeek: 2 + ((countryIndex + i * 2) % 7),
      durationWeeks: 8 + i * 2,
      estimatedValueSgd: (8 + countryIndex * 2 + i * 3) * 100_000,
      partner: engagement.partner,
      requiredRoles: [
        {
          grade: GRADES[(countryIndex + i + 2) % GRADES.length]!,
          skillSet: country === "Vietnam" && i === 0 ? "Architect" : PRACTITIONER_SKILL_SET_CYCLE[(countryIndex + i * 4) % PRACTITIONER_SKILL_SET_CYCLE.length]!,
          product: PRACTITIONER_PRODUCT_CYCLE[(countryIndex * 3 + i) % PRACTITIONER_PRODUCT_CYCLE.length]!,
          skills: rng.pickMany(CAPABILITY_SKILLS[capability], 2),
          clearance: i === 2 ? "Baseline" : "None",
          count: country === "Vietnam" && i === 0 ? 4 : 2 + (i % 2),
          percent: i === 1 ? 80 : 100,
        },
      ],
      pipelineStage: "" as Opportunity["pipelineStage"],
    });
  }
});

export let crossBorderSecondments: CrossBorderSecondment[] = makeSynced(
  [
    { id: "CBS-001", practitionerId: "P-MY-01", fromCountry: "Malaysia", toCountry: "Singapore", startWeek: 1, endWeek: 7, status: "approved" },
    { id: "CBS-002", practitionerId: "P-007", fromCountry: "Singapore", toCountry: "Vietnam", startWeek: 3, endWeek: 10, status: "proposed" },
    { id: "CBS-003", practitionerId: "P-ID-03", fromCountry: "Indonesia", toCountry: "Thailand", startWeek: 2, endWeek: 8, status: "approved" },
    { id: "CBS-004", practitionerId: "P-TH-05", fromCountry: "Thailand", toCountry: "Malaysia", startWeek: 5, endWeek: 12, status: "proposed" },
    { id: "CBS-005", practitionerId: "P-PH-02", fromCountry: "Philippines", toCountry: "Vietnam", startWeek: 0, endWeek: 6, status: "approved" },
    { id: "CBS-006", practitionerId: "P-VN-04", fromCountry: "Vietnam", toCountry: "Indonesia", startWeek: 6, endWeek: 12, status: "proposed" },
    { id: "CBS-007", practitionerId: "P-IN-06", fromCountry: "India", toCountry: "Australia", startWeek: 2, endWeek: 11, status: "approved" },
    { id: "CBS-008", practitionerId: "P-AU-04", fromCountry: "Australia", toCountry: "Singapore", startWeek: 4, endWeek: 12, status: "proposed" },
    { id: "CBS-009", practitionerId: "P-001", fromCountry: "Singapore", toCountry: "India", startWeek: 5, endWeek: 12, status: "proposed" },
  ],
  { table: "cross_border_secondments", toRow: secondmentToRow },
);

/* ------------------------------------------------------------ independence */

export let independenceFlags: IndependenceFlag[] = makeSynced(
  countryProfiles.flatMap(({ country }, countryIndex) => {
    const localPeople = practitioners.filter((person) => person.country === country);
    const localEngagements = engagements.filter((engagement) => engagement.country === country);
    return localPeople.filter((_, index) => index % 8 === 0).map((person, index) => {
      const deliberateConflict = country === "Australia" && index === 0;
      return {
        practitionerId: person.id,
        client: localEngagements[(index + countryIndex) % localEngagements.length]?.client ?? "Regional client",
        status: deliberateConflict ? "red" : "green",
        reason: deliberateConflict
          ? "Personal financial interest declared against this client group"
          : "Independence check cleared — no conflicts on record",
      } satisfies IndependenceFlag;
    });
  }),
  { table: "independence_flags", toRow: independenceToRow, keyOf: independenceId },
);

/* --------------------------------------------------------------- approvals */

const AGENTS = ["Scheduler Agent", "Bench Agent", "Margin Agent", "Compliance Agent"];

function isoAgo(hours: number): string {
  return new Date(Date.now() - hours * 3600_000).toISOString();
}

export let approvals: Approval[] = makeSynced(
  Array.from({ length: 14 }, (_, i) => {
  const p = practitioners[(i * 9) % practitioners.length]!;
  const e = engagements[(i * 5) % engagements.length]!;
  const status: Approval["status"] =
    i < 6
      ? "pending"
      : (["approved", "approved-with-change", "rejected", "escalated"] as const)[i % 4]!;
  return {
    id: `AP-${String(i + 1).padStart(3, "0")}`,
    type: (["Allocation", "Soft-hold release", "Margin exception", "Independence override", "Bench action"] as const)[i % 5]!,
    subject: `${p.name} → ${e.client}: ${e.name}`,
    proposedBy: AGENTS[i % AGENTS.length]!,
    rationale: `Best-fit match on ${p.capability} skills with ${p.grade} pyramid headroom; projected margin stays above the ${e.marginFloorPct}% floor.`,
    status,
    decisionRationale:
      status === "pending"
        ? undefined
        : "Reviewed against client constraints and practitioner development plan.",
    decidedBy: status === "pending" ? undefined : rng.pick(LEADERS),
    createdAt: isoAgo(6 + i * 5),
    decidedAt: status === "pending" ? undefined : isoAgo(2 + i * 4),
  } satisfies Approval;
  }),
  { table: "approvals", toRow: approvalToRow },
);

/* ------------------------------------------------------------ audit events */

export let auditEvents: AuditEvent[] = makeSynced(
  Array.from({ length: 30 }, (_, i) => {
  const p = practitioners[(i * 13) % practitioners.length]!;
  const e = engagements[(i * 7) % engagements.length]!;
  return {
    id: `AU-${String(i + 1).padStart(4, "0")}`,
    timestamp: isoAgo(i * 3 + 1),
    agent: AGENTS[i % AGENTS.length]!,
    action: (
      [
        "Proposed allocation",
        "Scanned bench availability",
        "Checked independence",
        "Recalculated engagement margin",
        "Expired soft-hold",
      ] as const
    )[i % 5]!,
    dataAccessed: [`practitioner:${p.id}`, `engagement:${e.id}`, "utilisation:13w"],
    outcome: i % 5 === 2 ? "Blocked — independence conflict" : "Proposal sent for human approval",
    humanOverride: i % 6 === 0,
  } satisfies AuditEvent;
  }),
  { table: "audit_events", toRow: auditToRow },
);

// Attribute before persistence; seeding/hydration bypass this method.
const pushAuditEvents = auditEvents.push.bind(auditEvents);
auditEvents.push = (...events: AuditEvent[]) => pushAuditEvents(...events.map(withRmAuditContext));

// Resource Manager stage-1 fields (derived deterministically from IDs).
extendFirmPool(practitioners, engagements, allocations);
practitioners.forEach(enrichPractitioner);
opportunities.forEach(enrichOpportunity);
engagements.forEach(enrichEngagement);
const enrichMoney=()=>{const people=new Map(practitioners.map(p=>[p.id,p]));const projects=new Map(engagements.map(e=>[e.id,e]));allocations.forEach(a=>{const p=people.get(a.practitionerId),e=projects.get(a.engagementId);if(p&&e)enrichCommercialAllocation(a,p,e);});};
enrichMoney();registerEmitter(enrichMoney);

practitioners=regionalArray(practitioners,()=>getSeaData().practitioners);
engagements=regionalArray(engagements,()=>getSeaData().engagements);
allocations=regionalArray(allocations,()=>getSeaData().allocations);
opportunities=regionalArray(opportunities,()=>getSeaData().opportunities);
const seaApprovals:Approval[]=[],seaAudit:AuditEvent[]=[],seaFlags:IndependenceFlag[]=[],seaSecondments:CrossBorderSecondment[]=[];
approvals=regionalArray(approvals,()=>seaApprovals);
auditEvents=regionalArray(auditEvents,()=>seaAudit);
independenceFlags=regionalArray(independenceFlags,()=>seaFlags);
crossBorderSecondments=regionalArray(crossBorderSecondments,()=>seaSecondments);

export { weeks };
