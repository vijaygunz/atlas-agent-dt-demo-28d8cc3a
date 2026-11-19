import { experienceExplanation, industryKeyword, projectAnchor, projectSkillYears, rankExperience, skillKeywordMatch, type ExperienceProject } from './search-experience';
/**
 * Talent Search: plain-English → editable filters → explainable results.
 * Keyword/regex parsing only (extends the mock parser idea); no scoring
 * beyond visible per-factor bars.
 */
import { weeks } from "./calendar";
import { CLEARANCE_RANK } from "./clearance";
import { createLocalList } from "./local-store";
import { getAvailabilityForecast, getProfile, type Confidence, type Proficiency, type SkillEvidence } from "./profile";
import { independenceFlags, practitioners, SKILLS } from "./seed";
import type { FitFactor } from "./shortlist";
import { ALL_CAPABILITIES, GRADES, INDUSTRIES, type Clearance, type Grade, type Industry, type Practitioner } from "./types";
import { getPersonaId } from './session';
import { getRmView } from './rm-viewing';
import { parseRelativeWindow, type SearchWindow } from './relative-dates';
import { classifyRfpWindow, type RfpGroup, RFP_GROUPS } from './rfp-availability';

export type DeliveryExp = "project" | "operate" | "hybrid";

export interface TalentFilters {
  text: string;
  skills: string[];
  minProficiency: Proficiency;
  evidence: SkillEvidence[];
  certifications: string[];
  industry: Industry | null;
  minIndustryYears: number;
  clientType: string | null;
  homeCountries: string[];
  availableFromWeek: number | null;
  forWeeks: number;
  atPercent: number;
  interestRole: string | null;
  interestIndustry: Industry | null;
  openToSecondment: boolean;
  grades: Grade[];
  clearance: Clearance | null;
  deliveryModel: DeliveryExp | null;
  /** Client to check independence against. */
  client: string | null;
  dateWindow?: SearchWindow | null;
}

export const EMPTY_FILTERS: TalentFilters = {
  text: "", skills: [], minProficiency: 1, evidence: [], certifications: [], industry: null, minIndustryYears: 0,
  clientType: null, homeCountries: [], availableFromWeek: null, forWeeks: 4, atPercent: 50, interestRole: null,
  interestIndustry: null, openToSecondment: false, grades: [], clearance: null, deliveryModel: null, client: null,
};

export const SEA = ["Singapore", "Malaysia", "Indonesia", "Thailand", "Philippines", "Vietnam"];
export const CLIENT_TYPES = ["Bank", "Insurer", "Agency", "Telco", "Hospital", "Retailer", "Logistics", "Utility"];
export const SEARCH_SKILLS = Array.from(new Set([
  ...SKILLS, "MuleSoft", "API Design", "Kafka", "Boomi", "ITIL 4", "ServiceNow", "SAP BTP", "Workday", "GitOps", "Platform SRE",
  "GenAI Engineering", "RAG Pipelines", "Azure OpenAI", "Incident Management",
])).sort();
const CERT_KEYWORDS: Array<[RegExp, string]> = [
  [/azure (solutions )?architect/, "Azure Solutions Architect Expert"],
  [/aws (sa|solutions architect)/, "AWS Solutions Architect – Professional"],
  [/databricks (de|data engineer)/, "Databricks Data Engineer Professional"],
  [/\bitil\b/, "ITIL 4 Foundation"],
  [/\bcissp\b/, "CISSP"],
  [/sap s\/?4 cert|s\/4hana finance cert/, "SAP Certified – S/4HANA Finance"],
  [/servicenow csa|\bcsa\b/, "ServiceNow Certified System Administrator"],
  [/\btogaf\b/, "TOGAF Enterprise Architecture"],
];

export interface ParsedSearch { filters: TalentFilters; notes: string[] }

export function parseTalentQuery(text: string): ParsedSearch {
  const t = ` ${text.toLowerCase()} `;
  const f: TalentFilters = { ...structuredClone(EMPTY_FILTERS), text };
  const notes: string[] = [];

  if (/\bsap\b/.test(t) && !SEARCH_SKILLS.some(s => /^SAP /i.test(s) && t.includes(s.toLowerCase()))) f.skills.push('SAP');
  SEARCH_SKILLS.forEach((s) => { if (t.includes(s.toLowerCase())) f.skills.push(s); });
  if (/\barchitects?\b/.test(t) && !f.skills.length) notes.push("Read 'architect' as a role, not a skill.");

  const ind: Array<[RegExp, Industry]> = [[/bank|financial services|fsi/, "Banking"], [/government|public sector/, "Government"], [/telco|telecom/, "Telco"], [/health|hospital/, "Healthcare"], [/logistic|supply chain/, "Logistics"]];
  const expIdx = t.search(/experience|background/);
  for (const [re, i] of ind) {
    const m = t.match(re);
    if (!m) continue;
    if (/(interested in|wants?|prefers?)\s+[\w\s]{0,20}$/.test(t.slice(0, m.index))) f.interestIndustry = i;
    else f.industry = i;
    break;
  }
  const keywordIndustry = industryKeyword(text);
  if (!f.industry && keywordIndustry && INDUSTRIES.includes(keywordIndustry as Industry)) f.industry = keywordIndustry as Industry;
  void expIdx;
  const yrs = t.match(/(\d+)\+?\s*(years|yrs)/);
  if (yrs) f.minIndustryYears = Number(yrs[1]);

  for (const ct of CLIENT_TYPES) if (new RegExp(`\\b${ct.toLowerCase()}s?\\b`).test(t) && ct !== "Bank") { f.clientType = ct; break; }
  if (/\bbank clients?\b|\bfor banks\b/.test(t)) f.clientType = "Bank";

  if (/\bsea\b|south ?east asia/.test(t)) f.homeCountries = [...SEA];
  else ["singapore", "malaysia", "indonesia", "thailand", "philippines", "vietnam", "australia", "india"].forEach((c) => {
    if (new RegExp(`(based in|from|in)\\s+${c}`).test(t)) f.homeCountries.push(c[0]!.toUpperCase() + c.slice(1));
  });

  if (/open to (singapore )?secondment|willing to (relocate|travel)|mobile/.test(t)) f.openToSecondment = true;

  const window = parseRelativeWindow(text);
  if (window) {
    f.dateWindow = window; f.availableFromWeek = window.startWeek;
    notes.push(`${window.source} → w/c ${window.startDate} to w/c ${window.endDate}. ${window.outsideForecast ? 'Outside the 52-week forecast; choose an earlier or shorter window.' : 'Monday of the containing week.'}`);
  }
  const forW = [...t.matchAll(/for (\d+) weeks?/g)].at(-1); if (forW) f.forWeeks = Number(forW[1]);
  const pct = [...t.matchAll(/(\d{1,3})\s*%/g)].at(-1); if (pct) f.atPercent = Math.max(1,Math.min(100,Number(pct[1])));

  const gm: Array<[RegExp, Grade]> = [[/\bdirectors?\b/, "Director"], [/senior managers?/, "Senior Manager"], [/\bmanagers?\b/, "Manager"], [/senior consultants?/, "Senior Consultant"], [/\bconsultants?\b/, "Consultant"], [/\banalysts?\b|\bjuniors?\b/, "Analyst"]];
  for (const [re, g] of gm) if (re.test(t)) { f.grades = [g]; break; }

  if (/certified or manager[- ]validated/.test(t)) f.evidence = ["certified", "manager-validated"];
  else if (/certified only|\bcertified\b/.test(t)) f.evidence = ["certified"];
  if (/expert|deep|strong/.test(t)) f.minProficiency = 3;
  if (/thought leader/.test(t)) f.minProficiency = 4;

  CERT_KEYWORDS.forEach(([re, c]) => { if (re.test(t)) f.certifications.push(c); });

  if (/\boperate\b|managed service|\bams\b|run service/.test(t)) f.deliveryModel = "operate";
  else if (/\bhybrid\b/.test(t)) f.deliveryModel = "hybrid";

  if (/cleared|clearance/.test(t)) f.clearance = /secret/.test(t) ? "Secret" : "Baseline";
  if (/(want|interested in|aspir\w*)\s+(to be\s+)?(an?\s+)?(solution architect|delivery lead|project manager)/.test(t)) {
    f.interestRole = t.match(/solution architect|delivery lead|project manager/)![0].replace(/\b\w/g, (c) => c.toUpperCase());
  }
  if (!notes.length) notes.push("Parsed with basic keyword matching — edit the chips to refine.");
  return { filters: f, notes };
}

/* --------------------------------------------------------------- search */

export interface TalentResult {
  practitioner: Practitioner;
  confidence: Confidence;
  availableFromLabel: string;
  matchedSkills: string[];
  matchedProjects: string[];
  projects: ExperienceProject[];
  factors: FitFactor[];
  why: string;
  availabilityGroup: RfpGroup;
  confidenceReason: string;
}
export interface TalentFilteredOut { practitioner: Practitioner; reason: string }
export interface TalentSearchResult {
  results: TalentResult[];
  filteredOut: TalentFilteredOut[];
  summary: { byCountry: Record<string, number>; byGrade: Record<string, number>; byCapability: Record<string, number>; byGroup: Record<RfpGroup, number> };
}

const clientTypeOf = (client: string) => client.split(" ")[0]!;

export function runTalentSearch(f: TalentFilters, viewerName?: string, limit = 60): TalentSearchResult {
  const results: TalentResult[] = [];
  const filteredOut: TalentFilteredOut[] = [];

  for (const p of getPersonaId() === 'resource-manager' ? getRmView().people : practitioners) {
    if (f.grades.length && !f.grades.includes(p.grade)) continue;
    if (f.homeCountries.length && !f.homeCountries.includes(p.homeCountry)) continue;
    if (f.clearance && CLEARANCE_RANK[p.clearance] < CLEARANCE_RANK[f.clearance]) continue;

    const prof = getProfile(p.id, viewerName);
    if (!prof) continue;
    const skillHits = f.skills.filter((s) => prof.skills.some((x) => skillKeywordMatch(x.name, s) && x.proficiency >= f.minProficiency && (!f.evidence.length || f.evidence.includes(x.evidence))));
    if (f.skills.length && !skillHits.length) continue;
    if (f.certifications.length && !f.certifications.some((c) => prof.certifications.some((x) => x.name === c))) continue;

    const indYears = f.industry ? prof.industryExperience.find((x) => x.industry === f.industry)?.years ?? 0 : 0;
    if (f.industry && (indYears === 0 && p.industry !== f.industry)) continue;
    if (f.industry && f.minIndustryYears && indYears < f.minIndustryYears) continue;

    const projects = prof.projectHistory.filter((h) =>
      (!f.industry || h.industry === f.industry) &&
      (!f.clientType || clientTypeOf(h.client) === f.clientType) &&
      (!f.deliveryModel || h.deliveryModel === f.deliveryModel),
    );
    if ((f.clientType || f.deliveryModel) && !projects.length) continue;

    // Interests: hidden interests never match or exclude on interest-only filters.
    const i = prof.interests;
    if (f.interestRole && !(i?.preferredRoles.includes(f.interestRole))) continue;
    if (f.interestIndustry && !(i?.preferredIndustries.includes(f.interestIndustry))) continue;
    if (f.openToSecondment && !(i ? i.mobility === "open to secondment" : p.willingToTravel)) continue;

    const from = f.availableFromWeek ?? 0;
    if(from<0 || from+f.forWeeks>52)continue;
    const forecast = getAvailabilityForecast(p.id,from,Math.max(1,f.forWeeks));
    const win = forecast;
    const okWeeks = win.filter((w) => w.availablePct >= f.atPercent).length;
    const availabilityGroup = f.availableFromWeek !== null ? classifyRfpWindow(p.id, from, f.forWeeks, f.atPercent, forecast) : 'Free';
    if (!availabilityGroup) continue;
    const conf: Confidence = win.some((w) => w.confidence === "low") ? "low" : win.some((w) => w.confidence === "medium") ? "medium" : "high";

    if (f.client) {
      const flag = independenceFlags.find((x) => x.practitionerId === p.id && x.client === f.client && x.status === "red");
      if (flag) { filteredOut.push({ practitioner: p, reason: `Independence conflict with ${f.client}: ${flag.reason}` }); continue; }
    }

    const skillPct = f.skills.length ? Math.round((skillHits.length / f.skills.length) * 100) : 60;
    const projPct = Math.min(100, 20 + projects.length * 20);
    const availPct = Math.round((okWeeks / Math.max(1, win.length)) * 100);
    const interestPct = !i ? 50 : (f.interestRole || f.interestIndustry || f.openToSecondment) ? 100 : 60;
    const evidencePct = skillHits.length
      ? Math.round((prof.skills.filter((x) => skillHits.includes(x.name) && (x.evidence === "certified" || x.evidence === "manager-validated")).length / skillHits.length) * 100)
      : 40;

    const firstOk = win.find((w) => w.availablePct >= f.atPercent);
    const history = prof.projectHistory.map((h,i) => ({name:h.engagementName,client:h.client,industry:h.industry,role:h.role,start:h.start,end:h.end,skills:h.skillsUsed,anchor:projectAnchor(i)}));
    const matchingProjects = rankExperience(history.filter(h => projects.some(p => p.engagementName === h.name && p.start === h.start)), skillHits, f.industry);
    const why = experienceExplanation(prof.industryExperience, matchingProjects, skillHits.map(skill => ({skill,years:projectSkillYears(history,skill)})), p.languageSkills ?? [], `${okWeeks}/${win.length} weeks free at ${f.atPercent}% from ${firstOk?.label ?? 'no qualifying week'}`, f.industry);

    results.push({
      practitioner: p,
      confidence: conf,
      availabilityGroup,
      confidenceReason: win.find(w => w.confidence === conf)?.confidenceReason ?? '',
      availableFromLabel: firstOk ? firstOk.label : "Beyond 52 weeks",
      matchedSkills: skillHits,
      projects: matchingProjects,
      matchedProjects: projects.slice(0, 3).map((h) => `${h.engagementName} · ${h.client} (${h.industry})`),
      factors: [
        { label: "Skills matched", value: skillPct, detail: f.skills.length ? `${skillHits.length}/${f.skills.length} at level ${f.minProficiency}+` : "No skills requested" },
        { label: "Skill evidence", value: evidencePct, detail: `${evidencePct}% certified or manager-validated` },
        { label: "Project experience", value: projPct, detail: `${projects.length} matching project(s)` },
        { label: "Availability confidence", value: availPct, detail: `${okWeeks}/${win.length} weeks · ${conf}` },
        { label: "Interest alignment", value: interestPct, detail: i ? "From stated interests" : "Not shared — neutral" },
      ],
      why,
    });
  }

  results.sort((a, b) => RFP_GROUPS.indexOf(a.availabilityGroup) - RFP_GROUPS.indexOf(b.availabilityGroup) || b.factors.reduce((s, x) => s + x.value, 0) - a.factors.reduce((s, x) => s + x.value, 0));
  const top = results.slice(0, limit);
  const summary = { byCountry: {} as Record<string, number>, byGrade: {} as Record<string, number>, byCapability: {} as Record<string, number>, byGroup: Object.fromEntries(RFP_GROUPS.map(g => [g, 0])) as Record<RfpGroup, number> };
  results.forEach((r) => {
    summary.byGroup[r.availabilityGroup] += 1;
    summary.byCountry[r.practitioner.homeCountry] = (summary.byCountry[r.practitioner.homeCountry] ?? 0) + 1;
    summary.byGrade[r.practitioner.grade] = (summary.byGrade[r.practitioner.grade] ?? 0) + 1;
    summary.byCapability[r.practitioner.capability] = (summary.byCapability[r.practitioner.capability] ?? 0) + 1;
  });
  return { results: top, filteredOut, summary: { ...summary } };
}

export const TOTAL_MATCHES = (r: TalentSearchResult) => Object.values(r.summary.byCountry).reduce((s, n) => s + n, 0);

/* -------------------------------------------------------- saved searches */

export interface SavedSearch { id: string; persona: string; name: string; filters: TalentFilters; pinned: boolean; createdAt: string }

export const savedSearchStore = createLocalList<SavedSearch>("atlas-saved-talent-searches");

export { ALL_CAPABILITIES, GRADES, INDUSTRIES };
