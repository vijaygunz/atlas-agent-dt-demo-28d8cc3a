import { beforeEach,afterEach,it,expect } from 'vitest';
import { switchRegion,signIn } from '../session';
import { getSeaData } from '../sea-seed';
import { getSeaOpportunities,seaRoleEdits,seaRoleBatches,saveSeaRole } from '../sea-opportunities';
import { seaImportedRoles,seaImportedBands } from '../sea-import-store';
import { seaBookingEdits,seaChangeHistory } from '../sea-history-store';
import { seaImportBatches } from '../sea-upload-apply';
import { assignSeaRole } from '../sea-pipeline';
import { planSeaRoleEdit,planSeaRoleReplace,planSeaRoleRelease,applySeaRoleChange,undoSeaRoleChange,seaRoleBookings } from '../sea-role-change';
import { startOfWeek } from '../calendar';
const clear=()=>{seaBookingEdits.set([]);seaRoleEdits.set([]);seaRoleBatches.set([]);seaImportedRoles.set([]);seaImportedBands.set([]);seaImportBatches.set([]);seaChangeHistory.set([]);};
beforeEach(()=>{switchRegion('SEA');signIn('sea-scheduler');clear();});
afterEach(()=>{clear();switchRegion('AP');});
const now=startOfWeek(new Date()).toISOString().slice(0,10),wk=(n:number)=>new Date(Date.parse(now)+n*604800000).toISOString().slice(0,10);
const role=(id:string)=>getSeaOpportunities().flatMap(o=>o.roles).find(r=>r.id===id)!;
function filledRole(){
 const r=getSeaOpportunities().flatMap(o=>o.roles).find(r=>r.status==='open'&&!r.assignedPersonId)!;
 saveSeaRole({...r,hoursPerWeek:8,start:wk(-3),end:wk(4),bookingStatus:'Sold'});
 const p=getSeaData().practitioners.find(p=>p.levelBand===r.level&&p.status==='active')!;
 assignSeaRole(r.id,p.employeeId);return {id:r.id,person:p.employeeId};
}
it('changing a filled role from 8 to 16 h/wk updates the booking from this week and writes history; undo restores it',()=>{
 const {id}=filledRole(),before=role(id);
 const historyBefore=seaChangeHistory.all().length;
 const batch=applySeaRoleChange(planSeaRoleEdit(before,{...before,hoursPerWeek:16}))!;
 const b=seaRoleBookings(role(id))[0]!;
 expect(b.hoursByWeek[wk(-2)]).toBe(8);expect(b.hoursByWeek[wk(0)]).toBe(16);expect(b.hoursByWeek[wk(4)]).toBe(16);
 expect(role(id).hoursPerWeek).toBe(16);
 expect(seaChangeHistory.all().length).toBeGreaterThan(historyBefore);
 undoSeaRoleChange(batch.id);
 expect(role(id).hoursPerWeek).toBe(8);expect(seaRoleBookings(role(id))[0]!.hoursByWeek[wk(0)]).toBe(8);
},90000);
it('replacing the person keeps past weeks with the original person',()=>{
 const {id,person}=filledRole(),other=getSeaData().practitioners.find(p=>p.employeeId!==person&&p.status==='active')!;
 applySeaRoleChange(planSeaRoleReplace(role(id),other.employeeId));
 const lines=getSeaData().allocations.filter(b=>b.id.startsWith(`SEA-BK-ROLE-${id}-`));
 const old=lines.find(b=>b.practitionerId===person)!,neu=lines.find(b=>b.practitionerId===other.employeeId)!;
 expect(old.hoursByWeek[wk(-2)]).toBe(8);expect(old.hoursByWeek[wk(0)]).toBeUndefined();
 expect(neu.hoursByWeek[wk(0)]).toBe(8);expect(neu.hoursByWeek[wk(-2)]).toBeUndefined();
 expect(role(id).assignedPersonId).toBe(other.employeeId);
},90000);
it('release ends the booking and reopens the role from that date',()=>{
 const {id,person}=filledRole();applySeaRoleChange(planSeaRoleRelease(role(id),wk(2)));
 const b=getSeaData().allocations.filter(b=>b.id.startsWith(`SEA-BK-ROLE-${id}-`)&&b.practitionerId===person).at(-1)!;
 expect(b.hoursByWeek[wk(1)]).toBe(8);expect(b.hoursByWeek[wk(2)]).toBeUndefined();
 expect(role(id).status).toBe('open');expect(role(id).start).toBe(wk(2));
},90000);
it('ended roles are read-only',()=>{const r=getSeaOpportunities().flatMap(o=>o.roles).find(r=>r.status==='ended');if(r)expect(()=>planSeaRoleEdit(r,{...r,hoursPerWeek:1})).toThrow();});
