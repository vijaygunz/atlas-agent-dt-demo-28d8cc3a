import { afterEach, describe, expect, it } from 'vitest';
import { getDashboardTiles, resetDashboardTiles, roleDefaults, saveDashboardTiles, reorderTiles } from '../rm-dashboard-config';
import { benchRising, dashboardMetrics, leadershipRows, podPeople } from '../rm-dashboard-metrics';
import { getApWorkforce } from '../ap-workforce';
import { getRmView, openLeadershipView, closeLeadershipView, setRmUser } from '../rm-viewing';
import { explain } from '../provenance';
afterEach(()=>{ resetDashboardTiles('test-a'); resetDashboardTiles('test-b'); setRmUser('rm-lisa'); });
describe('dashboard role defaults and saved layouts',()=>{
 it('RM starts with the four requested tiles',()=>expect(roleDefaults('rm')).toEqual(['resources','bench','demand','actions']));
 it('floating defaults cover portfolio actions, help and unfilled demand',()=>expect(roleDefaults('floating-rm')).toEqual(['portfolioActions','help','unfilled']));
 it('pod leader defaults cover people, availability and staffing',()=>expect(roleDefaults('pod-leader')).toEqual(['podPeople','podAvailability','podRoles']));
 it('saves order per user and resets to the users role',()=>{saveDashboardTiles('test-a',['bench','active']);saveDashboardTiles('test-b',['leave']);expect(getDashboardTiles('test-a','rm')).toEqual(['bench','active']);expect(getDashboardTiles('test-b','rm')).toEqual(['leave']);resetDashboardTiles('test-a');expect(getDashboardTiles('test-a','rm')).toEqual(['resources','bench','demand','actions']);});
 it('reorders dragged tiles without losing others',()=>expect(reorderTiles(['resources','bench','demand'],'demand','resources')).toEqual(['demand','resources','bench']));
});
describe('deterministic metrics and leadership',()=>{
 it('requires three consecutive rises, not just three observations',()=>{expect(benchRising([10,11,12,13])).toBe(true);expect(benchRising([10,11,12])).toBe(false);expect(benchRising([10,11,11,13])).toBe(false);});
 it('uses own working days and excludes not-started and departed people',()=>{const source=getApWorkforce()[0];if(!source)throw Error('fixture');const {leavingDate,...base}=source;const people=[{...base,id:'test-active',status:'active' as const,startDate:'2026-01-01',contractedFte:0.8 as const,workingDays:['Mon','Tue','Wed','Thu'] as const satisfies readonly string[],onLeave:[]},{...base,id:'test-starter',status:'starting' as const,startDate:'2026-11-20'},{...base,id:'test-left',status:'left' as const}];const m=dashboardMetrics(people.map(p=>({...p,workingDays:[...p.workingDays]})),'2026-11-04');expect(m.resources).toBe(3);expect(m.active).toBe(1);expect(m.availabilityFte).toBe(0.8);expect(m.availabilityPct).toBe(100);expect(m.freeDays).toBe(16);expect(m.starting).toBe(1);});
 it('provides one row per RM/book including both shared owners',()=>{const rows=leadershipRows('rm-helen','2026-11-04');expect(rows).toHaveLength(3);expect(rows.filter(r=>r.book.id==='book-finance-supply').map(r=>r.rmName).sort()).toEqual(['Grace Ong','Natasha Reid']);});
 it('leadership drilldown stays read-only and returns to Helen',()=>{setRmUser('rm-helen');openLeadershipView('rm-natasha','book-sap');expect(getRmView().userId).toBe('rm-natasha');expect(getRmView().readOnly).toBe(true);expect(getRmView().canAct).toBe(false);expect(getRmView().actIds.size).toBe(0);closeLeadershipView();expect(getRmView().userId).toBe('rm-helen');});
 it('pod members are restricted to assigned pods',()=>{const people=podPeople();expect(people.length).toBeGreaterThan(0);expect(people.every(p=>['GenAI Pod','Databricks Pod'].includes(p.pod ?? ''))).toBe(true);});
 it('every configurable tile has provenance',()=>{for(const id of ['resources','bench','demand','actions','leave','active','available','availabilityFte','availabilityPct','soldSoon','noWork','limited','freeDays','ageing','starting','leaving','portfolioActions','help','unfilled','podPeople','podAvailability','podRoles'])expect(explain(`rm.${id}`).sourceEntities.length).toBeGreaterThan(0);});
});
