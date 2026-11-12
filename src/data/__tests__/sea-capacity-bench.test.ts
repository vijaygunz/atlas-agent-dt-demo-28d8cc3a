import { beforeEach,afterEach,it,expect } from 'vitest';
import { switchRegion,signIn } from '../session';
import { getSeaData } from '../sea-seed';
import { seaSupplyRows,supplyTotals,inTile,benchMatrix,saveSeaRemark,seaRemarks,seaRemarkEdits,seaRemarkHistory } from '../sea-capacity-bench';
beforeEach(()=>{switchRegion('SEA');signIn('sea-scheduler');seaRemarkEdits.set([]);});
afterEach(()=>{seaRemarkEdits.set([]);switchRegion('AP');});
it('Available Now is free hours ÷ 40 (FTE); part-time is a head count of partly booked people',()=>{
 const d=getSeaData(),rows=seaSupplyRows(d.practitioners.slice(0,400),d.allocations),t=supplyTotals(rows);
 expect(t.available).toBe(Math.round(rows.reduce((s,r)=>s+r.freeHours,0)/40*10)/10);
 expect(t['part-time']).toBe(rows.filter(r=>r.bookedHours>0&&r.freeHours>0).length);
 expect(rows.filter(r=>inTile(r,'partial')).every(r=>!r.onBench&&r.allocationPct<=80)).toBe(true);
 expect(rows.filter(r=>inTile(r,'bench-over')).every(r=>r.onBench&&r.benchAge>4)).toBe(true);
 const m=benchMatrix(rows);for(const c of m.cells)if(c.heads)expect(Math.abs(c.pct-c.bench/c.heads*100)).toBeLessThanOrEqual(0.05+1e-9);
},60000);
it('only Scheduler and SEA RM Lead edit remarks, with history',()=>{
 const id=getSeaData().practitioners[0]!.employeeId;saveSeaRemark(id,'preferences','Prefers Jakarta');expect(seaRemarks(id)?.preferences).toBe('Prefers Jakarta');expect(seaRemarkHistory(id)).toHaveLength(1);
 signIn('sea-rm-lead');saveSeaRemark(id,'feedback','Strong client feedback');expect(seaRemarkHistory(id)).toHaveLength(2);
 signIn('sea-admin');expect(()=>saveSeaRemark(id,'conflicts','x')).toThrow();
},60000);
