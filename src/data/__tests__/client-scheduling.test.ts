import { describe, expect, it, beforeEach } from 'vitest';
import { clientSchedule, staffingGaps, candidateBooking, roleRequest, type ClientRole } from '../client-scheduling';
import { practitioners,engagements } from '../seed';
import { projectBars,savedBookingEdits } from '../scheduling-edits';
import { buildShortlist } from '../shortlist';
const p=practitioners[0],e=engagements.find(e=>e.client==='Bank A');if(!p||!e)throw Error('Fixtures required');
const role:ClientRole={id:'role-test',engagement:e,grade:'Consultant',skills:['Kafka'],start:'2026-11-02',end:'2026-11-15',percent:50,bookings:[],explicit:true};
beforeEach(()=>savedBookingEdits.set([]));
describe('Client scheduling',()=>{
 it('unfilled role returns the entire needs-staffing interval',()=>expect(staffingGaps(role)).toEqual([{start:'2026-11-02',end:'2026-11-15'}]));
 it('partial booking leaves only uncovered dates hatched',()=>{const edit=candidateBooking(role,{start:'2026-11-02',end:'2026-11-08'},p);if(!edit.after)throw Error('Missing draft');expect(staffingGaps({...role,bookings:[{person:p,bar:edit.after.bar,snapshot:edit.after}]})).toEqual([{start:'2026-11-09',end:'2026-11-15'}]);});
 it('candidate placement is a 50% soft draft shared across both views without committing',()=>{const edit=candidateBooking(role,{start:role.start,end:role.end},p);expect(edit.before).toBeNull();expect(edit.after?.bar.kind).toBe('soft');expect(edit.after?.bar.percent).toBe(50);expect(edit.after?.roleId).toBe('role-test');const bars=projectBars(p.id,[],[edit]);expect(bars[0]?.draft).toBe(true);const clients=clientSchedule([{p,bars}],[edit],role.start,role.end,new Date('2026-11-06'));expect(clients.flatMap(c=>c.roles).some(r=>r.bookings.some(b=>b.bar.id===edit.after?.bar.id))).toBe(true);});
 it('empty viewing scope cannot expose clients or candidates',()=>{expect(clientSchedule([],[],role.start,role.end,new Date('2026-11-06'))).toEqual([]);expect(buildShortlist(roleRequest(role,{start:role.start,end:role.end},new Date('2026-11-06')),{roster:[]}).candidates).toEqual([]);});
 it('candidate shortlist never expands past the supplied filtered roster',()=>{const result=buildShortlist(roleRequest(role,{start:role.start,end:role.end},new Date('2026-11-06')),{roster:[p],load:()=>0});expect(result.candidates.every(c=>c.practitioner.id===p.id)).toBe(true);});
});
