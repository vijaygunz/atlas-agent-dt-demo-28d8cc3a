import { beforeEach,afterEach,it,expect } from 'vitest';
import { switchRegion,signIn } from '../session';
import { getSeaData } from '../sea-seed';
import { seaRoleEdits } from '../sea-opportunities';
import { seaImportedRoles,seaImportedBands } from '../sea-import-store';
import { seaBookingEdits,seaChangeHistory } from '../sea-history-store';
import { seaImportBatches,undoSeaUpload } from '../sea-upload-apply';
import { getSeaAlerts } from '../sea-alerts';
import { seaWeeklyCapacity } from '../sea-bookings';
import { getSeaAlertQueue,applySeaAlertFix,seaAlertStates,resolveSeaAlert,snoozeSeaAlert,assignSeaAlert } from '../sea-alert-queue';
const clear=()=>{seaBookingEdits.set([]);seaRoleEdits.set([]);seaImportedRoles.set([]);seaImportedBands.set([]);seaImportBatches.set([]);seaChangeHistory.set([]);seaAlertStates.set([]);};
beforeEach(()=>{switchRegion('SEA');signIn('sea-scheduler');clear();});
afterEach(()=>{clear();switchRegion('AP');});
it('queue shows all nine alert types, High severity groups first',()=>{
 const q=getSeaAlertQueue();expect(q.map(g=>g.ruleId).sort()).toEqual(['bench-no-firm','extended-bench','high-win-start','leave-holiday','multiple-soft','overallocated','overdue-demand','overlap','sold-gap']);
 const rank={High:0,Medium:1,Low:2};for(let i=1;i<q.length;i++)expect(rank[q[i]!.severity]).toBeGreaterThanOrEqual(rank[q[i-1]!.severity]);
},60000);
it('reduce to 40h fixes the overallocation in the schedule, removes the card, and undo restores it',()=>{
 const a=getSeaAlerts().find(x=>x.ruleId==='overallocated');if(!a)throw Error('No overallocation');
 const before=structuredClone(getSeaData().allocations),batch=applySeaAlertFix(a,'reduce-40');
 const p=getSeaData().practitioners.find(x=>x.employeeId===a.employeeId)!,cap=seaWeeklyCapacity(p,a.week,getSeaData().allocations.filter(b=>b.practitionerId===p.employeeId));
 expect(cap.lines.filter(l=>l.booking.activityType==='Billable').reduce((s,l)=>s+l.hours,0)).toBeLessThanOrEqual(40);
 expect(getSeaAlerts().some(x=>x.id===a.id)).toBe(false);expect(seaChangeHistory.all().length).toBeGreaterThan(0);
 undoSeaUpload(batch.id);expect(getSeaData().allocations).toEqual(before);
},60000);
it('resolve needs a reason; resolved and snoozed alerts leave the queue; assign keeps it',()=>{
 const alerts=getSeaAlerts(),[a,b,c]=alerts;if(!a||!b||!c)throw Error('alerts');
 expect(()=>resolveSeaAlert(a,' ')).toThrow();resolveSeaAlert(a,'Agreed with lead');snoozeSeaAlert(b,3);assignSeaAlert(c,'Wei Ting Lim');
 const ids=getSeaAlertQueue(undefined,Date.now(),alerts).flatMap(g=>g.alerts.map(x=>x.id));
 expect(ids).not.toContain(a.id);expect(ids).not.toContain(b.id);expect(ids).toContain(c.id);
 expect(getSeaAlertQueue(undefined,Date.now()+4*86400000,alerts).flatMap(g=>g.alerts.map(x=>x.id))).toContain(b.id);
},60000);
