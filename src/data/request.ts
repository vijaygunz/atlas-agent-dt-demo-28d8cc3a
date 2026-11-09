import { weeks, WINDOW_WEEKS } from "./calendar";
import { engagements, SKILLS } from "./seed";
import { CAPABILITIES, GRADES, type Capability, type Clearance, type Grade } from "./types";

export type EffortProfile = "Steady" | "Front-loaded" | "Ramp-up" | "Tapered";

export const EFFORT_PROFILES: EffortProfile[] = ["Steady", "Front-loaded", "Ramp-up", "Tapered"];

export interface ResourceRequest {
  newCr?: {addedBudget:number;addedHours:number;description:string};
  engagementId?: string;
  changeRequestId?: string;
  gradeMax?: Grade;
  sourceTeamIds?: string[];
  projectExperience?: string;
  id: string;
  title: string;
  client: string;
  capability: Capability;
  grade: Grade;
  skills: string[];
  clearance: Clearance;
  onsiteDays: number;
  startWeek: number;
  endWeek: number;
  effortPct: number;
  effortProfile: EffortProfile;
  requestedBy: string;
  createdAt: number;
  source: "Structured" | "Plain English";
  originalText?: string | undefined;
}

export type RequestDraft = Omit<ResourceRequest, "id" | "createdAt">;

/** Request dates may span the same 26-week horizon as the Scheduling Gantt. */
export const REQUEST_WINDOW_WEEKS = Math.max(WINDOW_WEEKS, 26);

export function weekIndexFromDate(iso: string): number {
  const base = new Date(`${weeks[0]!.startDate}T00:00:00Z`).getTime();
  const target = new Date(`${iso}T00:00:00Z`).getTime();
  if (Number.isNaN(target)) return 0;
  const idx = Math.floor((target - base) / (7 * 86400000));
  return Math.max(0, Math.min(REQUEST_WINDOW_WEEKS - 1, idx));
}

export function dateFromWeekIndex(index: number): string {
  const i = Math.max(0, Math.min(REQUEST_WINDOW_WEEKS - 1, index));
  if (weeks[i]) return weeks[i]!.startDate;
  const d = new Date(`${weeks[0]!.startDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + i * 7);
  return d.toISOString().slice(0, 10);
}

export function defaultDraft(): RequestDraft {
  const singaporeEngagement = engagements.find((engagement) => engagement.country === "Singapore");
  return {
    ...(singaporeEngagement ? {engagementId:singaporeEngagement.id} : {}),
    title: "New resource request",
    client: singaporeEngagement?.client ?? engagements[0]!.client,
    capability: "AI & Data",
    grade: "Senior Consultant",
    skills: [],
    clearance: "None",
    onsiteDays: 2,
    startWeek: 1,
    endWeek: 8,
    effortPct: 80,
    effortProfile: "Steady",
    requestedBy: "Project Manager",
    source: "Structured",
    originalText: undefined,
  };
}

/* ------------------------------------------------------- plain-English parser */

const MONTHS = [
  "january", "february", "march", "april", "may", "june",
  "july", "august", "september", "october", "november", "december",
];

const SKILL_ALIASES: Record<string, string> = {
  databricks: "Databricks",
  "mas trm": "MAS TRM",
  trm: "MAS TRM",
  pdpa: "PDPA",
  python: "Python",
  azure: "Azure",
  "power bi": "Power BI",
  powerbi: "Power BI",
  aws: "AWS",
  gcp: "GCP",
  snowflake: "Snowflake",
  kubernetes: "Kubernetes",
  k8s: "Kubernetes",
  "zero trust": "Zero Trust",
  soc: "SOC Operations",
  iam: "IAM",
  sap: "SAP S/4HANA",
  "s/4hana": "SAP S/4HANA",
  oracle: "Oracle Fusion",
  "ifrs 17": "IFRS 17",
  "financial modelling": "Financial Modelling",
  "operating model": "Operating Model Design",
  basel: "Basel III",
  finops: "Cloud FinOps",
  mlops: "MLOps",
  llm: "LLM Engineering",
  "data governance": "Data Governance",
  "threat modelling": "Threat Modelling",
  "ot security": "OT Security",
  "process mining": "Process Mining",
  tableau: "Tableau",
  terraform: "Terraform",
};

const CAPABILITY_HINTS: Array<[Capability, string[]]> = [
  ["AI & Data", ["data", "databricks", "ai", "analytics", "engineer", "snowflake", "mlops", "llm", "python"]],
  ["Cyber", ["cyber", "security", "soc", "zero trust", "iam", "threat"]],
  ["Cloud", ["cloud", "azure", "aws", "gcp", "kubernetes", "terraform"]],
  ["Strategy", ["strategy", "operating model", "target operating"]],
  ["Risk", ["risk", "mas trm", "basel", "regulatory", "compliance"]],
  ["Finance Transformation", ["finance", "sap", "oracle", "ifrs", "close", "erp"]],
];

export interface ParseResult {
  draft: RequestDraft;
  notes: string[];
}

/** Keyword + regex parser — demo stand-in for a language model. */
export function parsePlainEnglish(text: string, context: { client?: string; engagementId?: string } = {}): ParseResult {
  const t = text.toLowerCase();
  const draft = defaultDraft();
  const notes: string[] = [];
  draft.source = "Plain English";
  draft.originalText = text;

  // Grade
  const gradeMap: Array<[Grade, RegExp]> = [
    ["Director", /\bdirector\b|\bpartner-level\b/],
    ["Senior Manager", /\bsenior manager\b|\bsm\b/],
    ["Manager", /\bmanager\b|\bengagement lead\b/],
    ["Senior Consultant", /\bsenior\b[\w\s-]{0,24}?\b(consultant|engineer|analyst|developer|architect|specialist|scientist)\b|\blead\b/],
    ["Consultant", /\bconsultant\b|\bengineer\b|\bdeveloper\b|\barchitect\b|\bspecialist\b/],
    ["Analyst", /\banalyst\b|\bjunior\b|\bgraduate\b/],
  ];
  const grade = gradeMap.find(([, re]) => re.test(t));
  if (grade) {
    draft.grade = grade[0];
    notes.push(`Grade read as ${grade[0]}.`);
  } else {
    notes.push(`No grade found — defaulted to ${draft.grade}.`);
  }

  // Skills
  const found = new Set<string>();
  SKILLS.forEach((s) => {
    if (t.includes(s.toLowerCase())) found.add(s);
  });
  Object.entries(SKILL_ALIASES).forEach(([alias, skill]) => {
    if (new RegExp(`\\b${alias.replace(/[/]/g, "\\/")}\\b`).test(t)) found.add(skill);
  });
  draft.skills = Array.from(found);
  notes.push(
    draft.skills.length
      ? `Skills matched: ${draft.skills.join(", ")}.`
      : "No known skills recognised — add them manually.",
  );

  // Capability inferred from skills, then from wording
  const hit = CAPABILITY_HINTS.find(([, words]) => words.some((w) => t.includes(w)));
  draft.capability = hit ? hit[0] : CAPABILITIES[0]!;
  notes.push(`Capability inferred as ${draft.capability}.`);

  // Clearance
  if (/\bsecret\b|\bhigh clearance\b/.test(t)) draft.clearance = "Secret";
  else if (/\bbaseline\b|\bcleared\b|\bclearance\b/.test(t)) draft.clearance = "Baseline";
  if (draft.clearance !== "None") notes.push("Clearance requirement applies.");

  // On-site days per week
  const onsite = t.match(/(\d+)\s*(?:days?)\s*(?:a|per)\s*week/);
  if (onsite) {
    draft.onsiteDays = Math.max(0, Math.min(5, Number(onsite[1])));
    notes.push(`${draft.onsiteDays} on-site day(s) per week.`);
    draft.effortPct = Math.round((draft.onsiteDays / 5) * 100);
  } else {
    notes.push(`On-site pattern not stated — assumed ${draft.onsiteDays} days a week.`);
  }

  // Effort, if stated as a percentage
  const pct = t.match(/(\d{2,3})\s*%/);
  if (pct) {
    draft.effortPct = Math.max(10, Math.min(100, Number(pct[1])));
    notes.push(`Effort set to ${draft.effortPct}%.`);
  }

  // Start
  const monthIdx = MONTHS.findIndex((m) => t.includes(m));
  if (/\basap\b|\bimmediately\b|\bnow\b|\bthis week\b/.test(t)) {
    draft.startWeek = 0;
    notes.push("Start read as immediately.");
  } else if (/\bnext week\b/.test(t)) {
    draft.startWeek = 1;
    notes.push("Start read as next week.");
  } else if (monthIdx >= 0) {
    const match = weeks.findIndex(
      (w) => new Date(`${w.startDate}T00:00:00Z`).getUTCMonth() === monthIdx,
    );
    draft.startWeek = match >= 0 ? match : draft.startWeek;
    const monthName = MONTHS[monthIdx]!;
    notes.push(
      match >= 0
        ? `Start read as ${monthName[0]!.toUpperCase() + monthName.slice(1)} — week beginning ${dateFromWeekIndex(draft.startWeek)}.`
        : `${monthName} falls outside the 13-week window — kept the default start.`,
    );
  } else {
    notes.push(`No start date found — assumed week beginning ${dateFromWeekIndex(draft.startWeek)}.`);
  }

  // Duration
  const durWeeks = t.match(/(\d+)\s*weeks?/);
  const durMonths = t.match(/(\d+)\s*months?/);
  let duration = 8;
  if (durWeeks) duration = Number(durWeeks[1]);
  else if (durMonths) duration = Number(durMonths[1]) * 4;
  draft.endWeek = Math.min(WINDOW_WEEKS - 1, draft.startWeek + duration - 1);
  notes.push(
    `Duration ${duration} week(s)${
      draft.startWeek + duration - 1 > WINDOW_WEEKS - 1 ? " — truncated to the 13-week window" : ""
    }.`,
  );

  // Client
  const client = engagements.find((e) => t.includes(e.client.toLowerCase()));
  if (client) {
    draft.client = client.client;
    notes.push(`Client matched to ${client.client}.`);
  } else if (context.client && engagements.some((e) => e.client === context.client)) {
    draft.client = context.client;
    notes.push(`Client kept from the page: ${draft.client}.`);
  } else {
    const byCapability = engagements.find((e) => e.capability === draft.capability);
    draft.client = (byCapability ?? engagements[0]!).client;
    notes.push(`No client named — defaulted to ${draft.client}, please confirm.`);
  }

  draft.title = `${draft.grade}${draft.skills[0] ? ` · ${draft.skills[0]}` : ""} for ${draft.client}`;
  const range=t.match(/\b(sc|senior consultant|consultant|analyst|manager|m|sm|senior manager|director)\s+(?:to|through|-)\s+(sc|senior consultant|consultant|analyst|manager|m|sm|senior manager|director)\b/);
  const levels:Record<string,Grade>={sc:'Senior Consultant',m:'Manager',sm:'Senior Manager','senior consultant':'Senior Consultant',consultant:'Consultant',analyst:'Analyst',manager:'Manager','senior manager':'Senior Manager',director:'Director'};
  if(range){const lower=levels[range[1]??''],upper=levels[range[2]??''];if(lower&&upper&&GRADES.indexOf(lower)<=GRADES.indexOf(upper)){draft.grade=lower;draft.gradeMax=upper;notes.push(`Level range ${lower} to ${upper}.`);}}
  if(/\bm\s*&\s*a\b|merger|acquisition/.test(t)){draft.projectExperience='M&A';notes.push('M&A project experience required.');}
  if(/hc\s*owt|organisation\s*(?:&|and)\s*workforce transformation/.test(t)){draft.sourceTeamIds=['sub-hc-owt'];draft.capability='Strategy';notes.push('Source team: Human Capital > Organisation & Workforce Transformation (HC OWT).');}
  const target=(context.engagementId?engagements.find(e=>e.id===context.engagementId&&e.client===draft.client):undefined)??engagements.find(e=>e.client===draft.client&&e.country==='Singapore');if(target)draft.engagementId=target.id;
  const cr=t.match(/\bcr[- ]?(\d+)\b/);if(cr&&draft.engagementId){draft.changeRequestId=`${draft.engagementId}:CR-${String(Number(cr[1])).padStart(2,'0')}`;notes.push(`Uplift linked to CR-${String(Number(cr[1])).padStart(2,'0')}; confirm engagement and change request.`);}
  return { draft, notes };
}

export const GRADE_LIST = GRADES;
export const SKILL_LIST = [...SKILLS].sort((a, b) => a.localeCompare(b));
