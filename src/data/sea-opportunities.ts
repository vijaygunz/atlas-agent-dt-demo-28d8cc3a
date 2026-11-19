import { SEA_LEVELS, seaLevel, seaLevelText } from './sea-levels';
import { cleanWorkforceList } from './workforce-retirement';
import { getRegionProfile } from '@/config/regions';
import { getSeaData } from './sea-seed';
import { getSeaSettings, SEA_ROLES } from './sea-settings';
import { getPersona } from './session';
import { createLocalList } from './local-store';
import { auditEvents } from './seed';
import { SEA_BOOKING_STATUSES } from './sea-bookings';
import { recordSeaChange, type SeaChangeSource } from './sea-history-store';
import { seaImportedRoles,seaImportedBands } from './sea-import-store';
import { SEA_ROLE_STATUSES, type SeaRole, type FulfilmentChannel, type SeaPractitionerRemarks } from './sea-role-types';
export const seaRoleEdits=createLocalList<SeaRole>('atlas-sea-role-edits');
export const seaRoleBatches=createLocalList<{id:string;before:SeaRole;after:SeaRole;savedAt:number;undone:boolean}>('atlas-sea-role-batches');
export function recruitmentEnabled(){return getRegionProfile('SEA').features.recruitmentFields;}
export function fulfilmentChannels():FulfilmentChannel[]{return recruitmentEnabled()?['Internal','Cross-border','Recruitment']:['Internal','Cross-border'];}
export function canViewSeaField(field:string){const role=getPersona()?.role;return !!role&&(SEA_ROLES as readonly string[]).includes(role)&&!!getSeaSettings().restrictedFields[field]?.includes(role);}
export function practitionerRemarks(id:string):SeaPractitionerRemarks|undefined {
 if(!canViewSeaField('Practitioner remarks'))return;
 return getSeaData().practitioners.find(p=>p.id===id)?.seaRemarks;
}
export function visibleSeaRole(role:SeaRole):Omit<SeaRole,'fulfilmentChannel'>&{fulfilmentChannel:FulfilmentChannel|undefined} {
 if(recruitmentEnabled())return {...role};
 const {recruitmentStatus,candidateName,joiningDate,preferredLevel,mustHaveSkills,fulfilmentChannel,...safe}=role;
 return {...safe,fulfilmentChannel:fulfilmentChannel==='Recruitment'?undefined:fulfilmentChannel};
}
export function getSeaOpportunities(){
 const overrides=new Map(seaRoleEdits.all().map(r=>[r.id,r]));
 const imported=seaImportedRoles.all(),bands=new Map(seaImportedBands.all().map(b=>[b.id,b.value]));
 return getSeaData().opportunities.map(o=>{
  const roles=new Map(o.roles.map(r=>[r.id,r]));
  for(const edit of imported){if(edit.value?.opportunityId===o.id)roles.set(edit.id,edit.value);else roles.delete(edit.id);}
  const winBand=bands.get(o.id)??o.winBand;
  return {...o,winBand,probabilityPct:getRegionProfile('SEA').winBands[winBand]??0,roles:cleanWorkforceList([...roles.values()].map(r=>{const role=overrides.get(r.id)??r;return {...role,level:seaLevel(role.level),name:seaLevelText(role.name),preferredLevel:role.preferredLevel?seaLevel(role.preferredLevel):undefined};}))};
 });
}
export function countSeaDemand(opportunities=getSeaOpportunities()) {
 return SEA_BOOKING_STATUSES.map(winBand=>{
  const projects=opportunities.filter(o=>o.winBand===winBand),open=opportunities.flatMap(o=>o.roles.filter(r=>r.status==='open'&&(r.bookingStatus??o.winBand)===winBand));
  return {winBand,probabilityPct:getRegionProfile('SEA').winBands[winBand]??0,projects:projects.length,openRoles:open.length,soldOpenRoles:winBand==='Sold'?open:[]};
 });
}
function requireSeaEditor(){if(!(SEA_ROLES as readonly string[]).includes(getPersona()?.role??''))throw Error('Only SEA scheduling roles can edit these roles.');}
export function saveSeaRole(next:SeaRole,source:SeaChangeSource='grid edit'){
 requireSeaEditor();
 const before=getSeaOpportunities().flatMap(o=>o.roles).find(r=>r.id===next.id);
 if(!before)throw Error('This role was not found. Refresh Pipeline & Role fill.');
 if(!SEA_ROLE_STATUSES.includes(next.status)||!next.name.trim()||!(SEA_LEVELS as readonly string[]).includes(next.level)||!Number.isFinite(next.hoursPerWeek)||next.hoursPerWeek<0)throw Error('Check role, level, status and weekly hours; hours must be non-negative.');
 const validDate=(s:string)=>/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
 if(!validDate(next.start)||!validDate(next.end)||next.end<next.start)throw Error('Use valid role dates, with end on or after start.');
 if(next.joiningDate&&!validDate(next.joiningDate))throw Error('Use a valid recruitment joining date.');
 if(!['Internal','Cross-border','Recruitment'].includes(next.fulfilmentChannel))throw Error('Choose a valid fulfilment channel.');
 if(!recruitmentEnabled()&&next.fulfilmentChannel==='Recruitment'&&before.fulfilmentChannel!=='Recruitment')throw Error('Enable recruitment fields in SEA Admin before choosing Recruitment.');
 const people=new Set(getSeaData().practitioners.map(p=>p.id));
 if([next.assignedPersonId,next.proposedPersonId].some(id=>id&&!people.has(id)))throw Error('Choose a person from the SEA workforce.');
 if((next.status==='filled'||next.status==='started')&&!next.assignedPersonId)throw Error('Choose an assigned person for a filled or started role.');
 // Hidden recruitment values are preserved, never silently cleared or changed.
 const saved=recruitmentEnabled()?next:{...next,recruitmentStatus:before.recruitmentStatus,candidateName:before.candidateName,joiningDate:before.joiningDate,preferredLevel:before.preferredLevel,mustHaveSkills:before.mustHaveSkills};
 const id=crypto.randomUUID(),savedAt=Date.now();
 recordSeaChange('role',before,saved,getPersona()?.name??'SEA Scheduler',source);
 seaRoleEdits.set([...seaRoleEdits.all().filter(r=>r.id!==next.id),structuredClone(saved)]);
 seaRoleBatches.set([{id,before:structuredClone(before),after:structuredClone(saved),savedAt,undone:false},...seaRoleBatches.all()]);
 auditEvents.push({id:`aud-sea-role-${id}`,timestamp:new Date(savedAt).toISOString(),agent:getPersona()?.name??'SEA Scheduler',action:'SEA role updated',dataAccessed:['sea.roles'],outcome:`${next.id}: ${before.status} → ${saved.status}`,humanOverride:true});
 return saved;
}
export function undoSeaRole(id:string){
 requireSeaEditor();const batch=seaRoleBatches.all().find(b=>b.id===id);
 if(!batch||batch.undone||Date.now()-batch.savedAt>86400000)throw Error('This role change is no longer undoable.');
 const current=getSeaOpportunities().flatMap(o=>o.roles).find(r=>r.id===batch.after.id);
 if(JSON.stringify(current)!==JSON.stringify(batch.after))throw Error('The role changed again. Undo its latest change first.');
 recordSeaChange('role',batch.after,batch.before,getPersona()?.name??'SEA Scheduler','grid edit');
 seaRoleEdits.set([...seaRoleEdits.all().filter(r=>r.id!==batch.before.id),batch.before]);
 seaRoleBatches.set(seaRoleBatches.all().map(b=>b.id===id?{...b,undone:true}:b));
 auditEvents.push({id:`aud-sea-role-undo-${crypto.randomUUID()}`,timestamp:new Date().toISOString(),agent:getPersona()?.name??'SEA Scheduler',action:'SEA role update reversed',dataAccessed:['sea.roles'],outcome:batch.before.id,humanOverride:true});
}