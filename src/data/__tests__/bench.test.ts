import { describe, expect, it } from 'vitest';
import { availabilityStreak, benchAgeBand } from '../definitions';
import { benchSegment, hasBookingsPlanned, getBenchTrend, benchAgeChart, getBenchRows } from '../bench';
import { practitioners } from '../seed';
import type { Allocation, Practitioner } from '../types';
import type { WorkAhead } from '../bench';
const base=practitioners[0];if(!base)throw Error('fixture');
const {leavingDate,contractEndDate,...fixture}=base;
const person:Practitioner={...fixture,id:'bench-fixture',startDate:'2026-01-05',status:'active',workingDays:['Mon','Tue','Wed','Thu','Fri'],onLeave:[]};
const from=new Date('2026-11-04');
const booking:Allocation={id:'bench-booking',practitionerId:person.id,engagementId:'test',startWeek:-10,endWeek:-3,percent:100,status:'confirmed'};
const work=(kind:WorkAhead['kind'],startWeek:number,endWeek=startWeek):WorkAhead=>({id:'test',kind,title:'Test',startWeek,endWeek,date:'2026-11-02',probability:kind==='Confirmed'?100:40});
describe('bench availability streaks',()=>{
 it('includes this week and dates a three-week streak to 19 October',()=>{const s=availabilityStreak(person,[booking],from);expect(s.ageWeeks).toBe(3);expect(s.since).toBe('2026-10-19');});
 it('leave interrupts a streak even without bookings',()=>expect(availabilityStreak({...person,onLeave:[{startWeek:-2,endWeek:-2,type:'Annual'}]},[],from).ageWeeks).toBe(2));
 it('limited capacity interrupts a streak',()=>expect(availabilityStreak(person,[{...booking,startWeek:-2,endWeek:-2,percent:60}],from).ageWeeks).toBe(2));
 it('partial bookings retaining three free days do not interrupt availability',()=>expect(availabilityStreak(person,[{...booking,startWeek:0,endWeek:0,percent:40}],from).ageWeeks).toBe(14));
 it('bounds streaks at recorded history rather than inventing years on bench',()=>expect(availabilityStreak(person,[],from).historyLimited).toBe(true));
 it('not-started people have no streak',()=>expect(availabilityStreak({...person,startDate:'2026-11-09'},[],from).ageWeeks).toBe(0));
 it('fully booked this week has no streak',()=>expect(availabilityStreak(person,[{...booking,endWeek:0}],from).since).toBeNull());
 it('bands have exact 1–2, 3–4, 5–8, 9+ boundaries',()=>expect([1,2,3,4,5,8,9,30].map(benchAgeBand)).toEqual(['1–2 weeks','1–2 weeks','3–4 weeks','3–4 weeks','5–8 weeks','5–8 weeks','9+ weeks','9+ weeks']));
 it('bar counts use the same bands',()=>expect(benchAgeChart([{band:'1–2 weeks'},{band:'9+ weeks'},{band:'9+ weeks'}]).map(r=>r.heads)).toEqual([1,0,0,2]));
});
describe('six-week work-ahead segments',()=>{
 it('no booking or proposal means no work in sight',()=>expect(benchSegment([])).toBe('No work in sight'));
 it('confirmed assignment in week five is work coming',()=>expect(benchSegment([work('Confirmed',5)])).toBe('Work coming'));
 it('week six falls outside the next six weeks',()=>expect(benchSegment([work('Confirmed',6)])).toBe('No work in sight'));
 it('ongoing confirmed work takes precedence over proposals',()=>expect(benchSegment([work('Confirmed',-1,2),work('Bench proposal',1)])).toBe('Work coming'));
 it.each(['Soft-booked','Bench proposal','Pursuit hold'] as const)('%s is tentative, never confirmed',kind=>expect(benchSegment([work(kind,2)])).toBe('Proposed only'));
 it('expired work is not work in sight',()=>expect(benchSegment([work('Soft-booked',-2,-1)])).toBe('No work in sight'));
 it('no-bookings toggle excludes later bookings too',()=>expect(hasBookingsPlanned([work('Confirmed',20)])).toBe(true));
 it('proposals and pursuit holds do not become bookings',()=>expect(hasBookingsPlanned([work('Bench proposal',2),work('Pursuit hold',3)])).toBe(false));
});
describe('bench trend and shared tile scope',()=>{
 it('covers precisely last 13 and next 13 weeks including current',()=>{const t=getBenchTrend([person],from,[]);expect(t).toHaveLength(26);expect(t[0]?.week).toBe(-13);expect(t[25]?.week).toBe(12);expect(t[13]?.date).toBe('2026-11-02');});
 it('heads and FTE honour a two-day fully available person',()=>{const t=getBenchTrend([{...person,workingDays:['Mon','Tue']}],from,[]);expect(t[13]?.heads).toBe(1);expect(t[13]?.fte).toBe(0.4);});
 it('recorded confirmed work removes historical heads and FTE',()=>{const t=getBenchTrend([person],from,[booking]);expect(t[10]?.heads).toBe(0);expect(t[10]?.fte).toBe(0);expect(t[11]?.heads).toBe(1);});
 it('tile bench rows exclude future starters and use counted availability',()=>{const r=getBenchRows([person,{...person,id:'future',startDate:'2026-11-20'}],from);expect(r.map(p=>p.practitioner.id)).toEqual(['bench-fixture']);expect(r[0]?.fte).toBe(1);});
});
