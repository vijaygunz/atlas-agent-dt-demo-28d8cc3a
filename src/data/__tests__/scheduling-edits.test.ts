import { beforeEach, describe, expect, it } from 'vitest';
import { allocations, engagements, independenceFlags, practitioners, auditEvents } from '../seed';
import { blockingReason, canRevert, needsApproval, newEditId, projectBars, REVERSAL_WINDOW_MS, saveBookingEdits, savedBookingEdits, shiftSnapshot, stageEdit, type BookingEdit } from '../scheduling-edits';
import { weeklyAvailability } from '../definitions';
import { setBookingDates, bookingDates } from '../booking-dates';
import { signIn } from '../session';
const p=practitioners[0];const e=engagements[0];if(!p||!e)throw Error('Missing fixture');
const b={id:'edit-test',kind:'soft' as const,title:e.name,start:'2026-11-02',end:'2026-11-08',percent:100,lane:0};
const snap={personId:p.id,engagementId:e.id,bar:b};
const edit:BookingEdit={id:'edit',before:null,after:snap,reason:'Test'};
beforeEach(()=>{savedBookingEdits.set([]);bookingDates.set([]);signIn('practice-manager');});
describe('Scheduling edit rules',()=>{
 it('confirmed creations and modifications require approval, soft bookings do not',()=>{expect(needsApproval(edit)).toBe(false);expect(needsApproval({...edit,after:{...snap,bar:{...b,kind:'confirmed'}}})).toBe(true);expect(needsApproval({...edit,before:{...snap,bar:{...b,kind:'confirmed'}},after:null})).toBe(true);});
 it('red independence blocks saving before any allocation or audit change',()=>{const flag={practitionerId:p.id,client:e.client,status:'red' as const,reason:'Conflict test'};independenceFlags.push(flag);const before=JSON.stringify([allocations,auditEvents]);expect(blockingReason(edit)).toContain('Conflict test');expect(()=>saveBookingEdits([edit])).toThrow('Independence');expect(JSON.stringify([allocations,auditEvents])).toBe(before);independenceFlags.splice(independenceFlags.indexOf(flag),1);});
 it('24-hour reversible window excludes the exact deadline',()=>{const r={...edit,savedAt:1000,actor:'Lisa',state:'applied' as const,chain:[]};expect(REVERSAL_WINDOW_MS).toBe(86400000);expect(canRevert(r,1000+86399999)).toBe(true);expect(canRevert(r,1000+86400000)).toBe(false);});
 it('draft reassignment removes the source and adds the destination without changing allocations',()=>{const before=JSON.stringify(allocations);const d={...edit,before:snap,after:shiftSnapshot(snap,7,'destination')};expect(projectBars(p.id,[b],[d])).toEqual([]);expect(projectBars('destination',[],[d])[0]?.start).toBe('2026-11-09');expect(JSON.stringify(allocations)).toBe(before);});
 it('repeated edits retain the first before snapshot and collapse into one pending change',()=>{const moved=shiftSnapshot(snap,1);const first={...edit,before:snap,after:moved};const second={...edit,id:newEditId(),before:moved,after:shiftSnapshot(moved,1)};const staged=stageEdit([first],second);expect(staged).toHaveLength(1);expect(staged[0]?.before?.bar.start).toBe('2026-11-02');expect(staged[0]?.after?.bar.start).toBe('2026-11-04');});
 it('exact edited days use own working-day capacity rather than whole-week booking',()=>{const person={...p,id:'part-time-check',workingDays:['Mon','Tue','Wed'] as ('Mon'|'Tue'|'Wed')[],startDate:'2020-01-01',status:'active' as const,onLeave:[]};delete person.leavingDate;delete person.contractEndDate;const a={id:'precise',practitionerId:person.id,engagementId:e.id,startWeek:0,endWeek:0,percent:100,status:'soft-hold' as const};setBookingDates('precise','2026-11-03','2026-11-04');expect(weeklyAvailability(person,0,[a],new Date('2026-11-06')).bookedDays).toBe(2);expect(weeklyAvailability(person,0,[a],new Date('2026-11-06')).freeDays).toBe(1);});
});
