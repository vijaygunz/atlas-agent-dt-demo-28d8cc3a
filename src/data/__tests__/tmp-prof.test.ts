import { it } from 'vitest';
import { switchRegion, signIn } from '../session';
import { getSeaData } from '../sea-seed';
import { seaWeeklyCapacity, seaCapacityDays } from '../sea-bookings';
it('prof', () => { switchRegion('SEA'); signIn('sea-scheduler'); const d=getSeaData();
  const by=new Map<string,any[]>(); for(const b of d.allocations) by.set(b.practitionerId,[...(by.get(b.practitionerId)??[]),b]);
  let t=performance.now(); for(const p of d.practitioners) seaCapacityDays(p,3); console.log('days', performance.now()-t);
  t=performance.now(); for(const p of d.practitioners) seaWeeklyCapacity(p,3,by.get(p.id)??[]); console.log('cap', performance.now()-t);
}, 300000);
