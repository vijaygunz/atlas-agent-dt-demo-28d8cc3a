import { weeks } from './calendar';
import { regionFromCountry } from '@/config/regions';
import { workforceOrgPath } from './workforce-org';
import type { Practitioner, PractitionerInput, WorkingDay } from './types';

export const LEVEL_BANDS = ['Graduate', 'Analyst', 'Consultant', 'Senior Consultant', 'Manager', 'Senior Manager', 'Director'] as const;
export const LEVEL_GROUPS = ['Junior', 'Mid', 'Senior', 'Leadership'] as const;
export const CONTRACTED_FTES = [1, 0.8, 0.6, 0.4] as const;
export const WORKING_DAYS: WorkingDay[] = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];

export function workforceHash(id: string) {
  let h = 2166136261;
  for (const c of id) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
export function workforceDate(offset: number, asOf = weeks[0]?.startDate ?? '2026-11-02') {
  const d = new Date(`${asOf}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + offset);
  return d.toISOString().slice(0, 10);
}

/** Additive enrichment: existing grade, capacity, skills and allocations stay unchanged. */
export function enrichWorkforceFields(p: PractitionerInput): Practitioner {
  p.region = regionFromCountry(p.homeCountry || p.country);
  const h = workforceHash(`${p.id}-workforce`);
  const expanded = p.id.startsWith('P-AP-');
  p.levelBand ??= expanded && p.grade === 'Analyst' && h % 3 === 0 ? 'Graduate' : p.grade;
  p.levelGroup ??= ['Graduate', 'Analyst'].includes(p.levelBand) ? 'Junior' : ['Consultant', 'Senior Consultant'].includes(p.levelBand) ? 'Mid' : ['Manager', 'Senior Manager'].includes(p.levelBand) ? 'Senior' : 'Leadership';
  p.employmentType ??= expanded && h % 10 < 2 ? 'contractor' : expanded && h % 10 === 2 ? 'secondee' : 'permanent';
  p.contractedFte ??= p.baseFTE ?? 1;
  if (!expanded && p.baseFTE !== undefined) p.contractedFte = p.baseFTE;
  p.workingDays ??= WORKING_DAYS.slice(0, p.contractedFte * 5);
  if (!expanded) p.workingDays = WORKING_DAYS.slice(0, p.contractedFte * 5);
  p.status ??= expanded && h % 20 === 0 ? 'starting' : expanded && h % 20 === 1 ? 'left' : p.noticePeriod || (expanded && h % 20 === 2) ? 'leaving' : 'active';
  p.startDate ??= workforceDate(p.status === 'starting' ? 7 + h % 84 : -365 - h % 3000);
  if (p.employmentType === 'contractor') p.contractEndDate ??= workforceDate(p.status === 'left' ? -7 - h % 28 : 120 + h % 365);
  if (p.status === 'leaving' || p.status === 'left') p.leavingDate ??= workforceDate(p.status === 'left' ? -7 - h % 28 : 14 + h % 70);
  Object.assign(p, workforceOrgPath(p));
  return p as Practitioner;
}