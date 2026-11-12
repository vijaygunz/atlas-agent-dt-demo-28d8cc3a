import { beforeEach,afterEach,it,expect } from 'vitest';
import { switchRegion,signIn } from '../session';
import { buildSeaBriefing,briefingText,reportSummary,partnerDraft,practitionerDraft } from '../sea-briefings';
import { seaScope } from '../sea-workspace';
import { seaSupplyRows } from '../sea-capacity-bench';
import { actualSeries,forecastSeries,overviewNumbers } from '../sea-overview';
import { getSeaAlerts } from '../sea-alerts';
import { seaAlertAgeDays } from '../sea-alert-queue';
import { runSeaReport,periodRange,currentFyPeriod } from '../sea-reports';
import { seaBookingEdits,seaChangeHistory } from '../sea-history-store';
beforeEach(()=>{switchRegion('SEA');signIn('sea-rm-lead');});afterEach(()=>switchRegion('AP'));
it('Leadership headlines exactly equal SEA overview and fit under one minute',()=>{
 const filters={country:['Thailand']},b=buildSeaBriefing('leadership',filters),s=seaScope(filters),ids=new Set(s.people.map(p=>p.id)),rows=seaSupplyRows(s.people,s.bookings),alerts=getSeaAlerts().filter(a=>!a.employeeId||ids.has(a.employeeId));
 const n=overviewNumbers(rows,actualSeries(ids,'country'),forecastSeries(rows,'country'),s.opportunities,alerts,seaAlertAgeDays,'country');expect(b.numbers).toEqual(n);expect(briefingText(b).split(/\s+/).length).toBeLessThan(230);expect(b.sections.find(s=>s.title==='Top risks')?.lines.length).toBeLessThanOrEqual(3);expect(b.sections.flatMap(s=>s.lines).every(l=>l.page.startsWith('/sea/')&&l.search.seaFilters===filters)).toBe(true);
},30000);
it('period comparison figures come from Reports; unavailable historical counts are explicit',()=>{
 const b=buildSeaBriefing('weekly',{country:['Vietnam']}),c=currentFyPeriod(),r=runSeaReport('utilisation',periodRange('period',`${c.fy}|${c.n}`),{country:['Vietnam']},'country');expect(briefingText(b)).toContain(`Period actual utilisation ${r.total.values['actualPct']}%`);expect(briefingText(b)).toContain('snapshots are not available');
},30000);
it('drafts are editable text and do not mutate schedule or history; report summary uses current totals',()=>{
 const before=JSON.stringify([seaBookingEdits.all(),seaChangeHistory.all()]),b=buildSeaBriefing('weekly',{country:['Vietnam']}),d=partnerDraft(b);expect(d.body).toContain(briefingText(b));const drafts=practitionerDraft({country:['Vietnam']});expect(drafts.length).toBeGreaterThan(0);expect(drafts[0]?.body).toContain('forecast');expect(JSON.stringify([seaBookingEdits.all(),seaChangeHistory.all()])).toBe(before);
 const c=currentFyPeriod(),r=runSeaReport('utilisation',periodRange('period',`${c.fy}|${c.n}`),{country:['Vietnam']},'country');expect(reportSummary(r)).toContain(`Actual hours: ${r.total.values['actual']} h.`);expect(reportSummary(r).length).toBe(6);
},30000);