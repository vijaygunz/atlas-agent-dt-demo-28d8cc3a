import { weeklyAvailability } from './definitions';
import { buildWeeks } from './calendar';
import { getRegionProfile } from '@/config/regions';
import { countablePeople } from './workforce-settings';
import type { Allocation, Practitioner } from './types';

export const ROSTER_BANDS = ['Fully booked','50-99%','Under 50%','Free','Leave'] as const;
export function rosterBand(pct:number,leave:boolean):typeof ROSTER_BANDS[number] {
  return leave ? 'Leave' : pct>=100 ? 'Fully booked' : pct>=50 ? '50-99%' : pct>0 ? 'Under 50%' : 'Free';
}
export function availabilityRoster(people:readonly Practitioner[],bookings:readonly Allocation[],from=new Date()) {
  const byPerson=new Map<string,Allocation[]>();
  bookings.forEach(a=>byPerson.set(a.practitionerId,[...(byPerson.get(a.practitionerId)??[]),a]));
  return countablePeople(people,'availability').map(p=>{
    const cells=buildWeeks(from,getRegionProfile().forecastWeeks).map(w=>{
      const a=weeklyAvailability(p,w.index,byPerson.get(p.id)??[],from);
      const pct=a.workingDays ? a.bookedDays/a.workingDays*100 : 0;
      return {...w,...a,pct,band:rosterBand(pct,a.leaveDays>0)};
    });
    const working=cells.reduce((s,c)=>s+c.workingDays,0);
    return {p,cells,bookedPct:working?cells.reduce((s,c)=>s+c.bookedDays,0)/working*100:0};
  });
}
export type RosterRow=ReturnType<typeof availabilityRoster>[number];
/** Explicit allowlist: never export raw practitioner records or restricted HR fields. */
export function rosterExportRows(rows:readonly RosterRow[]) {
  return rows.map(({p,cells,bookedPct})=>[p.id,p.name,p.country,p.city,p.levelBand,p.levelGroup,p.resourceManager,p.contractedFte,p.workingDays.join(', '),p.employmentType,Math.round(bookedPct*10)/10,...cells.map(c=>c.workingDays===0?'No working days':c.band==='Leave'?'Leave':`${Math.round(c.pct*10)/10}%`)]);
}