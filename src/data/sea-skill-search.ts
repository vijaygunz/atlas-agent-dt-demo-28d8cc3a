import { buildSeaCv } from './sea-cv';
import { experienceExplanation, industryKeyword, projectAnchor, rankExperience, skillKeywordMatch, type ExperienceProject } from './search-experience';
import { seaLevel } from './sea-levels';
/**
 * SEA Skill Search: bulk keyword search for proposals/BD credentials.
 * Reuses the Talent Search skill catalogue and saved-search store; skill years and
 * spoken languages are derived deterministically from the stable employee ID (no stored data).
 * Free hours use shared SEA weekly capacity, computed only for skill-matched people and cached.
 */
import { weekAt } from './calendar';
import { createLocalList } from './local-store';
import { getPersonaId } from './session';
import { getSeaData, type SeaPractitioner } from './sea-seed';
import { seaSourceRows } from './sea-source-store';
import { seaWeeklyCapacity, type SeaBooking } from './sea-bookings';
import { SEARCH_SKILLS } from './talent-search';
import { workforceOfferings } from './workforce-org';
import { GRADES, PRODUCTS, SKILL_SETS } from './types';

export type SkillMatchMode = 'all' | 'any' | 'atLeast';
export interface SkillTerm { skill: string; minYears: number }
export interface SeaSkillFilters {
  terms: SkillTerm[]; mode: SkillMatchMode; atLeast: number;
  levels: string[]; languages: string[]; countries: string[]; offerings: string[];
  industry?: string; minIndustryYears?: number;
  from: string; to: string; minFreeHours: number; minWeeklyFreeHours?: number;
}
export const emptySeaSkillFilters = (): SeaSkillFilters => ({ terms: [], mode: 'any', atLeast: 2, levels: [], languages: [], countries: [], offerings: [], from: weekAt(0).startDate, to: weekAt(3).startDate, minFreeHours: 0 });

export const SEA_SKILL_CATALOGUE = Array.from(new Set([...SEARCH_SKILLS, ...SKILL_SETS, ...PRODUCTS])).sort();
export const SEA_LANGUAGES = ['English', 'Mandarin', 'Malay', 'Tamil', 'Bahasa Indonesia', 'Thai', 'Vietnamese', 'Filipino', 'Cantonese', 'Japanese', 'Korean'];
const LOCAL: Record<string, string[]> = { Singapore: ['Mandarin', 'Malay', 'Tamil'], Malaysia: ['Malay', 'Mandarin', 'Tamil'], Indonesia: ['Bahasa Indonesia'], Thailand: ['Thai'], Vietnam: ['Vietnamese'], Philippines: ['Filipino'] };
const MAX_YEARS: Record<string, number> = { Analyst: 3, Consultant: 5, 'Senior Consultant': 8, Manager: 12, 'Senior Manager': 15, Director: 20 };
const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
export const offeringName = (id?: string) => workforceOfferings.find(o => o.id === id)?.name ?? 'Offering not recorded';
const norm = (s: string) => s.trim().toLowerCase();

export interface SeaSkillProfile { person: SeaPractitioner; skills: Map<string, number>; languages: string[] }
let index: { data: unknown; rows: SeaSkillProfile[]; byPerson: Map<string, SeaBooking[]> } | null = null;
let indexedSources:ReturnType<typeof seaSourceRows.all>|undefined;
function getIndex() {
  const d = getSeaData();
  if (index?.data === d&&indexedSources===seaSourceRows.all()) return index;
  indexedSources=seaSourceRows.all();freeCache.clear();
  const byPerson = new Map<string, SeaBooking[]>();
  for (const b of d.allocations) { const l = byPerson.get(b.practitionerId) ?? []; l.push(b); byPerson.set(b.practitionerId, l); }
  const rows = d.practitioners.filter(p => p.status !== 'left').map(p => {
    const h = hash(p.employeeId), max = MAX_YEARS[p.grade] ?? 5;
    const skills = new Map<string, number>();
    const add = (s: string, base: number, salt: number) => { if (!skills.has(norm(s))) skills.set(norm(s), Math.max(0.5, Math.min(max, Math.round((base - ((h >>> salt) % 4)) * 2) / 2))); };
    p.skills.forEach((s, i) => add(s, max, i));
    add(p.skillSet, max - 1, 5); add(p.product, max - 1, 7);
    for (let i = 0; i < 4 + (h % 4); i++) add(SEA_SKILL_CATALOGUE[(h >>> i * 3) % SEA_SKILL_CATALOGUE.length]!, Math.max(1, max - 2 - i), 9 + i);
    const local = LOCAL[p.country] ?? [], languages = ['English', ...local.filter((_, i) => i === 0 || (h >>> (11 + i)) % 3 === 0)];
    if (h % 9 === 0) languages.push(['Japanese', 'Korean', 'Cantonese'][h % 3]!);
    for(const r of seaSourceRows.all().filter(r=>r.source==='skills'&&r.values['Employee ID']===p.employeeId)){skills.set(norm(r.values['Skill']??''),Number(r.values['Years']));for(const l of (r.values['Languages']??'').split(/[;,]/).map(s=>s.trim()).filter(Boolean))if(!languages.includes(l))languages.push(l);}
    return { person: p, skills, languages };
  });
  index = { data: d, rows, byPerson };
  return index;
}
const freeCache = new Map<string, number>();
const experienceCache = new Map<string, {index: unknown; date: string; cv: ReturnType<typeof buildSeaCv>; projects: ExperienceProject[]}>();
export function seaSkillProfile(employeeId:string) { return getIndex().rows.find(r=>r.person.employeeId===employeeId); }
const weekOffset = (date: string) => Math.floor((Date.parse(date) - Date.parse(weekAt(0).startDate)) / 604800000);
function freeHours(p: SeaPractitioner, list: SeaBooking[], from: number, to: number) {
  let total = 0;
  for (let w = from; w <= to; w++) { const k = `${p.id}:${w}:${list.length}`; let v = freeCache.get(k); if (v === undefined) { v = seaWeeklyCapacity(p, w, list).remainingHours; freeCache.set(k, v); } total += v; }
  return total;
}
/** Parse a pasted list: one per line or comma/semicolon separated, optional years ("Python 3", "SAP: 5y", "Kafka (2+ yrs)"). */
export function parseSkillList(text: string): SkillTerm[] {
  const out: SkillTerm[] = [];
  for (const raw of text.split(/[\n,;]+/)) {
    const exact = SEA_SKILL_CATALOGUE.find(s => norm(s) === norm(raw));
    if (exact) { if (!out.some(t => norm(t.skill) === norm(exact))) out.push({ skill: exact, minYears: 0 }); continue; }
    const m = raw.trim().match(/^(.*?)[\s:(-]*(\d+(?:\.\d+)?)\s*\+?\s*(?:y|yr|yrs|years?)?\)?\s*$/i);
    const skill = (m ? m[1]! : raw).trim(), minYears = m ? Number(m[2]) : 0;
    if (!skill) continue;
    const known = SEA_SKILL_CATALOGUE.find(s => norm(s) === norm(skill)) ?? skill;
    if (!out.some(t => norm(t.skill) === norm(known))) out.push({ skill: known, minYears });
  }
  return out;
}
export interface SeaSkillResult { person: SeaPractitioner; offering: string; languages: string[]; matched: { skill: string; years: number; minYears: number }[]; missing: string[]; freeHours: number; capacityWeeks: number; why: string; projects: ExperienceProject[]; industryYears: number }
export function runSeaSkillSearch(f: SeaSkillFilters): { results: SeaSkillResult[]; scanned: number; ms: number } {
  const t0 = performance.now(), { rows, byPerson } = getIndex();
  const industry = f.industry || f.terms.map(t => industryKeyword(t.skill)).find(Boolean);
  const terms = f.terms.filter(t => t.skill.trim() && !industryKeyword(t.skill)), need = f.mode === 'all' ? terms.length : f.mode === 'atLeast' ? Math.min(Math.max(1, f.atLeast), terms.length) : terms.length ? 1 : 0;
  const langs = f.languages.map(norm), wFrom = Math.max(-26, weekOffset(f.from)), wTo = Math.min(40, Math.max(wFrom, weekOffset(f.to)));
  const results: SeaSkillResult[] = [];
  for (const r of rows) {
    const p = r.person;
    if (f.levels.length && !f.levels.map(seaLevel).includes(p.levelBand)) continue;
    if (f.countries.length && !f.countries.includes(p.country)) continue;
    if (f.offerings.length && !f.offerings.includes(p.offeringId ?? '')) continue;
    if (langs.length && !langs.every(l => r.languages.some(x => norm(x) === l))) continue;
    const matched: SeaSkillResult['matched'] = [], missing: string[] = [];
    for (const t of terms) { const y = Math.max(-1, ...[...r.skills].filter(([skill]) => skillKeywordMatch(skill, t.skill)).map(([, years]) => years)); if (y >= 0 && y >= t.minYears) matched.push({ skill: t.skill, years: y, minYears: t.minYears }); else missing.push(t.skill); }
    if (matched.length < need) continue;
    const today = new Date().toISOString().slice(0,10);
    let experience = experienceCache.get(p.id);
    if (!experience || experience.index !== index || experience.date !== today) {
      const cv = buildSeaCv(p);
      experience = {index, date:today, cv, projects:cv.projects.map((x,i)=>({name:x.name,client:x.client,industry:x.industry,role:x.role,start:x.start,end:x.end,skills:[...x.skills,...x.tools],anchor:projectAnchor(i)}))};
      experienceCache.set(p.id,experience);
    }
    const cv = experience.cv;
    const industryYears = cv.industries.find(i => i.industry === industry)?.years ?? 0;
    if (industry && (industryYears <= 0 || industryYears < (f.minIndustryYears ?? 0))) continue;
    const projects = rankExperience(experience.projects, matched.map(m => m.skill), industry);
    const free = freeHours(p, byPerson.get(p.employeeId) ?? byPerson.get(p.id) ?? [], wFrom, wTo);
    if (free < f.minFreeHours) continue;
    if (f.minWeeklyFreeHours && Array.from({length:wTo-wFrom+1},(_,i)=>seaWeeklyCapacity(p,wFrom+i,byPerson.get(p.employeeId)??byPerson.get(p.id)??[]).remainingHours).some(h=>h<(f.minWeeklyFreeHours??0))) continue;
    const weeks = wTo - wFrom + 1;
    const weekly = Array.from({length:weeks}, (_,i) => freeHours(p,byPerson.get(p.employeeId) ?? byPerson.get(p.id) ?? [],wFrom+i,wFrom+i));
    const dateLabel = new Date(`${f.from}T00:00:00Z`).toLocaleDateString('en-SG',{day:'numeric',month:'short'});
    const why = experienceExplanation(cv.industries, projects, matched, r.languages, `Free at least ${Math.round(Math.min(...weekly)*10)/10}h/week from ${dateLabel} (${Math.round(free*10)/10}h over ${weeks} weeks)`, industry);
    results.push({ person: p, offering: offeringName(p.offeringId), languages: r.languages, matched, missing, freeHours: free, capacityWeeks: weeks, why, projects, industryYears });
  }
  results.sort((a, b) => b.matched.length - a.matched.length || b.matched.reduce((s, m) => s + m.years, 0) - a.matched.reduce((s, m) => s + m.years, 0) || b.freeHours - a.freeHours || GRADES.indexOf(b.person.grade) - GRADES.indexOf(a.person.grade));
  return { results, scanned: rows.length, ms: performance.now() - t0 };
}
export interface SavedSeaSkillSearch { id: string; persona: string; name: string; filters: SeaSkillFilters; createdAt: string; lastRunAt?: string }
export const seaSkillSearches = createLocalList<SavedSeaSkillSearch>('atlas-sea-skill-searches');
export function saveSeaSkillSearch(name: string, filters: SeaSkillFilters) {
  const s: SavedSeaSkillSearch = { id: `sss-${Date.now()}`, persona: getPersonaId() ?? 'unknown', name: name.trim() || 'Untitled search', filters: structuredClone(filters), createdAt: new Date().toISOString() };
  seaSkillSearches.set([s, ...seaSkillSearches.all()]); return s;
}
