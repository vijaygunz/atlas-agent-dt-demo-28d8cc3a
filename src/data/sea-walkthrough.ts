import { createLocalList } from './local-store';
import { getSeaData } from './sea-seed';
import { seaImportBatches } from './sea-upload-apply';
import { seaRoleEdits } from './sea-opportunities';
import { leakageFollowUps } from './sea-leakage';
import { seaBookingEdits } from './sea-history-store';
import { seaSettingsStore,getSeaSettings } from './sea-settings';
import { weekAt } from './calendar';
export const seaWalkthrough=createLocalList<{id:string;step:number;started:number;paste:boolean;undo:boolean;redo:boolean;country:boolean}>('atlas-sea-walkthrough');
export const SEA_WALKTHROUGH_STEPS=[
 {title:'Mei Ling Tan · Scheduler',route:'/sea/dashboard',copy:'Mei Ling Tan is signed in to SEA. The same filters follow every page.'},
 {title:'Upload and repair the sample',route:'/sea/data',copy:'Open Source uploads, choose Upload project schedule, then Use walkthrough sample. Choose Review upload, change the red −1 cell to 16 in the grid, then Approve and upload.'},
 {title:'Fix two schedule exceptions',route:'/sea/dashboard',copy:'Choose Reduce to 40h on the overallocation. Then remove hours on the public holiday. Both fixes update Master Schedule and record reversible batches.'},
 {title:'Paste, save, undo and redo hours',route:'/sea/master-schedule',copy:'Expand the person, select the first forecast cell on a booking line and paste 12\t14\t16 from Excel. Save, Undo saved batch, then Redo saved batch.'},
 {title:'Change High Win bookings to Sold',route:'/sea/master-schedule',copy:'Open Mass update. The project and High Win status are selected. Next → Preview changes → Apply mass update.'},
 {title:'Propose a person on long bench',route:'/sea/capacity-bench',copy:'Choose Bench over 4 weeks. Open a person, select Sold projects in the role list, then Propose. A proposal does not book hours.'},
 {title:'Draft two follow-ups',route:'/sea/utilisation-leakage',copy:'Select rows for two different people, choose Draft follow-up, review the numbers and Copy each draft. Atlas never sends an email.'},
 {title:'Wei Ting Lim · SEA overview',route:'/sea/overview',copy:'Read the overview as Wei Ting Lim. Choose a country in the bench matrix to open Capacity & Bench with that country selected.'},
] as const;
/** Fixed baseline IDs so Demo (500) and Scale test (3,000) walk through the same people and project. */
export function walkthroughPeople(){const d=getSeaData(),has=(id:string)=>d.practitioners.some(p=>p.employeeId===id)?id:'';return {over:has('SEA-100150'),holiday:has('SEA-100008'),paste:has('SEA-100005'),bench:has('SEA-100081'),project:d.allocations.some(b=>b.engagementId==='SEA-ENG-1060'&&b.bookingStatus==='High Win')?'SEA-ENG-1060':d.allocations.find(b=>b.bookingStatus==='High Win'&&Object.values(b.hoursByWeek).some(h=>h>0))?.engagementId??''};}
export function prepareSeaWalkthrough(){
 const d=getSeaData(),find=(id:string)=>d.practitioners.find(x=>x.employeeId===id),p=find('SEA-100008'),over=find('SEA-100150'),bench=find('SEA-100081');
 const settings=structuredClone(getSeaSettings()),date=weekAt(1).startDate;
 if(p)settings.holidays.push({id:'sea-walkthrough-holiday',country:'SG',date,name:'Fictional half-day public holiday',hours:4});
 seaSettingsStore.set([settings]);
 const edits=new Map(seaBookingEdits.all().map(b=>[b.id,b]));
 for(const b of d.allocations){
  if(b.practitionerId===p?.employeeId){const value=structuredClone(b);value.bookingStatus='Sold';value.activityType='Billable';value.hoursByWeek[date]=20;edits.set(b.id,{id:b.id,value});}
  if(b.practitionerId===over?.employeeId){const value=structuredClone(b);value.activityType='Billable';value.hoursByWeek[weekAt(0).startDate]=44;edits.set(b.id,{id:b.id,value});}
  if(b.practitionerId===bench?.employeeId){const value=structuredClone(b);for(let w=-6;w<=0;w++)delete value.hoursByWeek[weekAt(w).startDate];edits.set(b.id,{id:b.id,value});}
 }
 seaBookingEdits.set([...edits.values()]);
 seaWalkthrough.set([{id:'walkthrough',step:0,started:Date.now(),paste:false,undo:false,redo:false,country:false}]);
}
export function patchSeaWalkthrough(patch:Partial<ReturnType<typeof seaWalkthrough.all>[number]>){const s=seaWalkthrough.all()[0];if(s)seaWalkthrough.set([{...s,...patch}]);}
export function seaStepComplete(step:number){
 const s=seaWalkthrough.all()[0],b=seaImportBatches.all();
 if(step===0)return true;
 if(step===1)return b.some(b=>b.name==='SEA walkthrough sample'&&!b.undone);
 if(step===2)return b.some(b=>b.name.includes('Reduce to 40h'))&&b.some(b=>b.name.includes('Remove hours on the holiday'));
 if(step===3)return !!(s?.paste&&s.undo&&s.redo);
 if(step===4)return b.some(b=>b.source==='mass update'&&!b.undone&&b.plan.changes.some(c=>c.after&&'bookingStatus' in c.after&&c.after.bookingStatus==='Sold'));
 if(step===5)return seaRoleEdits.all().some(r=>r.proposedPersonId===walkthroughPeople().bench);
 if(step===6)return new Set(leakageFollowUps.all().map(f=>f.employeeId)).size>=2;
 return !!s?.country;
}
export function seaResetKeys(keys:string[]){return keys.filter(k=>k.startsWith('atlas-sea-'));}
export function resetSeaDemo(start=false){
 for(const store of [localStorage,sessionStorage]){const keys=Array.from({length:store.length},(_,i)=>store.key(i)??'');for(const k of seaResetKeys(keys))store.removeItem(k);}
 localStorage.setItem('atlas-region','SEA');localStorage.setItem('atlas-session','sea-scheduler');
 if(start)sessionStorage.setItem('atlas-sea-walkthrough-launch','1');
 sessionStorage.setItem('atlas-sea-reset-toast','1');window.location.assign('/sea/dashboard');
}