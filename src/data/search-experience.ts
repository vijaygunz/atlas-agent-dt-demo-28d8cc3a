/** Browser-safe evidence formatting; no invented tenure or project facts. */
export interface ExperienceProject { name: string; client: string; industry: string; role: string; start: string; end: string; skills: string[]; anchor: string }
export const projectAnchor = (index: number) => `project-${index + 1}`;
export const EXPERIENCE_INDUSTRIES = ['Banking', 'Insurance', 'Telco', 'Government', 'Retail', 'Healthcare', 'Energy', 'Logistics'];
export function industryKeyword(text: string): string | undefined {
  const aliases: Record<string, RegExp> = { Banking: /\bbank(?:ing|s)?\b|financial services|\bfsi\b/i, Insurance: /insur/i, Telco: /telco|telecom/i, Government: /government|public sector/i, Retail: /retail/i, Healthcare: /health|hospital/i, Energy: /energy|utility/i, Logistics: /logistic|supply chain/i };
  return EXPERIENCE_INDUSTRIES.find(i => aliases[i]?.test(text));
}
export const skillKeywordMatch = (a: string, b: string) => a.toLowerCase().includes(b.toLowerCase());
export function rankExperience(projects: ExperienceProject[], skills: string[], industry?: string | null) {
  return projects.filter(p => (!industry || p.industry === industry) && (industry || !skills.length || p.skills.some(s => skills.some(k => skillKeywordMatch(s, k)))))
    .sort((a, b) => b.skills.filter(s => skills.some(k => skillKeywordMatch(s, k))).length - a.skills.filter(s => skills.some(k => skillKeywordMatch(s, k))).length || b.end.localeCompare(a.end));
}
export function projectLabel(p: ExperienceProject) {
  const start = p.start.slice(0, 4), end = p.end.slice(0, 4);
  return `${p.role} on ${p.name} for ${p.client} (${start === end ? start : `${start}–${end}`})`;
}
export function experienceExplanation(industries: {industry: string; years: number}[], projects: ExperienceProject[], skills: {skill: string; years: number | null}[], languages: string[], availability: string, industry?: string | null) {
  const relevant = industry ? industries.filter(i => i.industry === industry) : industries.slice(0, 2);
  return [relevant.map(i => `${i.years} yrs in ${i.industry}`).join(', '), projects.slice(0, 2).map(projectLabel).join('; '), skills.map(s => s.years === null ? `${s.skill} (years not recorded)` : `${s.skill} ${s.years} yrs`).join(', '), languages.join(' and '), availability].filter(Boolean).join('. ') + '.';
}
/** AP skill years are project-evidenced duration, not inferred from proficiency. */
export function projectSkillYears(projects: ExperienceProject[], skill: string): number | null {
  const matching = projects.filter(p => p.skills.some(s => skillKeywordMatch(s, skill)));
  if (!matching.length) return null;
  const intervals = matching.map(p => [Date.parse(p.start), Date.parse(p.end)]).filter(([a,b]) => Number.isFinite(a) && Number.isFinite(b)).sort((a,b) => (a[0] ?? 0) - (b[0] ?? 0));
  let total = 0, start = 0, end = 0;
  for (const interval of intervals) { const a = interval[0] ?? 0, b = interval[1] ?? 0; if (a > end) {total += end - start;start=a;end=b;} else end=Math.max(end,b); }
  return Math.round((total + end - start) / 31557600000 * 10) / 10;
}