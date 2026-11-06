/**
 * Firm-wide pool extension. Adds ~480 practitioners across five regional
 * markets (plus engagements and allocations for them) without touching the
 * Singapore AI & Data seed, so Kevin's practice numbers stay unchanged.
 * Must not import ./seed (it is called from there).
 */
import { WINDOW_WEEKS, weekDate } from "./calendar";
import { createRng } from "./random";
import { enrichWorkforceFields } from './workforce-fields';
import { enrichCommercialEngagement } from './commercial';
import {
  ALL_CAPABILITIES,
  GRADES,
  INDUSTRIES,
  PRODUCTS,
  SKILL_SETS,
  type Allocation,
  type Capability,
  type DeliveryModel,
  type Engagement,
  type Grade,
  type Industry,
  type Practitioner,
} from "./types";

export const MARCUS_TAN_ID = "EM-001";
export const ENGAGEMENT_MANAGERS = [{ id: MARCUS_TAN_ID, name: "Marcus Tan" }] as const;

export const POOL_PER_COUNTRY = 96;
export const POOL_COUNTRIES = ["Malaysia", "Indonesia", "Thailand", "Vietnam", "Philippines"] as const;

const CODES: Record<string, string> = { Malaysia: "MY", Indonesia: "ID", Thailand: "TH", Vietnam: "VN", Philippines: "PH" };

const NAMES: Record<string, { first: string[]; last: string[] }> = {
  Malaysia: {
    first: ["Ahmad", "Nurul", "Wei Ling", "Kumar", "Siti", "Jun Wei", "Hafiz", "Priya", "Aiman", "Mei Ling", "Faizal", "Kavitha"],
    last: ["Ismail", "Abdullah", "Tan", "Lim", "Ramasamy", "Wong", "Hassan", "Chong", "Yusof", "Ng", "Krishnan", "Ong"],
  },
  Indonesia: {
    first: ["Budi", "Dewi", "Agus", "Rina", "Fajar", "Indah", "Hendra", "Lestari", "Yoga", "Wulan", "Arif", "Citra"],
    last: ["Santoso", "Wijaya", "Pratama", "Saputra", "Hidayat", "Kusuma", "Nugroho", "Halim", "Setiawan", "Gunawan", "Siregar", "Purnomo"],
  },
  Thailand: {
    first: ["Somchai", "Nattaya", "Thanawat", "Kanya", "Pongsak", "Ploy", "Wichai", "Siriporn", "Chatchai", "Anong", "Kittisak", "Ratana"],
    last: ["Saetang", "Wongsakul", "Chaiyaporn", "Boonmee", "Sukjai", "Rattanakul", "Thongchai", "Prasert", "Kaewmanee", "Srisawat", "Panya", "Charoen"],
  },
  Vietnam: {
    first: ["Anh", "Bao", "Hoa", "Khanh", "Linh", "Nam", "Phuong", "Thanh", "Tuan", "Vy", "Hieu", "Thu"],
    last: ["Nguyen", "Tran", "Le", "Pham", "Hoang", "Vu", "Dang", "Bui", "Do", "Ngo", "Duong", "Ly"],
  },
  Philippines: {
    first: ["Jose", "Maria", "Carlo", "Angela", "Mark", "Kristine", "Joshua", "Patricia", "Miguel", "Camille", "Paolo", "Bianca"],
    last: ["Reyes", "Cruz", "Bautista", "Garcia", "Mendoza", "Torres", "Villanueva", "Ramos", "Aquino", "Navarro", "Castillo", "Dela Cruz"],
  },
};

const SKILLS_BY_CAP: Record<Capability, string[]> = {
  "AI & Data": ["Databricks", "Python", "Snowflake", "MLOps", "Power BI", "Data Governance"],
  Cyber: ["Zero Trust", "SOC Operations", "IAM", "Threat Modelling", "PDPA"],
  Cloud: ["Azure", "AWS", "GCP", "Kubernetes", "Terraform"],
  Strategy: ["Operating Model Design", "Financial Modelling", "Process Mining"],
  Risk: ["Basel III", "Data Governance", "Process Mining", "PDPA"],
  "Finance Transformation": ["Oracle Fusion", "IFRS 17", "SAP S/4HANA", "Financial Modelling"],
  "Application Management Services": ["ITIL 4", "ServiceNow", "Incident Management", "SLA Management", "Run Operations"],
  Integration: ["MuleSoft", "API Design", "Kafka", "Boomi", "Event-driven Architecture"],
  "Platform Engineering": ["Kubernetes", "Terraform", "GitOps", "Platform SRE", "AWS"],
  ERP: ["SAP S/4HANA", "Oracle Fusion", "SAP BTP", "Workday", "ERP Migration"],
};

/** Junior-leaning delivery pyramid for the regional pool. */
const POOL_GRADES: Grade[] = [
  "Analyst", "Analyst", "Analyst", "Consultant", "Consultant", "Consultant", "Consultant",
  "Senior Consultant", "Senior Consultant", "Senior Consultant", "Manager", "Manager", "Senior Manager", "Director",
];

const NEW_ENGAGEMENTS: Array<[string, string, string, Industry, Capability, DeliveryModel]> = [
  ["Malaysia", "Insurer D", "Claims Platform Run Service", "Banking", "Application Management Services", "operate"],
  ["Malaysia", "Bank R", "SAP S/4 Finance Rollout", "Banking", "ERP", "project"],
  ["Malaysia", "Utility S", "Integration Hub Modernisation", "Government", "Integration", "hybrid"],
  ["Malaysia", "Telco T", "Cloud Platform Operations", "Telco", "Platform Engineering", "operate"],
  ["Indonesia", "Bank U", "Core Apps Managed Service", "Banking", "Application Management Services", "operate"],
  ["Indonesia", "Retailer E", "Oracle ERP Upgrade", "Logistics", "ERP", "project"],
  ["Indonesia", "Telco W", "Developer Platform Build", "Telco", "Platform Engineering", "hybrid"],
  ["Indonesia", "Insurer X", "API Gateway Programme", "Banking", "Integration", "project"],
  ["Thailand", "Hospital Group Y", "Clinical Apps Support", "Healthcare", "Application Management Services", "operate"],
  ["Thailand", "Manufacturer Z", "SAP Run & Enhance", "Logistics", "ERP", "operate"],
  ["Thailand", "Bank AA", "Event Streaming Platform", "Banking", "Integration", "project"],
  ["Thailand", "Agency AB", "Platform SRE Service", "Government", "Platform Engineering", "hybrid"],
  ["Vietnam", "Bank AC", "Digital Channels AMS", "Banking", "Application Management Services", "operate"],
  ["Vietnam", "Logistics AD", "Warehouse ERP Rollout", "Logistics", "ERP", "project"],
  ["Vietnam", "Telco AE", "Integration Factory", "Telco", "Integration", "project"],
  ["Philippines", "Insurer AF", "Policy Admin Managed Service", "Banking", "Application Management Services", "operate"],
  ["Philippines", "Agency AG", "Kubernetes Platform Run", "Government", "Platform Engineering", "operate"],
  ["Philippines", "Retailer AH", "SAP BTP Extensions", "Logistics", "ERP", "project"],
];

export function extendFirmPool(practitioners: Practitioner[], engagements: Engagement[], allocations: Allocation[]) {
  if (practitioners.some((p) => p.id.startsWith("P-FP-"))) return;
  const rng = createRng(20261024);

  const firstNew = engagements.length;
  NEW_ENGAGEMENTS.forEach(([country, client, name, industry, capability, deliveryModel], i) => {
    const sold = rng.int(30, 42);
    engagements.push({
      id: `E-${String(firstNew + i + 1).padStart(3, "0")}`,
      name,
      client,
      industry,
      capability,
      country,
      startDate: weekDate(0),
      endDate: weekDate(WINDOW_WEEKS - 1),
      soldMarginPct: sold,
      marginFloorPct: sold - rng.int(6, 10),
      partner: "Rob",
      projectManager: "Regional delivery lead",
      clientConstraints: { clearance: "None", onsiteDays: rng.int(0, 3), namedTeam: false, noOffshoreData: industry === "Government" },
      deliveryModel,
    });
  });

  let allocN = 1;
  POOL_COUNTRIES.forEach((country, ci) => {
    const names = NAMES[country]!;
    const local = engagements.filter((e) => e.country === country);
    for (let i = 0; i < POOL_PER_COUNTRY; i += 1) {
      const capability = ALL_CAPABILITIES[(i * 3 + ci) % ALL_CAPABILITIES.length]!;
      const id = `P-FP-${CODES[country]}-${String(i + 1).padStart(3, "0")}`;
      const pool = SKILLS_BY_CAP[capability];
      const p: Practitioner = enrichWorkforceFields({
        id,
        name: `${names.first[(i + ci) % names.first.length]} ${names.last[(i * 5 + ci * 3) % names.last.length]}`,
        grade: POOL_GRADES[(i * 7 + ci) % POOL_GRADES.length]!,
        capability,
        industry: INDUSTRIES[(i + ci * 2) % INDUSTRIES.length]!,
        location: i % 4 === 0 ? "Client site" : "Singapore",
        country,
        skillSet: SKILL_SETS[(i * 5 + ci) % SKILL_SETS.length]!,
        product: PRODUCTS[(i * 3 + ci) % PRODUCTS.length]!,
        skills: rng.pickMany(pool, 3),
        clearance: i % 6 === 0 ? "Baseline" : "None",
        onLeave: i % 17 === 0 ? [{ startWeek: rng.int(2, 9), endWeek: rng.int(9, 10), type: "Annual" }] : [],
        noticePeriod: false,
        careerCoach: `Coach ${CODES[country]}-${(i % 6) + 1}`,
        practiceManager: `Coach ${CODES[country]}-${(i % 6) + 1}`,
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
        homeCountry: country,
        city: "",
        timezone: "",
        willingToTravel: undefined as unknown as boolean,
      });
      practitioners.push(p);

      // ~10% bench, others 60-100% with some roll-offs.
      if (i % 10 === 3) continue;
      const fit = local.filter((e) => e.capability === capability);
      const e = (fit.length ? fit : local)[(i + ci) % Math.max(1, (fit.length ? fit : local).length)];
      if (!e) continue;
      const soft = i % 9 === 0;
      allocations.push({
        id: `A-FP-${String(allocN++).padStart(4, "0")}`,
        practitionerId: id,
        engagementId: e.id,
        startWeek: 0,
        endWeek: i % 5 === 0 ? rng.int(5, 10) : WINDOW_WEEKS - 1,
        percent: rng.pick([60, 70, 80, 80, 90, 100]),
        status: soft ? "soft-hold" : "confirmed",
        holdExpiresAt: soft ? weekDate(1) : undefined,
      });
    }
  });
  void GRADES;
}

/* ----------------------------------------------------- engagement meta */

const MARCUS_ENGAGEMENTS = new Set(["E-002", "E-003", "E-005"]);
/** Marcus's portfolio mixes delivery models deliberately. */
const MARCUS_MODELS: Record<string, DeliveryModel> = { "E-002": "project", "E-003": "hybrid", "E-005": "operate" };

function h(s: string) {
  let x = 0;
  for (const c of s) x = (x * 31 + c.charCodeAt(0)) % 100003;
  return x;
}

/**
 * Deterministic delivery model / engagement manager / service scope.
 * Re-applied after hydration because hosted rows do not store these fields.
 */
export function enrichEngagement(e: Engagement): Engagement {
  enrichCommercialEngagement(e);
  if (!e.deliveryModel) {
    const r = h(e.id) % 10;
    e.deliveryModel =
      e.capability === "Application Management Services" ? "operate" : r < 2 ? "operate" : r < 3 ? "hybrid" : "project";
  }
  const isMarcus =
    MARCUS_ENGAGEMENTS.has(e.id) || e.name === "Claims Platform Run Service" || e.name === "Oracle ERP Upgrade";
  if (isMarcus) e.engagementManagerId = MARCUS_TAN_ID;
  const forced = MARCUS_MODELS[e.id];
  if (forced) e.deliveryModel = forced;
  // Insurer D's run service was sold thin; keeps its margin headroom narrow.
  if (e.name === "Claims Platform Run Service") {
    e.soldMarginPct = 30;
    e.marginFloorPct = 27;
  }
  if (e.deliveryModel !== "project" && !e.serviceScope) {
    const r = h(`${e.id}-scope`);
    e.serviceScope = {
      services: ["L2 application support", "Minor enhancements", "Release management", "Monitoring & alerting"].slice(0, 2 + (r % 3)),
      slaTier: (["Gold", "Silver", "Bronze"] as const)[r % 3]!,
      coverageHours: r % 2 ? "24x7" : "Business hours (8x5)",
    };
  }
  return e;
}
