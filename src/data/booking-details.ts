import { importedRoles, pricingRoleLabel } from './pricing-demand';
import { allocations, engagements, independenceFlags, opportunities, approvals } from './seed';
import { getAllHolds, getRequest } from './request-store';
import { getPendingChange } from './gantt';
import { getRecordedConfirmation } from './holds';
import { getEngagementEconomics } from './economics';
import { bookingCommercial,commercialEngagement,type BookingCommercial } from './commercial';
import { getOpenRoles } from './em';
import { meetsClearance } from './clearance';
import { dateAfter, daysBetween, isWorkingDate, bookedPercentOnDate, type TimelineBar } from './scheduling-timeline';
import type { Practitioner } from './types';

export interface BookingCheck { label: string; passed: boolean | null; reason: string }
export function bookingDays(p: Practitioner, bar: Pick<TimelineBar, 'start'|'end'|'percent'>) {
  let working = 0;
  for (let date = bar.start; date <= bar.end; date = dateAfter(date, 1)) if (isWorkingDate(p, date)) working++;
  return { working, effort: bar.percent === null ? null : working * bar.percent / 100 };
}
export function expiryCountdown(expiresAt: number | null, now: number) {
  if (expiresAt === null || !Number.isFinite(expiresAt)) return null;
  const seconds = Math.max(0, Math.ceil((expiresAt - now) / 1000));
  return { expired: seconds === 0, days: Math.floor(seconds / 86400), hours: Math.floor(seconds % 86400 / 3600), minutes: Math.floor(seconds % 3600 / 60), seconds: seconds % 60 };
}
export function bookingDetails(p: Practitioner, bar: TimelineBar, bars: readonly TimelineBar[], linked?: { engagementId: string; roleId?: string | undefined;commercial?:Partial<BookingCommercial>|undefined }) {
  const allocation = allocations.find(a => a.id === bar.id && a.practitionerId === p.id);
  const engagement = engagements.find(e => e.id === (linked?.engagementId ?? allocation?.engagementId));
  const hold = getAllHolds().find(h => h.allocationId === allocation?.id);
  const request = hold ? getRequest(hold.requestId) : undefined;
  const roleId = linked?.roleId ?? allocation?.demandRoleId;
  const openRole = engagement && roleId ? getOpenRoles(engagement).find(r => r.id === roleId) : undefined;
  const opportunityRole = roleId ? opportunities.flatMap(o => o.requiredRoles.map((r, index) => ({ id: `${o.id}-${index}`, r }))).find(r => r.id === roleId)?.r : undefined;
  const imported = engagement && roleId ? importedRoles(engagement.id).find(r => r.id === roleId) : undefined;
  const requirement = imported ? { grade: imported.grade, skills: imported.skills, code: pricingRoleLabel(imported.role, imported.workstream) } : request ? { grade: request.grade, skills: request.skills, code: request.id } : openRole ? { grade: openRole.grade, skills: [openRole.skill], code: openRole.id } : opportunityRole ? { grade: opportunityRole.grade, skills: opportunityRole.skills, code: roleId } : null;
  const confirmation = getRecordedConfirmation(hold?.id ?? `hold-seed-${allocation?.id ?? bar.id}`) ?? getRecordedConfirmation(allocation?.id ?? bar.id);
  const pending = allocation ? getPendingChange(allocation.id) : undefined;
  const approval = hold ? approvals.find(a => a.id === hold.approvalId) : undefined;
  const expiresAt = hold?.expiresAt ?? (allocation?.holdExpiresAt ? Date.parse(allocation.holdExpiresAt) : null);
  const days = bookingDays(p, bar);
  const economics = engagement ? getEngagementEconomics(engagement.id) : undefined;
  let peak = 0, leaveClash = false;
  for (let date = bar.start; date <= bar.end; date = dateAfter(date, 1)) {
    if (!isWorkingDate(p, date)) continue;
    peak = Math.max(peak, bookedPercentOnDate(p, bars, date));
    if (bar.kind !== 'leave' && bars.some(b => b.kind === 'leave' && b.start <= date && b.end >= date)) leaveClash = true;
  }
  const flags = engagement ? independenceFlags.filter(f => f.practitionerId === p.id && f.client === engagement.client) : [];
  const red = flags.find(f => f.status === 'red');
  const review = flags.find(f => f.status !== 'green');
  const checks: BookingCheck[] = [
    { label: 'Over-allocation', passed: peak <= 100, reason: `Peak recorded booking load is ${peak}% on working days.` },
    { label: 'Leave clash', passed: !leaveClash, reason: leaveClash ? 'Booking overlaps recorded leave on working days.' : 'No recorded working-day leave clash.' },
    { label: 'Independence', passed: engagement ? !review : null, reason: red ? 'A red conflict is recorded for this client.' : review ? 'A register flag requires Risk review.' : engagement ? 'No red or amber conflict in the current register.' : 'No linked client to check.' },
    { label: 'Margin floor', passed: economics ? economics.projectedMarginPct >= economics.floorPct : null, reason: economics ? `Engagement projection ${economics.projectedMarginPct}% versus ${economics.floorPct}% floor.` : 'No linked engagement economics.' },
  ];
  if (engagement) {
    const c = engagement.clientConstraints;
    const clearance = meetsClearance(p.clearance, c.clearance);
    const local = !c.noOffshoreData || p.country === engagement.country;
    const onsiteCapacity = p.workingDays.length >= c.onsiteDays;
    checks.push({ label: 'Client constraints', passed: !clearance || !local || !onsiteCapacity ? false : c.onsiteDays > 0 || c.namedTeam ? null : true, reason: !clearance ? 'Does not meet clearance requirement; official verification required.' : !local ? 'Offshore delivery conflicts with the client data restriction.' : !onsiteCapacity ? 'Required on-site days exceed the working-day pattern.' : c.namedTeam ? 'Named-team approval and actual attendance are not recorded.' : c.onsiteDays > 0 ? 'On-site capacity fits; actual attendance is not recorded.' : 'Clearance signal and local delivery constraints pass; verify officially.' });
  } else checks.push({ label: 'Client constraints', passed: null, reason: 'No linked client requirements to check.' });
  const commercial=engagement?bookingCommercial(p,engagement,bar.start,bar.end,bar.percent??0,linked?.commercial??allocation??{}):null;
  const codes=engagement?commercialEngagement(engagement):null;
  return { commercial,codes,allocation, engagement, hold, requirement, confirmation, approval, pending, expiresAt, days, economics, checks, cost: days.effort === null || !allocation ? null : commercial?.cost??null, duration: daysBetween(bar.start, bar.end) + 1, threadKey: allocation ? `hold:${hold?.id ?? `hold-seed-${allocation.id}`}` : `booking:${p.id}:${bar.id}` };
}